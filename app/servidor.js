//http://localhost:3000

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");

const PUERTO = process.env.PORT || 3000;
const RAIZ = __dirname;
const CARPETA_BD = path.join(RAIZ, "base de datos");
const ARCHIVOS = {
  usuarios: path.join(CARPETA_BD, "usuarios.json"),
  logros: path.join(CARPETA_BD, "logros.json"),
  juegos: path.join(CARPETA_BD, "juegos.json"),
  reportes: path.join(CARPETA_BD, "reportes.json")
};
const CARPETAS_PUBLICAS = ["Interfazes", "Estilo", "imagenes", "Scripts"];
const DURACION_SESION = 7 * 24 * 60 * 60 * 1000; // 7 días
const ROLES = ["jugador", "moderador", "administrador"];

// ---------- Firestore: caché de proceso y persistencia ----------
const POR_DEFECTO = () => ({
  usuarios: { usuarios: [] },
  logros: { logros: [
    { id: "primera-tetris", nombre: "a acomodar", descripcion: "Juega tu primera partida de Tetris.", monedas: 1, juego: "tetris", oculto: false },
    { id: "primera-buscaminas", nombre: "a buscar minas", descripcion: "Juega tu primera partida de Buscaminas.", monedas: 1, juego: "buscaminas", oculto: false },
    { id: "primera-pacman", nombre: "Es hora de comer", descripcion: "Juega tu primera partida de Pac-Man.", monedas: 1, juego: "pacman", oculto: false },
    { id: "primera-snake", nombre: "primera vehsssss", descripcion: "Juega tu primera partida de Snake.", monedas: 1, juego: "snake", oculto: false },
    { id: "primera-invaders", nombre: "prepara las armas y dispara", descripcion: "Juega tu primera partida de Space Invaders.", monedas: 1, juego: "invaders", oculto: false },
    { id: "primera-arkanoid", nombre: "a rebotar", descripcion: "Juega tu primera partida de Arkanoid.", monedas: 1, juego: "arkanoid", oculto: false }
  ] },
  juegos: {
    juegos: [
      { id: "tetris", nombre: "Tetris", estado: "activo" },
      { id: "snake", nombre: "Snake", estado: "activo" },
      { id: "pacman", nombre: "Pac-Man", estado: "activo" },
      { id: "invaders", nombre: "Space Invaders", estado: "activo" },
      { id: "arkanoid", nombre: "Arkanoid", estado: "activo" },
      { id: "buscaminas", nombre: "Buscaminas", estado: "activo" }
    ]
  },
  reportes: { reportes: [] }
});

const cuentaServicio = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "{}");
if (!cuentaServicio.project_id || !cuentaServicio.private_key)
  throw new Error("Configura FIREBASE_SERVICE_ACCOUNT_JSON con la cuenta de servicio de Firebase.");
initializeApp({ credential: cert(cuentaServicio) });
const firestore = getFirestore();
const cache = POR_DEFECTO();
let usuariosPersistidos = new Map();
let reportesPersistidos = new Map();
let escriturasPendientes = Promise.resolve();

function leer(nombre) { return cache[nombre]; }

function guardar(nombre, datos) {
  cache[nombre] = datos;
  escriturasPendientes = escriturasPendientes.catch(() => {}).then(async () => {
    if (nombre === "usuarios") {
      const actuales = new Set(datos.usuarios.map(u => u.id));
      const ops = [
        ...datos.usuarios.filter(u => usuariosPersistidos.get(u.id) !== JSON.stringify(u)).map(u => ({ tipo: "set", id: u.id, dato: u })),
        ...[...usuariosPersistidos.keys()].filter(id => !actuales.has(id)).map(id => ({ tipo: "delete", id }))
      ];
      for (let i = 0; i < ops.length; i += 450) {
        const batch = firestore.batch();
        for (const op of ops.slice(i, i + 450)) {
          const ref = firestore.collection("usuarios").doc(op.id);
          if (op.tipo === "set") batch.set(ref, op.dato); else batch.delete(ref);
        }
        await batch.commit();
      }
      usuariosPersistidos = new Map(datos.usuarios.map(u => [u.id, JSON.stringify(u)]));
      return;
    }
    if (nombre === "reportes") {
      const actuales = new Set(datos.reportes.map(r => r.id));
      const ops = [
        ...datos.reportes.filter(r => reportesPersistidos.get(r.id) !== JSON.stringify(r)).map(r => ({ tipo: "set", id: r.id, dato: r })),
        ...[...reportesPersistidos.keys()].filter(id => !actuales.has(id)).map(id => ({ tipo: "delete", id }))
      ];
      for (let i = 0; i < ops.length; i += 450) {
        const batch = firestore.batch();
        for (const op of ops.slice(i, i + 450)) {
          const ref = firestore.collection("reportes").doc(op.id);
          if (op.tipo === "set") batch.set(ref, op.dato); else batch.delete(ref);
        }
        await batch.commit();
      }
      reportesPersistidos = new Map(datos.reportes.map(r => [r.id, JSON.stringify(r)]));
      return;
    }
    await firestore.collection("configuracion").doc(nombre).set({ datos });
  });
}

async function preparar() {
  const [usuarios, reportes, logros, juegos] = await Promise.all([
    firestore.collection("usuarios").get(), firestore.collection("reportes").get(),
    firestore.collection("configuracion").doc("logros").get(),
    firestore.collection("configuracion").doc("juegos").get()
  ]);
  cache.usuarios.usuarios = usuarios.docs.map(d => d.data());
  cache.reportes.reportes = reportes.docs.map(d => d.data());
  usuariosPersistidos = new Map(cache.usuarios.usuarios.map(u => [u.id, JSON.stringify(u)]));
  reportesPersistidos = new Map(cache.reportes.reportes.map(r => [r.id, JSON.stringify(r)]));
  if (logros.exists) cache.logros = logros.data().datos;
  if (juegos.exists) cache.juegos = juegos.data().datos;

  if (!cache.usuarios.usuarios.some(u => u.rol === "administrador")) {
    const usuario = process.env.LUDUS_ADMIN_USER;
    const correo = process.env.LUDUS_ADMIN_EMAIL;
    const clave = process.env.LUDUS_ADMIN_PASSWORD;
    if (usuario && correo && clave) {
      const errorCuenta = validarCuenta({ usuario, correo, clave });
      if (errorCuenta) throw new Error("Credenciales iniciales de administrador no válidas: " + errorCuenta);
      const salt = crypto.randomBytes(16).toString("hex");
      const claveHash = crypto.scryptSync(clave, salt, 64).toString("hex");
      cache.usuarios.usuarios.push({ ...nuevoUsuario(usuario, correo, "", "administrador"), claveHash, sal: salt });
      guardar("usuarios", cache.usuarios);
      await escriturasPendientes;
    } else {
      console.warn("No hay administrador. Define LUDUS_ADMIN_USER, LUDUS_ADMIN_EMAIL y LUDUS_ADMIN_PASSWORD en el servicio.");
    }
  }
}

// Completa los campos que falten en usuarios antiguos
function normalizar(u) {
  if (!ROLES.includes(u.rol)) u.rol = "jugador";
  u.monedas = u.monedas || 0;
  u.logros = u.logros || [];
  u.puntuaciones = u.puntuaciones || [];
  u.puntuaciones.forEach(p => { if (!p.id) p.id = crypto.randomUUID(); });
  return u;
}

function cargarUsuarios() {
  const bd = leer("usuarios");
  bd.usuarios.forEach(normalizar);
  return bd;
}

function nuevoUsuario(usuario, correo, clave, rol) {
  return {
    id: crypto.randomUUID(),
    usuario,
    correo,
    clave,              
    rol,
    monedas: 0,
    logros: [],           
    puntuaciones: [],      
    creado: new Date().toISOString()
  };
}

function iguales(a, b) {
  const A = Buffer.from(String(a)), B = Buffer.from(String(b));
  return A.length === B.length && crypto.timingSafeEqual(A, B);
}

function claveCorrecta(clave, u) {
  if (u.clave !== undefined) return iguales(clave, u.clave);
  if (u.claveHash) { 
    const calculado = crypto.scryptSync(clave, u.sal, 64);
    const esperado = Buffer.from(u.claveHash, "hex");
    return calculado.length === esperado.length && crypto.timingSafeEqual(calculado, esperado);
  }
  return false;
}

function guardarHash(clave, usuario) {
  const sal = crypto.randomBytes(16).toString("hex");
  usuario.claveHash = crypto.scryptSync(clave, sal, 64).toString("hex");
  usuario.sal = sal;
  delete usuario.clave;
}


const sesiones = new Map(); 

function crearSesion(idUsuario) {
  const token = crypto.randomBytes(32).toString("hex");
  sesiones.set(token, { id: idUsuario, vence: Date.now() + DURACION_SESION });
  return token;
}

function usuarioDeSesion(req) {
  const cabecera = req.headers.authorization || "";
  const token = cabecera.startsWith("Bearer ") ? cabecera.slice(7) : "";
  const sesion = sesiones.get(token);
  if (!sesion || sesion.vence < Date.now()) {
    sesiones.delete(token);
    return null;
  }
  return cargarUsuarios().usuarios.find(u => u.id === sesion.id) || null;
}


const publico = u => ({
  id: u.id, usuario: u.usuario, correo: u.correo, rol: u.rol, monedas: u.monedas, creado: u.creado
});

function responder(res, estado, datos) {
  const enviar = (codigo, contenido) => {
    if (res.headersSent) return;
    const origen = process.env.LUDUS_ALLOWED_ORIGIN || "";
    if (origen) {
      res.setHeader("Access-Control-Allow-Origin", origen);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    }
    res.writeHead(codigo, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(contenido));
  };
  escriturasPendientes.then(() => enviar(estado, datos)).catch(error =>
    enviar(500, { error: "No se pudieron guardar los datos. Inténtalo de nuevo." })
  );
}

function leerCuerpo(req) {
  return new Promise((resolver, rechazar) => {
    let texto = "";
    req.on("data", trozo => {
      texto += trozo;
      if (texto.length > 10_000) { rechazar(new Error("Petición demasiado grande")); req.destroy(); }
    });
    req.on("end", () => {
      try { resolver(texto ? JSON.parse(texto) : {}); }
      catch { rechazar(new Error("JSON inválido")); }
    });
  });
}


function exigir(req, res, ...rolesPermitidos) {
  const u = usuarioDeSesion(req);
  if (!u) { responder(res, 401, { error: "Sesión no válida." }); return null; }
  if (rolesPermitidos.length && !rolesPermitidos.includes(u.rol)) {
    responder(res, 403, { error: "No tienes permiso para hacer esto." });
    return null;
  }
  return u;
}


const intentos = new Map();
function demasiadosIntentos(ip) {
  const ahora = Date.now();
  const lista = (intentos.get(ip) || []).filter(t => ahora - t < 5 * 60 * 1000);
  intentos.set(ip, lista);
  return lista.length >= 10;
}
const anotarFallo = ip => intentos.set(ip, [...(intentos.get(ip) || []), Date.now()]);


const REGLA_USUARIO = /^[A-Za-z0-9_]{3,20}$/;
const REGLA_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validarCuenta({ usuario, correo, clave }) {
  if (typeof usuario !== "string" || !REGLA_USUARIO.test(usuario.trim()))
    return "El usuario debe tener de 3 a 20 caracteres: letras, números o guion bajo.";
  if (typeof correo !== "string" || !REGLA_CORREO.test(correo.trim()) || correo.length > 80)
    return "Escribe un correo válido.";
  if (typeof clave !== "string" || clave.length < 6 || clave.length > 64)
    return "La contraseña debe tener entre 6 y 64 caracteres.";
  return null;
}


function crearCuenta(datos, rol) {
  const error = validarCuenta(datos);
  if (error) return { error, estado: 400 };

  const usuario = datos.usuario.trim();
  const correo = datos.correo.trim().toLowerCase();
  const bd = cargarUsuarios();
  if (bd.usuarios.some(u => u.usuario.toLowerCase() === usuario.toLowerCase()))
    return { error: "Ese nombre de usuario ya está en uso.", estado: 409 };
  if (bd.usuarios.some(u => u.correo === correo))
    return { error: "Ese correo ya tiene una cuenta.", estado: 409 };

  const nuevo = nuevoUsuario(usuario, correo, "", rol);
  guardarHash(datos.clave, nuevo);
  bd.usuarios.push(nuevo);
  guardar("usuarios", bd);
  return { nuevo };
}

async function api(req, res, ruta, consulta) {
  const ip = req.socket.remoteAddress;
  const metodo = req.method;
  const [, recurso, id, sub, id2] = ruta.split("/").filter(Boolean);   

  if (metodo === "POST" && recurso === "registro" && !id) {
    const r = crearCuenta(await leerCuerpo(req), "jugador");  
    if (r.error) return responder(res, r.estado, { error: r.error });
    return responder(res, 201, { token: crearSesion(r.nuevo.id), usuario: publico(r.nuevo) });
  }

  if (metodo === "POST" && recurso === "login" && !id) {
    if (demasiadosIntentos(ip))
      return responder(res, 429, { error: "Demasiados intentos. Espera unos minutos." });

    const { identificador, clave } = await leerCuerpo(req);
    const buscado = String(identificador || "").trim().toLowerCase();
    const bd = cargarUsuarios();
    const u = bd.usuarios.find(x => x.usuario.toLowerCase() === buscado || x.correo === buscado);

    if (!u || !claveCorrecta(String(clave || ""), u)) {
      anotarFallo(ip);
      return responder(res, 401, { error: "Usuario o contraseña incorrectos." });
    }
    if (u.clave !== undefined || !u.claveHash) {   // migra cuentas existentes a hash seguro
      guardarHash(String(clave), u);
      guardar("usuarios", bd);
    }
    return responder(res, 200, { token: crearSesion(u.id), usuario: publico(u) });
  }

  if (metodo === "GET" && recurso === "yo") {
    const u = exigir(req, res);
    return u && responder(res, 200, { usuario: publico(u) });
  }

  if (metodo === "GET" && recurso === "resumen") {
    const yo = exigir(req, res);
    if (!yo) return;
    const partidas = yo.puntuaciones;
    const ranking = new Map();
    for (const u of cargarUsuarios().usuarios) for (const p of u.puntuaciones) {
      const clave = u.id + "|" + p.juego;
      if (!ranking.has(clave) || ranking.get(clave).puntos < p.puntos)
        ranking.set(clave, { id: u.id, jugador: u.usuario, juego: p.juego, puntos: p.puntos });
    }
    const catalogo = new Map(leer("logros").logros.map(l => [l.id, l]));
    const logrosRecientes = [...yo.logros].reverse().map(id => catalogo.get(id)).filter(Boolean).slice(0, 3);
    return responder(res, 200, { estadisticas: {
      partidas: partidas.length,
      juegos: new Set(partidas.map(p => p.juego)).size,
      mejor: Math.max(0, ...partidas.map(p => p.puntos)),
      logros: yo.logros.length
    }, ranking: [...ranking.values()]
      .sort((a, b) => b.puntos - a.puntos).slice(0, 5), logrosRecientes });
  }

  if (metodo === "POST" && recurso === "salir") {
    sesiones.delete((req.headers.authorization || "").slice(7));
    return responder(res, 200, { ok: true });
  }

  // ----- juegos -----
  if (metodo === "GET" && recurso === "juegos" && !id) {
    if (!exigir(req, res)) return;
    return responder(res, 200, { juegos: leer("juegos").juegos });
  }

  if (metodo === "POST" && recurso === "juegos" && id === "estado") {
    if (!exigir(req, res, "administrador")) return;
    const { id: idJuego, estado } = await leerCuerpo(req);
    if (!["activo", "pausado"].includes(estado))
      return responder(res, 400, { error: "Estado no válido." });
    const bd = leer("juegos");
    const juego = bd.juegos.find(j => j.id === idJuego);
    if (!juego) return responder(res, 404, { error: "Ese juego no existe." });
    juego.estado = estado;
    guardar("juegos", bd);
    return responder(res, 200, { juegos: bd.juegos });
  }

  
  if (metodo === "GET" && recurso === "rankings") {
    if (!exigir(req, res)) return;
    const filtro = consulta.get("juego") || "todos";
    const mejores = new Map();
    for (const u of cargarUsuarios().usuarios) {
      for (const p of u.puntuaciones) {
        if (filtro !== "todos" && p.juego !== filtro) continue;
        const clave = u.id + "|" + p.juego;
        if (!mejores.has(clave) || mejores.get(clave).puntos < p.puntos)
          mejores.set(clave, { jugador: u.usuario, juego: p.juego, puntos: p.puntos });
      }
    }
    const ranking = [...mejores.values()].sort((a, b) => b.puntos - a.puntos).slice(0, 50);
    return responder(res, 200, { ranking });
  }

  // ----- logros -----
  if (metodo === "GET" && recurso === "logros" && !id) {
    const yo = exigir(req, res);
    if (!yo) return;
    const hechos = new Set(yo.logros);
    const logros = leer("logros").logros.map(l => {
      const conseguido = hechos.has(l.id);
      const verNombre = !l.oculto || conseguido || yo.rol === "administrador";
      
      return { id: l.id, juego: l.juego, monedas: l.monedas, oculto: l.oculto, conseguido,
               ...(l.descripcion ? { descripcion: l.descripcion } : {}),
               ...(verNombre ? { nombre: l.nombre } : {}) };
    });
    return responder(res, 200, { logros });
  }

  if (metodo === "POST" && recurso === "logros" && !id) {
    if (!exigir(req, res, "administrador")) return;
    const { nombre, descripcion, monedas, juego, oculto } = await leerCuerpo(req);
    const nombreLimpio = typeof nombre === "string" ? nombre.trim() : "";
    const descripcionLimpia = typeof descripcion === "string" ? descripcion.trim() : "";
    if (nombreLimpio.length < 3 || nombreLimpio.length > 40)
      return responder(res, 400, { error: "El nombre del logro debe tener de 3 a 40 caracteres." });
    if (descripcionLimpia.length < 3 || descripcionLimpia.length > 160)
      return responder(res, 400, { error: "La descripción debe tener de 3 a 160 caracteres." });
    if (!Number.isInteger(monedas) || monedas < 1 || monedas > 20)
      return responder(res, 400, { error: "Las monedas deben ser un número entero de 1 a 20." });
    if (juego !== "general" && !leer("juegos").juegos.some(j => j.id === juego))
      return responder(res, 400, { error: "Elige un juego válido o General." });
    if (typeof oculto !== "boolean")
      return responder(res, 400, { error: "Indica si el logro es oculto o visible." });

    const bd = leer("logros");
    const nuevo = { id: crypto.randomUUID(), nombre: nombreLimpio, descripcion: descripcionLimpia, monedas, juego, oculto, creado: new Date().toISOString() };
    bd.logros.push(nuevo);
    guardar("logros", bd);
    return responder(res, 201, { logro: nuevo });
  }


  if (recurso === "puntuaciones") {
    const yo = exigir(req, res);
    if (!yo) return;
    const bd = cargarUsuarios();
    const u = bd.usuarios.find(x => x.id === yo.id);
    const mejorDe = juego => Math.max(0, ...u.puntuaciones.filter(p => p.juego === juego).map(p => p.puntos));

    if (metodo === "GET" && id)                                  // mi mejor puntuación en un juego
      return responder(res, 200, { mejor: mejorDe(id) });

    if (metodo === "POST" && !id) {
      const { juego, puntos } = await leerCuerpo(req);
      const j = leer("juegos").juegos.find(x => x.id === juego);
      if (!j) return responder(res, 400, { error: "Ese juego no existe." });
      if (j.estado !== "activo") return responder(res, 403, { error: "Este juego está pausado." });
      if (!Number.isInteger(puntos) || puntos < 0 || puntos > 1_000_000)
        return responder(res, 400, { error: "Puntuación no válida." });
      const catalogo = leer("logros").logros;
      const nuevosLogros = u.puntuaciones.some(p => p.juego === juego) ? [] :
        catalogo.filter(l => l.id.startsWith("primera-") && l.juego === juego && !u.logros.includes(l.id));
      nuevosLogros.forEach(l => { u.logros.push(l.id); u.monedas += l.monedas; });
      if (puntos === 0) {
        if (nuevosLogros.length) guardar("usuarios", bd);
        return responder(res, 200, { guardada: false, esRecord: false, mejor: mejorDe(juego), logrosNuevos: nuevosLogros.map(l => l.nombre), monedas: u.monedas });
      }

      const antes = mejorDe(juego);
      u.puntuaciones.push({ id: crypto.randomUUID(), juego, puntos, fecha: new Date().toISOString() });
      
      const delJuego = u.puntuaciones.filter(p => p.juego === juego).sort((a, b) => b.puntos - a.puntos);
      const sobran = new Set(delJuego.slice(20).map(p => p.id));
      u.puntuaciones = u.puntuaciones.filter(p => !sobran.has(p.id));
      guardar("usuarios", bd);
      return responder(res, 201, { guardada: true, esRecord: puntos > antes, mejor: Math.max(antes, puntos), logrosNuevos: nuevosLogros.map(l => l.nombre), monedas: u.monedas });
    }
  }


  if (recurso === "jugadores") {
    const yo = exigir(req, res, "moderador");
    if (!yo) return;
    const bd = cargarUsuarios();

    if (metodo === "GET" && !id) {
      const jugadores = bd.usuarios.filter(u => u.rol === "jugador")
        .map(u => ({ id: u.id, usuario: u.usuario }))
        .sort((a, b) => a.usuario.localeCompare(b.usuario));
      return responder(res, 200, { jugadores });
    }

    const jugador = bd.usuarios.find(u => u.id === id && u.rol === "jugador");
    if (!jugador) return responder(res, 404, { error: "Ese jugador no existe." });

    if (metodo === "GET" && !sub)
      return responder(res, 200, { jugador: detalleUsuario(jugador) });

    if (metodo === "POST" && sub === "reportar") {
      const { motivo } = await leerCuerpo(req);
      const texto = typeof motivo === "string" ? motivo.trim() : "";
      if (texto.length < 3 || texto.length > 200)
        return responder(res, 400, { error: "Escribe un motivo de 3 a 200 caracteres." });
      const rep = leer("reportes");
      rep.reportes.push({
        id: crypto.randomUUID(), reportado: jugador.id, reportadoPor: yo.id,
        motivo: texto, fecha: new Date().toISOString()
      });
      guardar("reportes", rep);
      return responder(res, 201, { ok: true });
    }

    if (metodo === "DELETE" && sub === "puntuaciones" && id2) {
      const antes = jugador.puntuaciones.length;
      jugador.puntuaciones = jugador.puntuaciones.filter(p => p.id !== id2);
      if (jugador.puntuaciones.length === antes)
        return responder(res, 404, { error: "Esa puntuación no existe." });
      guardar("usuarios", bd);
      return responder(res, 200, { jugador: detalleUsuario(jugador) });
    }
  }


  if (recurso === "usuarios") {
    const yo = exigir(req, res, "administrador");
    if (!yo) return;
    const bd = cargarUsuarios();

    if (metodo === "GET" && !id) {
      const usuarios = bd.usuarios.map(u => ({ id: u.id, usuario: u.usuario, rol: u.rol }))
        .sort((a, b) => a.usuario.localeCompare(b.usuario));
      return responder(res, 200, { usuarios });
    }

    if (metodo === "POST" && !id) {
      const datos = await leerCuerpo(req);
      if (!ROLES.includes(datos.rol)) return responder(res, 400, { error: "Elige un rol válido." });
      const r = crearCuenta(datos, datos.rol);
      if (r.error) return responder(res, r.estado, { error: r.error });
      return responder(res, 201, { usuario: publico(r.nuevo) });
    }

    const objetivo = bd.usuarios.find(u => u.id === id);
    if (!objetivo) return responder(res, 404, { error: "Ese usuario no existe." });

    if (metodo === "GET") {
      const nombres = new Map(bd.usuarios.map(u => [u.id, u.usuario]));
      const reportes = leer("reportes").reportes.filter(r => r.reportado === objetivo.id)
        .map(r => ({ id: r.id, motivo: r.motivo, fecha: r.fecha, por: nombres.get(r.reportadoPor) || "(usuario eliminado)" }));
      return responder(res, 200, { usuario: { ...detalleUsuario(objetivo), reportes } });
    }

    if (metodo === "DELETE") {
      if (objetivo.id === yo.id)
        return responder(res, 400, { error: "No puedes eliminar tu propia cuenta." });
      if (objetivo.rol === "administrador" && bd.usuarios.filter(u => u.rol === "administrador").length <= 1)
        return responder(res, 400, { error: "Debe quedar al menos un administrador." });

      bd.usuarios = bd.usuarios.filter(u => u.id !== objetivo.id);
      guardar("usuarios", bd);
      const rep = leer("reportes");
      rep.reportes = rep.reportes.filter(r => r.reportado !== objetivo.id);
      guardar("reportes", rep);
      for (const [token, s] of sesiones) if (s.id === objetivo.id) sesiones.delete(token);
      return responder(res, 200, { ok: true });
    }
  }

  responder(res, 404, { error: "No existe esa ruta." });
}

function detalleUsuario(u) {
  const catalogo = new Map(leer("logros").logros.map(l => [l.id, l.nombre]));
  return {
    ...publico(u),
    logros: u.logros.filter(i => catalogo.has(i)).map(i => catalogo.get(i)),
    puntuaciones: u.puntuaciones
  };
}

const TIPOS = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".ico": "image/x-icon"
};

function estatico(req, res, ruta) {
  if (ruta === "/") {
    res.writeHead(302, { Location: "/Interfazes/Inicio_Secion.html" });
    return res.end();
  }
  const archivo = path.normalize(path.join(RAIZ, decodeURIComponent(ruta)));
  const primera = path.relative(RAIZ, archivo).split(path.sep)[0];

  if (!archivo.startsWith(RAIZ + path.sep) || !CARPETAS_PUBLICAS.includes(primera)) {
    res.writeHead(404); return res.end("No encontrado");
  }
  fs.readFile(archivo, (err, contenido) => {
    if (err) { res.writeHead(404); return res.end("No encontrado"); }
    res.writeHead(200, { "Content-Type": TIPOS[path.extname(archivo).toLowerCase()] || "application/octet-stream" });
    res.end(contenido);
  });
}

const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const origen = process.env.LUDUS_ALLOWED_ORIGIN || "";
  if (origen && req.headers.origin === origen) {
    res.setHeader("Access-Control-Allow-Origin", origen);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
  }
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
  try {
    if (url.pathname.startsWith("/api/")) await api(req, res, url.pathname, url.searchParams);
    else estatico(req, res, url.pathname);
  } catch (e) {
    responder(res, 400, { error: e.message });
  }
});

preparar().then(async () => {
  await escriturasPendientes;
  servidor.listen(PUERTO, () => console.log("Ludus listo en el puerto " + PUERTO));
}).catch(e => {
  console.error("No se pudo iniciar Ludus:", e);
  process.exit(1);
});
