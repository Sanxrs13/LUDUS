// ===== LUDUS · Pac-Man =====
// Laberinto de 19x21 casillas. Los personajes avanzan casilla a casilla y en cada casilla deciden hacia dónde seguir.
(() => {
  const lienzo = document.getElementById("lienzo");
  const c = lienzo.getContext("2d");
  const MAPA = [
    "###################",
    "#........#........#",
    "#o##.###.#.###.##o#",
    "#.................#",
    "#.##.#.#####.#.##.#",
    "#....#...#...#....#",
    "####.### # ###.####",
    "   #.#       #.#   ",
    "####.# ##-## #.####",
    "    .  #   #  .    ",
    "####.# ##### #.####",
    "   #.#       #.#   ",
    "####.# ##### #.####",
    "#........#........#",
    "#.##.###.#.###.##.#",
    "#o.#.....P.....#.o#",
    "##.#.#.#####.#.#.##",
    "#....#...#...#....#",
    "#.######.#.######.#",
    "#.................#",
    "###################"
  ];                                        // # pared · . bolita · o bolita grande · - puerta de la casa · P inicio
  const W = 19, H = 21, T = 24;
  const ARR = [0, -1], IZQ = [-1, 0], ABJ = [0, 1], DER = [1, 0];
  const ORDEN = [ARR, IZQ, ABJ, DER];
  const TECLAS = { ArrowUp: ARR, w: ARR, W: ARR, ArrowLeft: IZQ, a: IZQ, A: IZQ, ArrowDown: ABJ, s: ABJ, S: ABJ, ArrowRight: DER, d: DER, D: DER };

  const pared = (x, y) => y < 0 || y >= H || MAPA[y][(x + W) % W] === "#";    // x da la vuelta: es el túnel
  const puerta = (x, y) => y >= 0 && y < H && MAPA[y][(x + W) % W] === "-";
  const libreFan = (x, y, g) => !pared(x, y) && (!puerta(x, y) || g.estado === "saliendo");

  let pac, fantasmas, comida, restantes, puntos, vidas, nivel;
  let tAsustado, combo, tModo, perseguir, fase, tFase, reloj = 0, ultimo;

  const velPac = () => 7 + Math.min(1.5, (nivel - 1) * 0.15);
  const velFan = () => 5.8 + Math.min(1.6, (nivel - 1) * 0.2);

  function llenarComida() {
    restantes = 0;
    comida = MAPA.map(fila => [...fila].map(ch => {
      if (ch === ".") { restantes++; return 1; }
      if (ch === "o") { restantes++; return 2; }
      return 0;
    }));
  }

  function fantasma(nombre, color, tx, ty, estado, espera, esquina) {
    return { nombre, color, tx, ty, dx: 0, dy: 0, prog: 0, estado, espera, esquina, asustado: false, vel: 5.8 };
  }

  function reiniciarPosiciones() {
    pac = { tx: 9, ty: 15, dx: 0, dy: 0, prog: 0, deseada: IZQ, cara: Math.PI };
    const f = Math.pow(0.85, nivel - 1);                  // en niveles altos salen antes
    fantasmas = [
      fantasma("rojo", "#ff4d4d", 9, 7, "normal", 0, [16, -2]),
      fantasma("rosa", "#ff9ad5", 9, 9, "casa", 2 * f, [2, -2]),
      fantasma("cian", "#4de1ff", 8, 9, "casa", 5 * f, [18, 22]),
      fantasma("naranja", "#ffa63d", 10, 9, "casa", 8 * f, [0, 22])
    ];
    fantasmas[0].dx = -1;
    tAsustado = 0; combo = 0; tModo = 0; perseguir = false;
    fase = "listo"; tFase = 1.6;
  }

  function nueva() {
    puntos = 0; vidas = 3; nivel = 1;
    llenarComida();
    reiniciarPosiciones();
    Juego.extra(1, nivel);
    Juego.extra(2, vidas);
  }

  // ----- movimiento -----
  function avanzar(e, dt, alLlegar) {
    let resto = e.vel * dt;
    while (resto > 0) {
      if (!e.dx && !e.dy) { alLlegar(e); if (!e.dx && !e.dy) return; }
      const falta = 1 - e.prog;
      if (resto < falta) { e.prog += resto; return; }
      resto -= falta;
      e.tx = (e.tx + e.dx + W) % W;
      e.ty += e.dy;
      e.prog = 0;
      alLlegar(e);
      if (!e.dx && !e.dy) return;
    }
  }

  function voltear(e) {                                  // dar la vuelta a mitad de camino
    e.tx = (e.tx + e.dx + W) % W; e.ty += e.dy;
    e.dx = -e.dx; e.dy = -e.dy; e.prog = 1 - e.prog;
  }

  function llegaPac(p) {
    const d = p.deseada;
    if (d && !pared(p.tx + d[0], p.ty + d[1]) && !puerta(p.tx + d[0], p.ty + d[1])) { p.dx = d[0]; p.dy = d[1]; }
    else if (pared(p.tx + p.dx, p.ty + p.dy) || puerta(p.tx + p.dx, p.ty + p.dy)) { p.dx = 0; p.dy = 0; }
    if (p.dx || p.dy) p.cara = Math.atan2(p.dy, p.dx);
    comer(p.tx, p.ty);
  }

  function objetivo(g) {
    if (g.estado === "saliendo") return [9, 7];
    if (!perseguir) return g.esquina;
    const mas = (k) => [pac.tx + pac.dx * k, pac.ty + pac.dy * k];
    if (g.nombre === "rojo") return [pac.tx, pac.ty];
    if (g.nombre === "rosa") return mas(4);
    if (g.nombre === "cian") { const r = fantasmas[0], p = mas(2); return [p[0] * 2 - r.tx, p[1] * 2 - r.ty]; }
    return Math.hypot(g.tx - pac.tx, g.ty - pac.ty) > 8 ? [pac.tx, pac.ty] : g.esquina;
  }

  function llegaFan(g) {
    if (g.estado === "saliendo" && g.tx === 9 && g.ty === 7) g.estado = "normal";
    const moviendo = g.dx || g.dy;
    let opciones = ORDEN.filter(d => libreFan(g.tx + d[0], g.ty + d[1], g) && !(moviendo && d[0] === -g.dx && d[1] === -g.dy));
    if (!opciones.length) {
      const v = [-g.dx, -g.dy];
      if (moviendo && libreFan(g.tx + v[0], g.ty + v[1], g)) opciones = [v]; else { g.dx = g.dy = 0; return; }
    }
    let elegida;
    if (g.asustado && g.estado !== "saliendo") elegida = opciones[Math.floor(Math.random() * opciones.length)];
    else {
      const o = objetivo(g);
      elegida = opciones.reduce((m, d) => {
        const dist = (g.tx + d[0] - o[0]) ** 2 + (g.ty + d[1] - o[1]) ** 2;
        return dist < m.dist ? { d, dist } : m;
      }, { dist: Infinity }).d;
    }
    g.dx = elegida[0]; g.dy = elegida[1];
  }

  function comer(x, y) {
    const v = comida[y][x];
    if (!v) return;
    comida[y][x] = 0;
    restantes--;
    puntos += v === 2 ? 50 : 10;
    Juego.puntos(puntos);
    if (v === 2) {
      tAsustado = Math.max(2, 7 - (nivel - 1) * 0.7);
      combo = 0;
      fantasmas.forEach(g => {
        if (g.estado !== "normal") return;
        if (!g.asustado && (g.dx || g.dy)) voltear(g);
        g.asustado = true;
      });
    }
    if (restantes === 0) {                               // nivel completado
      nivel++; puntos += 200;
      Juego.puntos(puntos); Juego.extra(1, nivel);
      llenarComida();
      reiniciarPosiciones();
    }
  }

  document.addEventListener("keydown", e => {
    const d = TECLAS[e.key];
    if (!d || Juego.enPausa || !pac) return;
    pac.deseada = d;
    if ((pac.dx || pac.dy) && d[0] === -pac.dx && d[1] === -pac.dy) voltear(pac);   // dar la vuelta al instante
  });

  const posicion = e => ({ x: e.tx + e.dx * e.prog, y: e.ty + e.dy * e.prog });

  function colisiones() {
    const p = posicion(pac);
    for (const g of fantasmas) {
      if (g.estado === "casa") continue;
      const q = posicion(g);
      if (Math.hypot(p.x - q.x, p.y - q.y) >= 0.6) continue;
      if (g.asustado) {                                  // se come al fantasma
        combo++;
        puntos += 100 * 2 ** combo;
        Juego.puntos(puntos);
        Object.assign(g, { asustado: false, estado: "casa", tx: 9, ty: 9, dx: 0, dy: 0, prog: 0, espera: 2 });
      } else {
        fase = "muriendo"; tFase = 1.3;
        return;
      }
    }
  }

  function actualizar(dt) {
    reloj += dt;
    if (fase === "listo") { tFase -= dt; if (tFase <= 0) fase = "jugando"; return; }
    if (fase === "muriendo") {
      tFase -= dt;
      if (tFase <= 0) {
        vidas--;
        Juego.extra(2, vidas);
        if (vidas <= 0) Juego.fin(puntos, "¡Game over!", "Los fantasmas te atraparon.");
        else reiniciarPosiciones();
      }
      return;
    }

    tModo += dt;                                         // alterna entre dispersarse y perseguir
    if (!perseguir && tModo > 6) { perseguir = true; tModo = 0; }
    else if (perseguir && tModo > 18) { perseguir = false; tModo = 0; }
    if (tAsustado > 0) {
      tAsustado -= dt;
      if (tAsustado <= 0) fantasmas.forEach(g => { g.asustado = false; });
    }

    pac.vel = velPac();
    avanzar(pac, dt, llegaPac);
    for (const g of fantasmas) {
      if (g.estado === "casa") { g.espera -= dt; if (g.espera > 0) continue; g.estado = "saliendo"; }
      g.vel = g.asustado ? 3.6 : g.estado === "saliendo" ? 4.5 : velFan();
      avanzar(g, dt, llegaFan);
    }
    if (fase === "jugando") colisiones();
  }

  // ----- dibujo -----
  function dibujarMapa() {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const ch = MAPA[y][x], px = x * T, py = y * T;
      if (ch === "#") {
        c.fillStyle = "#16104a"; c.fillRect(px, py, T, T);
        c.fillStyle = "#6a4be0";
        if (!pared(x, y - 1)) c.fillRect(px, py, T, 2);
        if (!pared(x, y + 1)) c.fillRect(px, py + T - 2, T, 2);
        if (!pared(x - 1, y)) c.fillRect(px, py, 2, T);
        if (!pared(x + 1, y)) c.fillRect(px + T - 2, py, 2, T);
      } else if (ch === "-") { c.fillStyle = "#ff9ad5"; c.fillRect(px, py + T / 2 - 2, T, 4); }
      const v = comida[y][x];
      if (v === 1) { c.fillStyle = "#f6ecd6"; c.fillRect(px + T / 2 - 2, py + T / 2 - 2, 4, 4); }
      else if (v === 2 && Math.floor(reloj * 4) % 2 === 0) { c.fillStyle = "#ffd24a"; c.beginPath(); c.arc(px + T / 2, py + T / 2, 7, 0, 7); c.fill(); }
    }
  }

  function dibujarPac() {
    const p = posicion(pac), cx = (p.x + 0.5) * T, cy = (p.y + 0.5) * T;
    let boca = (pac.dx || pac.dy) ? 0.05 * Math.PI + 0.25 * Math.PI * Math.abs(Math.sin(reloj * 14)) : 0.15 * Math.PI;
    if (fase === "muriendo") boca = Math.min(Math.PI, (1 - tFase / 1.3) * Math.PI);
    c.fillStyle = "#ffd24a";
    c.beginPath();
    c.moveTo(cx, cy);
    c.arc(cx, cy, T / 2 - 2, pac.cara + boca, pac.cara + 2 * Math.PI - boca);
    c.fill();
  }

  function dibujarFantasma(g) {
    const p = posicion(g), x = p.x * T + 2, y = p.y * T + 2, s = T - 4;
    const parpadea = tAsustado > 0 && tAsustado < 2 && Math.floor(reloj * 6) % 2;
    c.fillStyle = g.asustado ? (parpadea ? "#f6ecd6" : "#2b4cff") : g.color;
    c.beginPath(); c.arc(x + s / 2, y + s / 2, s / 2, Math.PI, 0); c.fill();
    c.fillRect(x, y + s / 2, s, s / 2 - 3);
    const pata = Math.floor(reloj * 8) % 2;                                  // patitas que se mueven
    for (let i = 0; i < 3; i++) c.fillRect(x + i * (s / 3) + (i + pata) % 2, y + s - 5, s / 3 - 1, 5);
    if (g.asustado) {
      c.fillStyle = parpadea ? "#ff5a5a" : "#f6ecd6";
      c.fillRect(x + 5, y + 8, 3, 3); c.fillRect(x + s - 8, y + 8, 3, 3);
      c.fillRect(x + 4, y + 15, s - 8, 2);
    } else {
      c.fillStyle = "#fff"; c.fillRect(x + 4, y + 6, 6, 8); c.fillRect(x + s - 10, y + 6, 6, 8);
      c.fillStyle = "#16104a"; c.fillRect(x + 6 + g.dx * 2, y + 9 + g.dy * 2, 3, 4); c.fillRect(x + s - 8 + g.dx * 2, y + 9 + g.dy * 2, 3, 4);
    }
  }

  function dibujar() {
    c.fillStyle = "#0f0c20";
    c.fillRect(0, 0, lienzo.width, lienzo.height);
    dibujarMapa();
    if (fase !== "muriendo" || tFase > 0.8) fantasmas.forEach(g => dibujarFantasma(g));
    dibujarPac();
    if (fase === "listo") {
      c.fillStyle = "#ffd24a"; c.font = '22px "Pixelify Sans", monospace'; c.textAlign = "center";
      c.fillText("¡LISTO!", 9.5 * T, 11.7 * T);
    }
  }

  function bucle(t) {
    requestAnimationFrame(bucle);
    const dt = ultimo === undefined ? 0 : Math.min(0.03, (t - ultimo) / 1000);
    ultimo = t;
    if (!Juego.enPausa) actualizar(dt);
    dibujar();
  }

  nueva();
  requestAnimationFrame(bucle);
  Juego.arrancar("pacman", { reiniciar: nueva, etiquetas: ["Nivel", "Vidas"], ayuda: "Come todas las bolitas y huye de los fantasmas." });
})();
