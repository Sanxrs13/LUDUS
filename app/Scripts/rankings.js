// ===== LUDUS · Rankings =====
(() => {
  const filtros = document.getElementById("filtros");
  const resumen = document.getElementById("resumen");
  const tabla = document.getElementById("tabla");
  const cuerpo = document.getElementById("cuerpo");
  const vacio = document.getElementById("vacio");
  const esc = Api.esc;

  let juegos = [{ id: "todos", nombre: "Todos" }];
  let activo = "todos";
  const nombreJuego = id => (juegos.find(j => j.id === id) || { nombre: id }).nombre;

  function dibujarFiltros() {
    filtros.innerHTML = "";
    juegos.forEach(j => {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.className = "filtro";
      b.textContent = j.nombre;
      b.setAttribute("aria-pressed", j.id === activo);
      b.addEventListener("click", () => { activo = j.id; dibujarFiltros(); cargar(); });
      li.appendChild(b);
      filtros.appendChild(li);
    });
  }

  async function cargar() {
    resumen.textContent = activo === "todos"
      ? "Mejores puntuaciones de todos los juegos"
      : "Mejores puntuaciones de " + nombreJuego(activo);
    let ranking;
    try {
      ranking = (await Api.get("/api/rankings?juego=" + encodeURIComponent(activo))).ranking;
    } catch (error) {
      tabla.hidden = true;
      vacio.hidden = false;
      vacio.textContent = error.message;
      return;
    }

    vacio.textContent = "Todavía no hay puntuaciones en este juego. ¡Sé el primero en el ranking!";
    tabla.hidden = ranking.length === 0;
    vacio.hidden = ranking.length !== 0;
    cuerpo.innerHTML = ranking.map((p, i) => {
      const pos = i + 1;
      const clase = pos <= 3 ? "puesto--" + pos : "puesto--n";
      const yo = p.jugador === Sesion.usuario.usuario ? ' class="tu"' : "";
      return "<tr" + yo + '><td><span class="puesto ' + clase + '">' + pos + "</span></td>" +
        "<td>" + esc(p.jugador) + '</td><td class="juego-col">' + esc(nombreJuego(p.juego)) + "</td>" +
        "<td>" + p.puntos.toLocaleString("es") + "</td></tr>";
    }).join("");
  }

  Sesion.listo.then(async () => {
    try {
      juegos = juegos.concat((await Api.get("/api/juegos")).juegos);
    } catch { /* se muestra solo "Todos" */ }
    dibujarFiltros();
    cargar();
  });
})();
