// ===== LUDUS · Logros =====
// Los logros ocultos solo muestran su nombre al cumplirlos (el administrador los ve siempre).
// El administrador también puede agregar logros nuevos.
(() => {
  const filtros = document.getElementById("filtros");
  const resumen = document.getElementById("resumen");
  const lista = document.getElementById("lista");
  const esc = Api.esc;

  let juegos = [{ id: "todos", nombre: "Todos" }];
  let logros = [];
  let activo = "todos";
  let esAdmin = false;

  const nombreJuego = id => id === "general" ? "General" : (juegos.find(j => j.id === id) || { nombre: id }).nombre;

  const CANDADO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5zm-3 8V7a3 3 0 0 1 6 0v3z"/></svg>';
  const ESTRELLA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.3 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z"/></svg>';

  function dibujarFiltros() {
    filtros.innerHTML = "";
    juegos.concat([{ id: "general", nombre: "General" }]).forEach(j => {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.className = "filtro";
      b.textContent = j.nombre;
      b.setAttribute("aria-pressed", j.id === activo);
      b.addEventListener("click", () => { activo = j.id; dibujarFiltros(); dibujarLogros(); });
      li.appendChild(b);
      filtros.appendChild(li);
    });
  }

  function dibujarLogros() {
    const visibles = logros.filter(l => activo === "todos" || l.juego === activo);
    const hechos = visibles.filter(l => l.conseguido).length;
    resumen.textContent = hechos + " de " + visibles.length + " logros conseguidos";

    lista.innerHTML = visibles.map(l => {
      const escondido = l.nombre === undefined;          // oculto y todavía sin cumplir
      const abierto = !escondido;
      let etiquetas = '<span class="etiqueta">' + esc(nombreJuego(l.juego)) + "</span>";
      if (l.conseguido) etiquetas += '<span class="etiqueta etiqueta--hecho">Conseguido</span>';
      else if (l.oculto && abierto) etiquetas += '<span class="etiqueta etiqueta--oculto">Oculto</span>';

      return '<li class="logro' + (abierto ? " logro--abierto" : "") + (l.conseguido ? " logro--conseguido" : "") + '">' +
        '<span class="logro__icono">' + (escondido ? CANDADO : ESTRELLA) + "</span>" +
        '<div class="logro__texto"><h3>' + (escondido ? "Logro oculto" : esc(l.nombre)) + "</h3>" +
        "<p>" + etiquetas + (escondido ? "Se revelará al cumplirlo" : "") + "</p>" +
        (escondido ? "" : '<p class="logro__descripcion">' + esc(l.descripcion || "") + "</p>") + "</div>" +
        '<div class="recompensa" title="Monedas que te da"><img src="../imagenes/moneda.png" alt="Monedas"> +' + l.monedas + "</div></li>";
    }).join("");
  }

  async function cargar() {
    logros = (await Api.get("/api/logros")).logros;
    dibujarLogros();
  }

  // ----- administrador: agregar logro -----
  function activarFormulario() {
    const panel = document.getElementById("panel-nuevo");
    const form = document.getElementById("form-logro");
    const aviso = document.getElementById("aviso-logro");
    panel.hidden = false;

    form.juego.innerHTML = '<option value="general">General (sin juego)</option>' +
      juegos.filter(j => j.id !== "todos").map(j => '<option value="' + esc(j.id) + '">' + esc(j.nombre) + "</option>").join("");

    form.addEventListener("submit", async e => {
      e.preventDefault();
      aviso.className = "aviso";
      aviso.textContent = "";
      const boton = form.querySelector("button[type=submit]");
      boton.disabled = true;
      try {
        await Api.post("/api/logros", {
          nombre: form.nombre.value,
          descripcion: form.descripcion.value,
          monedas: Number(form.monedas.value),
          juego: form.juego.value,
          oculto: form.visibilidad.value === "oculto"
        });
        form.reset();
        aviso.className = "aviso aviso--ok";
        aviso.textContent = "Logro agregado.";
        await cargar();
      } catch (error) {
        aviso.className = "aviso aviso--error";
        aviso.textContent = error.message;
      }
      boton.disabled = false;
    });
  }

  Sesion.listo.then(async usuario => {
    esAdmin = usuario.rol === "administrador";
    try {
      juegos = juegos.concat((await Api.get("/api/juegos")).juegos);
      dibujarFiltros();
      if (esAdmin) activarFormulario();
      await cargar();
    } catch (error) {
      resumen.textContent = error.message;
    }
  });
})();
