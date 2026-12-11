// ===== LUDUS · base compartida de todos los juegos =====
// Se encarga de: comprobar que el juego no esté pausado por el administrador, marcador,
// pausa, reiniciar, cartel de fin de partida, guardar la puntuación y botones para celular.
//
// Cómo lo usa cada juego:
//   Juego.arrancar("snake", { reiniciar: nuevaPartida, etiquetas: ["Nivel"], accion: "Disparar" });
//   Juego.enPausa            → true si no hay que avanzar el juego
//   Juego.puntos(n)          → muestra la puntuación
//   Juego.extra(1, valor)    → muestra el dato 1 o 2 del marcador (nivel, vidas...)
//   Juego.fin(puntos, titulo, texto) → termina la partida y guarda la puntuación
const Juego = (() => {
  const $ = id => document.getElementById(id);
  const BLOQUEADAS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "];

  let idJuego, alReiniciar = () => {}, mejor = 0;
  let enCurso = false, pausado = false;

  function capa(titulo, texto, boton, alPulsar) {
    $("capa-titulo").textContent = titulo;
    $("capa-texto").textContent = texto || "";
    const b = $("capa-boton");
    b.hidden = !boton;
    b.textContent = boton || "";
    b.onclick = () => { b.blur(); alPulsar && alPulsar(); };
    $("capa").hidden = false;
  }

  function ocultarCapa() { $("capa").hidden = true; }

  function nuevaPartida() {
    pausado = false;
    enCurso = true;
    $("btn-pausa").textContent = "Pausar";
    ocultarCapa();
    api.puntos(0);
    alReiniciar();
  }

  function pausar(valor) {
    if (!enCurso) return;
    pausado = valor;
    $("btn-pausa").textContent = valor ? "Continuar" : "Pausar";
    if (valor) capa("Pausa", "", "Continuar", () => pausar(false));
    else ocultarCapa();
  }

  function crearPad(accion) {
    const pad = document.createElement("div");
    pad.className = "pad";
    const teclas = [["◀", "ArrowLeft"], ["▲", "ArrowUp"], ["▼", "ArrowDown"], ["▶", "ArrowRight"]];
    if (accion) teclas.push([accion, " "]);

    teclas.forEach(([texto, tecla]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = texto;
      if (texto === accion) b.style.gridColumn = "1 / -1";
      let repetir;
      const enviar = tipo => document.dispatchEvent(new KeyboardEvent(tipo, { key: tecla, bubbles: true }));
      const soltar = () => { clearInterval(repetir); enviar("keyup"); };
      b.addEventListener("pointerdown", e => { e.preventDefault(); enviar("keydown"); repetir = setInterval(() => enviar("keydown"), 120); });
      ["pointerup", "pointerleave", "pointercancel"].forEach(ev => b.addEventListener(ev, soltar));
      pad.appendChild(b);
    });
    document.querySelector(".juego-area").after(pad);
  }

  const api = {
    get enPausa() { return pausado || !enCurso; },

    puntos(n) { $("puntos").textContent = n.toLocaleString("es"); },

    extra(i, valor) { $("e" + i).textContent = valor; },

    async fin(puntos, titulo = "Fin del juego", texto = "") {
      enCurso = false;
      capa(titulo, texto + " Puntos: " + puntos.toLocaleString("es") + ". Guardando…", "Jugar de nuevo", nuevaPartida);
      let mensaje;
      try {
        const r = await Api.post("/api/puntuaciones", { juego: idJuego, puntos });
        const monedas = document.getElementById("monedas");
        if (monedas && r.monedas !== undefined) monedas.textContent = r.monedas;
        if (r.guardada) {
          mejor = r.mejor;
          $("mejor").textContent = mejor.toLocaleString("es");
          mensaje = r.esRecord ? "¡Nuevo récord personal!" : "Puntuación guardada.";
        } else mensaje = "Esta vez no sumaste puntos.";
        if (r.logrosNuevos && r.logrosNuevos.length) mensaje += " ¡Logro conseguido: " + r.logrosNuevos.join(", ") + "! Ganaste monedas.";
      } catch (error) {
        mensaje = "No se pudo guardar: " + error.message;
      }
      $("capa-texto").textContent = texto + " Puntos: " + puntos.toLocaleString("es") + ". " + mensaje;
    },

    async arrancar(id, opciones = {}) {
      idJuego = id;
      alReiniciar = opciones.reiniciar || alReiniciar;

      // datos extra del marcador (por ejemplo Nivel o Vidas)
      [1, 2].forEach(i => {
        const nombre = (opciones.etiquetas || [])[i - 1];
        $("e" + i + "-t").hidden = $("e" + i).hidden = !nombre;
        if (nombre) $("e" + i + "-t").textContent = nombre;
      });

      await Sesion.listo;
      try {
        const juegos = (await Api.get("/api/juegos")).juegos;
        const j = juegos.find(x => x.id === id);
        if (!j || j.estado !== "activo") {
          capa("Juego pausado", "El administrador pausó este juego. Vuelve más tarde.");
          return;
        }
        mejor = (await Api.get("/api/puntuaciones/" + id)).mejor;
        $("mejor").textContent = mejor.toLocaleString("es");
      } catch (error) {
        capa("No se pudo cargar", error.message);
        return;
      }

      $("btn-pausa").onclick = e => { e.target.blur(); pausar(!pausado); };
      $("btn-reiniciar").onclick = e => { e.target.blur(); nuevaPartida(); };
      document.addEventListener("keydown", e => {
        if (!/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && BLOQUEADAS.includes(e.key)) e.preventDefault();
        if (e.key === "p" || e.key === "P") pausar(!pausado);
      });
      document.addEventListener("visibilitychange", () => { if (document.hidden && !pausado) pausar(true); });
      if (opciones.pad !== false && matchMedia("(pointer: coarse)").matches) crearPad(opciones.accion);

      capa($("t-juego").textContent, opciones.ayuda || "", "Empezar", nuevaPartida);
    }
  };
  return api;
})();
