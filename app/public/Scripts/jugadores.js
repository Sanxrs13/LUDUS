// ===== LUDUS · Jugadores (solo moderador) =====
// Lista de jugadores; al elegir uno se ve su información y se puede reportar o eliminar una puntuación.
(() => {
  const lista = document.getElementById("lista");
  const buscar = document.getElementById("buscar");
  const detalle = document.getElementById("detalle");
  const esc = Api.esc;

  let jugadores = [];
  let seleccionado = null;
  let nombresJuego = {};

  const fecha = f => new Date(f).toLocaleDateString("es");

  function dibujarLista() {
    const texto = buscar.value.trim().toLowerCase();
    const visibles = jugadores.filter(j => j.usuario.toLowerCase().includes(texto));
    lista.innerHTML = visibles.length
      ? visibles.map(j => '<li><button type="button" data-id="' + esc(j.id) + '"' +
          (j.id === seleccionado ? ' aria-current="true"' : "") + ">" + esc(j.usuario) + "</button></li>").join("")
      : '<li class="fila__dato">No hay jugadores con ese nombre.</li>';
  }

  function dibujarDetalle(j, mensaje) {
    const logros = j.logros.length
      ? '<ul class="lista-simple">' + j.logros.map(n => "<li>" + esc(n) + "</li>").join("") + "</ul>"
      : '<p class="fila__dato">Todavía ninguno.</p>';

    const puntos = j.puntuaciones.length
      ? j.puntuaciones.map(p =>
          '<div class="fila"><span class="punt__juego">' + esc(nombresJuego[p.juego] || p.juego) + "</span>" +
          '<span class="punt__puntos fila__texto">' + p.puntos.toLocaleString("es") + "</span>" +
          '<span class="fila__dato">' + fecha(p.fecha) + "</span>" +
          '<button type="button" class="btn btn--rojo" data-borrar="' + esc(p.id) + '">Eliminar puntaje</button></div>').join("")
      : '<p class="fila__dato">Este jugador todavía no tiene puntuaciones.</p>';

    detalle.innerHTML =
      "<h3>" + esc(j.usuario) + "</h3>" +
      '<dl class="datos"><dt>Correo</dt><dd>' + esc(j.correo) + "</dd>" +
      "<dt>Monedas</dt><dd>" + j.monedas + "</dd>" +
      "<dt>Cuenta creada</dt><dd>" + fecha(j.creado) + "</dd></dl>" +
      "<h4>Logros conseguidos</h4>" + logros +
      "<h4>Puntuaciones</h4>" + puntos +
      '<div class="acciones"><button type="button" class="btn btn--rojo" id="btn-reportar">Reportar jugador</button></div>' +
      '<form class="reporte" id="form-reporte" hidden>' +
        '<label class="rotulo" for="motivo">Motivo del reporte</label>' +
        '<input class="campo-form" id="motivo" maxlength="200" placeholder="Explica qué pasó" required>' +
        '<div class="reporte__botones"><button type="submit" class="btn">Enviar reporte</button>' +
        '<button type="button" class="btn btn--suave" id="cancelar-reporte">Cancelar</button></div></form>' +
      '<p class="aviso' + (mensaje ? " aviso--" + mensaje.tipo : "") + '" id="aviso" role="status">' + (mensaje ? esc(mensaje.texto) : "") + "</p>";
  }

  async function elegir(id) {
    seleccionado = id;
    dibujarLista();
    try {
      dibujarDetalle((await Api.get("/api/jugadores/" + id)).jugador);
    } catch (error) {
      detalle.innerHTML = '<p class="aviso aviso--error">' + esc(error.message) + "</p>";
    }
  }

  lista.addEventListener("click", e => {
    const b = e.target.closest("button[data-id]");
    if (b) elegir(b.dataset.id);
  });
  buscar.addEventListener("input", dibujarLista);

  detalle.addEventListener("click", async e => {
    const aviso = () => document.getElementById("aviso");

    if (e.target.id === "btn-reportar") {
      document.getElementById("form-reporte").hidden = false;
      document.getElementById("motivo").focus();
    }
    if (e.target.id === "cancelar-reporte") document.getElementById("form-reporte").hidden = true;

    const borrar = e.target.closest("[data-borrar]");
    if (borrar && confirm("¿Eliminar esta puntuación? No se puede deshacer.")) {
      try {
        const { jugador } = await Api.borrar("/api/jugadores/" + seleccionado + "/puntuaciones/" + borrar.dataset.borrar);
        dibujarDetalle(jugador, { tipo: "ok", texto: "Puntuación eliminada." });
      } catch (error) {
        aviso().className = "aviso aviso--error";
        aviso().textContent = error.message;
      }
    }
  });

  detalle.addEventListener("submit", async e => {
    e.preventDefault();
    const aviso = document.getElementById("aviso");
    const motivo = document.getElementById("motivo").value;
    try {
      await Api.post("/api/jugadores/" + seleccionado + "/reportar", { motivo });
      document.getElementById("form-reporte").hidden = true;
      document.getElementById("motivo").value = "";
      aviso.className = "aviso aviso--ok";
      aviso.textContent = "Reporte enviado al administrador.";
    } catch (error) {
      aviso.className = "aviso aviso--error";
      aviso.textContent = error.message;
    }
  });

  Sesion.listo.then(async () => {
    try {
      const [{ jugadores: lista }, { juegos }] = await Promise.all([Api.get("/api/jugadores"), Api.get("/api/juegos")]);
      jugadores = lista;
      juegos.forEach(j => { nombresJuego[j.id] = j.nombre; });
      dibujarLista();
    } catch (error) {
      detalle.innerHTML = '<p class="aviso aviso--error">' + esc(error.message) + "</p>";
    }
  });
})();
