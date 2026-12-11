// ===== LUDUS · página de inicio =====
// Dibuja las tarjetas de juegos desde el servidor.
// Si un juego está pausado nadie puede jugarlo; el administrador puede cambiar el estado.
(() => {
  const lista = document.getElementById("juegos-lista");
  const aviso = document.getElementById("aviso-juegos");
  const esc = Api.esc;
  let esAdmin = false;

  function dibujar(juegos) {
    lista.innerHTML = juegos.map(j => {
      const activo = j.estado === "activo";
      const boton = activo
        ? '<a class="jugar" href="' + esc(j.id) + '.html">▶ Jugar</a>'
        : '<span class="jugar jugar--pausado" aria-disabled="true">⏸ Pausado</span>';
      const control = esAdmin
        ? '<button type="button" class="btn btn--suave" data-cambiar="' + esc(j.id) + '" data-a="' +
          (activo ? "pausado" : "activo") + '">' + (activo ? "Pausar juego" : "Activar juego") + "</button>"
        : "";
      return '<article class="juego' + (activo ? "" : " juego--pausado") + '">' +
        "<h3>" + esc(j.nombre) + '</h3><div class="juego__imagen"></div>' + boton + control + "</article>";
    }).join("");
  }

  async function dibujarResumen(usuario) {
    const ranking = document.getElementById("ranking-inicio");
    const estadisticas = document.getElementById("estadisticas-inicio");
    const recientes = document.getElementById("logros-inicio");
    try {
      const datos = await Api.get("/api/resumen");
      ranking.innerHTML = datos.ranking.length
        ? datos.ranking.map((p, i) => "<li><strong>" + (i + 1) + ". " + esc(p.jugador) + "</strong><span>" + esc(p.juego) + " · " + Number(p.puntos).toLocaleString("es") + " pts</span></li>").join("")
        : "<li>Aún no hay puntuaciones.</li>";
      const e = datos.estadisticas;
      estadisticas.innerHTML = "<li><strong>Partidas registradas</strong><span>" + e.partidas + "</span></li>" +
        "<li><strong>Juegos probados</strong><span>" + e.juegos + " de " + (await Api.get("/api/juegos")).juegos.length + "</span></li>" +
        "<li><strong>Mejor puntuación</strong><span>" + Number(e.mejor).toLocaleString("es") + " pts</span></li>" +
        "<li><strong>Logros conseguidos</strong><span>" + e.logros + " · " + usuario.monedas + " monedas</span></li>";
      recientes.innerHTML = datos.logrosRecientes.length
        ? datos.logrosRecientes.map(l => "<li><strong>" + esc(l.nombre) + "</strong><span>+" + l.monedas + " monedas</span></li>").join("")
        : "<li>Juega por primera vez para desbloquear tus logros.</li>";
    } catch (error) {
      ranking.innerHTML = estadisticas.innerHTML = recientes.innerHTML = "<li>" + esc(error.message) + "</li>";
    }
  }

  lista.addEventListener("click", async e => {
    const cambiar = e.target.closest("[data-cambiar]");
    if (!cambiar) return;
    aviso.textContent = "";
    cambiar.disabled = true;
    try {
      const { juegos } = await Api.post("/api/juegos/estado", { id: cambiar.dataset.cambiar, estado: cambiar.dataset.a });
      dibujar(juegos);
    } catch (error) {
      aviso.textContent = error.message;
      cambiar.disabled = false;
    }
  });

  Sesion.listo.then(async usuario => {
    esAdmin = usuario.rol === "administrador";
    dibujarResumen(usuario);
    try {
      dibujar((await Api.get("/api/juegos")).juegos);
    } catch (error) {
      aviso.textContent = error.message;
    }
  });
})();
