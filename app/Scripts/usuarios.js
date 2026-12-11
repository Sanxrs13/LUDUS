// ===== LUDUS · Usuarios (solo administrador) =====
// Ver todos los usuarios, elegir uno para ver sus datos, eliminarlo o crear uno nuevo con su rol.
(() => {
  const lista = document.getElementById("lista");
  const buscar = document.getElementById("buscar");
  const detalle = document.getElementById("detalle");
  const btnCrear = document.getElementById("btn-crear");
  const esc = Api.esc;

  let usuarios = [];
  let seleccionado = null;

  const fecha = f => new Date(f).toLocaleDateString("es");

  function dibujarLista() {
    const texto = buscar.value.trim().toLowerCase();
    const visibles = usuarios.filter(u => u.usuario.toLowerCase().includes(texto));
    lista.innerHTML = visibles.length
      ? visibles.map(u => '<li><button type="button" data-id="' + esc(u.id) + '"' +
          (u.id === seleccionado ? ' aria-current="true"' : "") + ">" + esc(u.usuario) +
          '<span class="rol rol--' + esc(u.rol) + '">' + esc(u.rol) + "</span></button></li>").join("")
      : '<li class="fila__dato">No hay usuarios con ese nombre.</li>';
  }

  async function recargarLista() {
    usuarios = (await Api.get("/api/usuarios")).usuarios;
    dibujarLista();
  }

  function dibujarDetalle(u, mensaje) {
    const reportes = u.reportes.length
      ? '<ul class="reportes">' + u.reportes.map(r =>
          "<li>" + esc(r.motivo) + "<small>Reportado por " + esc(r.por) + " · " + fecha(r.fecha) + "</small></li>").join("") + "</ul>"
      : '<p class="fila__dato">Sin reportes.</p>';

    const esYo = u.id === Sesion.usuario.id;
    detalle.innerHTML =
      "<h3>" + esc(u.usuario) + '<span class="rol rol--' + esc(u.rol) + '">' + esc(u.rol) + "</span></h3>" +
      '<dl class="datos"><dt>Correo</dt><dd>' + esc(u.correo) + "</dd>" +
      "<dt>Monedas</dt><dd>" + u.monedas + "</dd>" +
      "<dt>Cuenta creada</dt><dd>" + fecha(u.creado) + "</dd>" +
      "<dt>Logros</dt><dd>" + u.logros.length + " conseguidos</dd>" +
      "<dt>Puntuaciones</dt><dd>" + u.puntuaciones.length + " guardadas</dd></dl>" +
      "<h4>Reportes recibidos</h4>" + reportes +
      '<div class="acciones"><button type="button" class="btn btn--rojo" id="btn-eliminar"' + (esYo ? " disabled" : "") +
      (esYo ? ' title="No puedes eliminar tu propia cuenta"' : "") + ">Eliminar usuario</button></div>" +
      '<p class="aviso' + (mensaje ? " aviso--" + mensaje.tipo : "") + '" id="aviso" role="status">' + (mensaje ? esc(mensaje.texto) : "") + "</p>";
  }

  async function elegir(id, mensaje) {
    seleccionado = id;
    dibujarLista();
    try {
      dibujarDetalle((await Api.get("/api/usuarios/" + id)).usuario, mensaje);
    } catch (error) {
      detalle.innerHTML = '<p class="aviso aviso--error">' + esc(error.message) + "</p>";
    }
  }

  function mostrarFormulario() {
    seleccionado = null;
    dibujarLista();
    detalle.innerHTML =
      "<h3>Crear usuario</h3>" +
      '<form class="form-usuario" id="form-usuario" novalidate>' +
        '<div><label class="rotulo" for="n-usuario">Usuario</label><input class="campo-form" id="n-usuario" maxlength="20" autocomplete="off" required></div>' +
        '<div><label class="rotulo" for="n-correo">Correo</label><input class="campo-form" id="n-correo" type="email" maxlength="80" autocomplete="off" required></div>' +
        '<div><label class="rotulo" for="n-clave">Contraseña</label><input class="campo-form" id="n-clave" type="password" maxlength="64" autocomplete="new-password" required></div>' +
        '<div><label class="rotulo" for="n-rol">Rol</label><select class="campo-form" id="n-rol">' +
          '<option value="jugador">Jugador</option><option value="moderador">Moderador</option><option value="administrador">Administrador</option></select></div>' +
        '<div><button type="submit" class="btn">Crear usuario</button></div>' +
      "</form>" +
      '<p class="aviso" id="aviso" role="status"></p>';
    document.getElementById("n-usuario").focus();
  }

  lista.addEventListener("click", e => {
    const b = e.target.closest("button[data-id]");
    if (b) elegir(b.dataset.id);
  });
  buscar.addEventListener("input", dibujarLista);
  btnCrear.addEventListener("click", mostrarFormulario);

  detalle.addEventListener("click", async e => {
    if (e.target.id !== "btn-eliminar") return;
    const u = usuarios.find(x => x.id === seleccionado);
    if (!u || !confirm("¿Eliminar a " + u.usuario + "? Se borrarán sus datos y no se puede deshacer.")) return;
    try {
      await Api.borrar("/api/usuarios/" + u.id);
      seleccionado = null;
      await recargarLista();
      detalle.innerHTML = '<p class="aviso aviso--ok">Usuario "' + esc(u.usuario) + '" eliminado.</p>';
    } catch (error) {
      const aviso = document.getElementById("aviso");
      aviso.className = "aviso aviso--error";
      aviso.textContent = error.message;
    }
  });

  detalle.addEventListener("submit", async e => {
    e.preventDefault();
    const aviso = document.getElementById("aviso");
    aviso.className = "aviso";
    aviso.textContent = "";
    try {
      const { usuario } = await Api.post("/api/usuarios", {
        usuario: document.getElementById("n-usuario").value,
        correo: document.getElementById("n-correo").value,
        clave: document.getElementById("n-clave").value,
        rol: document.getElementById("n-rol").value
      });
      await recargarLista();
      await elegir(usuario.id, { tipo: "ok", texto: "Usuario creado." });
    } catch (error) {
      aviso.className = "aviso aviso--error";
      aviso.textContent = error.message;
    }
  });

  Sesion.listo.then(async () => {
    try {
      await recargarLista();
    } catch (error) {
      detalle.innerHTML = '<p class="aviso aviso--error">' + esc(error.message) + "</p>";
    }
  });
})();
