// ===== LUDUS · Buscaminas =====
// Se gana despejando todas las casillas sin mina. Mientras más rápido, más puntos.
(() => {
  const lienzo = document.getElementById("lienzo");
  const c = lienzo.getContext("2d");
  const NIVELES = {
    facil:   { n: 9,  minas: 10, tam: 32, base: 500,  nombre: "Fácil (9x9)" },
    medio:   { n: 12, minas: 24, tam: 32, base: 1000, nombre: "Medio (12x12)" },
    dificil: { n: 16, minas: 40, tam: 28, base: 2000, nombre: "Difícil (16x16)" }
  };
  const COLORES_NUM = ["", "#4d7bff", "#6fd06a", "#ff5a5a", "#b36bff", "#ff9a3d", "#4de1ff", "#ffffff", "#aaaaaa"];

  let cfg, celdas, primera, terminado, tiempo, banderas, modoBandera = false;

  // selector de dificultad + botón de bandera (para celular)
  document.getElementById("extra").innerHTML =
    '<h3>Dificultad</h3><select class="campo-form" id="nivel">' +
    Object.entries(NIVELES).map(([k, v]) => '<option value="' + k + '">' + v.nombre + "</option>").join("") +
    '</select><div class="juego-botones"><button type="button" class="btn btn--suave" id="btn-bandera">🚩 Modo bandera: no</button></div>';
  const selector = document.getElementById("nivel");
  const botonBandera = document.getElementById("btn-bandera");

  function nueva() {
    cfg = NIVELES[selector.value];
    lienzo.width = lienzo.height = cfg.n * cfg.tam;
    celdas = Array.from({ length: cfg.n }, () => Array.from({ length: cfg.n }, () => ({ mina: false, abierta: false, bandera: false, cerca: 0 })));
    primera = true; terminado = false; tiempo = 0; banderas = 0;
    Juego.extra(1, cfg.minas);
    Juego.extra(2, "0 s");
  }

  const vecinos = (x, y) => {
    const lista = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if ((dx || dy) && nx >= 0 && ny >= 0 && nx < cfg.n && ny < cfg.n) lista.push([nx, ny]);
    }
    return lista;
  };

  function ponerMinas(sx, sy) {                      // se colocan después del primer clic para que nunca sea una mina
    let puestas = 0;
    while (puestas < cfg.minas) {
      const x = Math.floor(Math.random() * cfg.n), y = Math.floor(Math.random() * cfg.n);
      if (celdas[y][x].mina || (Math.abs(x - sx) <= 1 && Math.abs(y - sy) <= 1)) continue;
      celdas[y][x].mina = true;
      puestas++;
    }
    for (let y = 0; y < cfg.n; y++) for (let x = 0; x < cfg.n; x++)
      celdas[y][x].cerca = vecinos(x, y).filter(([a, b]) => celdas[b][a].mina).length;
  }

  function abrir(x, y) {
    const pila = [[x, y]];
    while (pila.length) {
      const [px, py] = pila.pop(), cel = celdas[py][px];
      if (cel.abierta || cel.bandera) continue;
      cel.abierta = true;
      if (cel.cerca === 0 && !cel.mina) vecinos(px, py).forEach(v => pila.push(v));
    }
  }

  function terminar(gano) {
    terminado = true;
    if (!gano) celdas.forEach(f => f.forEach(cel => { if (cel.mina) cel.abierta = true; }));
    const puntos = gano ? Math.max(50, cfg.base - Math.floor(tiempo) * 3) : 0;
    setTimeout(() => gano
      ? Juego.fin(puntos, "¡Ganaste!", "Despejaste todo el campo en " + Math.floor(tiempo) + " s.")
      : Juego.fin(0, "¡Boom!", "Pisaste una mina."), 900);
  }

  function pulsar(x, y, bandera) {
    const cel = celdas[y][x];
    if (bandera) {
      if (cel.abierta) return;
      cel.bandera = !cel.bandera;
      banderas += cel.bandera ? 1 : -1;
      Juego.extra(1, cfg.minas - banderas);
      return;
    }
    if (cel.abierta || cel.bandera) return;
    if (primera) { ponerMinas(x, y); primera = false; }
    if (cel.mina) { cel.abierta = true; terminar(false); return; }
    abrir(x, y);
    if (celdas.every(f => f.every(k => k.mina || k.abierta))) terminar(true);
  }

  function casilla(e) {                              // convierte el clic en casilla (aunque el lienzo esté reducido)
    const r = lienzo.getBoundingClientRect();
    return [Math.floor((e.clientX - r.left) * lienzo.width / r.width / cfg.tam),
            Math.floor((e.clientY - r.top) * lienzo.height / r.height / cfg.tam)];
  }

  lienzo.addEventListener("contextmenu", e => e.preventDefault());
  lienzo.addEventListener("pointerdown", e => {
    if (Juego.enPausa || terminado) return;
    const [x, y] = casilla(e);
    if (x < 0 || y < 0 || x >= cfg.n || y >= cfg.n) return;
    pulsar(x, y, e.button === 2 || modoBandera);
  });

  botonBandera.addEventListener("click", () => {
    modoBandera = !modoBandera;
    botonBandera.textContent = "🚩 Modo bandera: " + (modoBandera ? "sí" : "no");
    botonBandera.blur();
  });
  selector.addEventListener("change", () => { selector.blur(); document.getElementById("btn-reiniciar").click(); nueva(); });

  setInterval(() => {                                // el tiempo solo corre mientras se juega
    if (Juego.enPausa || terminado || primera) return;
    tiempo += 0.25;
    Juego.extra(2, Math.floor(tiempo) + " s");
  }, 250);

  function dibujar() {
    const t = cfg.tam;
    c.fillStyle = "#0f0c20";
    c.fillRect(0, 0, lienzo.width, lienzo.height);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = "bold " + (t - 10) + 'px "Pixelify Sans", monospace';
    for (let y = 0; y < cfg.n; y++) for (let x = 0; x < cfg.n; x++) {
      const cel = celdas[y][x], px = x * t, py = y * t;
      if (!cel.abierta) {
        c.fillStyle = "#5a35a8"; c.fillRect(px + 1, py + 1, t - 2, t - 2);
        c.fillStyle = "rgba(255,255,255,.3)"; c.fillRect(px + 1, py + 1, t - 2, 3); c.fillRect(px + 1, py + 1, 3, t - 2);
        c.fillStyle = "rgba(0,0,0,.35)"; c.fillRect(px + 1, py + t - 4, t - 2, 3); c.fillRect(px + t - 4, py + 1, 3, t - 2);
        if (cel.bandera) {
          c.fillStyle = "#ffd24a"; c.fillRect(px + t / 2 - 1, py + 6, 3, t - 12);
          c.fillStyle = "#ff5a5a"; c.fillRect(px + t / 2 + 2, py + 6, 8, 7);
        }
      } else {
        c.fillStyle = "#1a1240"; c.fillRect(px + 1, py + 1, t - 2, t - 2);
        if (cel.mina) {
          c.fillStyle = "#ff5a5a"; c.beginPath(); c.arc(px + t / 2, py + t / 2, t / 3, 0, 7); c.fill();
          c.fillStyle = "#0f0c20"; c.fillRect(px + t / 2 - 2, py + t / 2 - 2, 4, 4);
        } else if (cel.cerca) {
          c.fillStyle = COLORES_NUM[cel.cerca]; c.fillText(cel.cerca, px + t / 2, py + t / 2 + 1);
        }
      }
    }
  }

  nueva();                                           // primero el tablero, luego el dibujo
  (function bucle() { requestAnimationFrame(bucle); dibujar(); })();
  Juego.arrancar("buscaminas", { reiniciar: nueva, etiquetas: ["Minas", "Tiempo"], pad: false, ayuda: "Despeja el campo sin pisar minas." });
})();
