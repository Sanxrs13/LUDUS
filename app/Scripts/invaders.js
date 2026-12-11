// ===== LUDUS · Space Invaders =====
(() => {
  const lienzo = document.getElementById("lienzo");
  const c = lienzo.getContext("2d");
  const W = lienzo.width, H = lienzo.height;
  const COLS = 8, FILAS = 5, PX = 3;                       // cada "píxel" de los dibujos mide 3 px

  // dibujos de 11x8 (dos cuadros para animarlos) y de la nave
  const ALIEN = [[
    "..#.....#..", "...#...#...", "..#######..", ".##.###.##.", "###########", "#.#######.#", "#.#.....#.#", "...##.##..."
  ], [
    "..#.....#..", "#..#...#..#", "#.#######.#", "###.###.###", "###########", ".#########.", "..#.....#..", ".#.......#."
  ]];
  const NAVE = ["....#....", "...###...", "...###...", ".#######.", "#########", "#########"];
  const COLORES = ["#ff5a5a", "#ff9a3d", "#ffd24a", "#6fd06a", "#4de1ff"];

  let aliens, dir, nave, bala, balasEnemigas, vidas, puntos, nivel, teclas = {}, ultimo;
  let paso, tPaso, tDisparo, tCooldown, invulnerable;

  function sprite(m, x, y, color) {
    c.fillStyle = color;
    m.forEach((fila, j) => [...fila].forEach((ch, i) => { if (ch === "#") c.fillRect(x + i * PX, y + j * PX, PX, PX); }));
  }

  function crearOleada() {
    aliens = [];
    for (let f = 0; f < FILAS; f++) for (let i = 0; i < COLS; i++)
      aliens.push({ x: 50 + i * 48, y: 70 + f * 38, fila: f, vivo: true });
    dir = 1; paso = 0; tPaso = 0; balasEnemigas = [];
  }

  function nueva() {
    nave = { x: W / 2 };
    bala = null; vidas = 3; puntos = 0; nivel = 1; tDisparo = 0; tCooldown = 0; invulnerable = 0;
    crearOleada();
    Juego.extra(1, nivel);
    Juego.extra(2, vidas);
  }

  document.addEventListener("keydown", e => { teclas[e.key] = true; });
  document.addEventListener("keyup", e => { teclas[e.key] = false; });

  const vivos = () => aliens.filter(a => a.vivo);
  const intervaloPaso = () => Math.max(0.06, (0.55 - (nivel - 1) * 0.05) * vivos().length / (COLS * FILAS) + 0.04);

  function actualizar(dt) {
    if (teclas.ArrowLeft || teclas.a || teclas.A) nave.x -= 260 * dt;
    if (teclas.ArrowRight || teclas.d || teclas.D) nave.x += 260 * dt;
    nave.x = Math.max(20, Math.min(W - 20, nave.x));
    if (invulnerable > 0) invulnerable -= dt;

    if (teclas[" "] && !bala) bala = { x: nave.x, y: H - 60 };      // un solo disparo a la vez
    if (bala) { bala.y -= 520 * dt; if (bala.y < 0) bala = null; }

    // los invasores se mueven en bloque; al tocar el borde bajan
    tPaso += dt;
    if (tPaso >= intervaloPaso()) {
      tPaso = 0; paso = 1 - paso;
      const v = vivos();
      const tocaBorde = v.some(a => (dir > 0 && a.x + 11 * PX + 10 > W - 6) || (dir < 0 && a.x - 10 < 6));
      if (tocaBorde) { dir = -dir; v.forEach(a => { a.y += 18; }); }
      else v.forEach(a => { a.x += dir * 10; });
    }

    // disparos enemigos: de la columna más baja de una columna al azar
    tDisparo += dt;
    if (tDisparo > Math.max(0.35, 1.1 - nivel * 0.1)) {
      tDisparo = 0;
      const v = vivos();
      if (v.length) {
        const a = v[Math.floor(Math.random() * v.length)];
        const debajo = v.filter(b => Math.abs(b.x - a.x) < 5).sort((p, q) => q.y - p.y)[0];
        balasEnemigas.push({ x: debajo.x + 16, y: debajo.y + 24 });
      }
    }
    balasEnemigas.forEach(b => { b.y += (210 + nivel * 15) * dt; });
    balasEnemigas = balasEnemigas.filter(b => b.y < H);

    if (bala) for (const a of aliens) {
      if (a.vivo && bala.x > a.x && bala.x < a.x + 11 * PX && bala.y > a.y && bala.y < a.y + 8 * PX) {
        a.vivo = false; bala = null;
        puntos += (FILAS - a.fila) * 10;
        Juego.puntos(puntos);
        break;
      }
    }

    if (invulnerable <= 0) {
      const golpe = balasEnemigas.findIndex(b => b.y > H - 56 && b.y < H - 20 && Math.abs(b.x - nave.x) < 16);
      if (golpe >= 0) {
        balasEnemigas.splice(golpe, 1);
        vidas--; invulnerable = 1.5;
        Juego.extra(2, vidas);
        if (vidas <= 0) { Juego.fin(puntos, "¡Game over!", "Te destruyeron."); return; }
      }
    }

    if (vivos().some(a => a.y + 8 * PX >= H - 60)) { Juego.fin(puntos, "¡Invasión!", "Los invasores llegaron a la Tierra."); return; }
    if (!vivos().length) {                                           // nueva oleada, más rápida
      nivel++; puntos += 100; Juego.puntos(puntos); Juego.extra(1, nivel);
      crearOleada();
    }
  }

  function dibujar() {
    c.fillStyle = "#0f0c20";
    c.fillRect(0, 0, W, H);
    c.fillStyle = "#e6d8bf";
    for (let i = 0; i < 40; i++) c.fillRect((i * 97) % W, (i * 53) % (H - 80), 2, 2);   // estrellas fijas
    aliens.forEach(a => a.vivo && sprite(ALIEN[paso], a.x, a.y, COLORES[a.fila]));
    if (invulnerable <= 0 || Math.floor(invulnerable * 10) % 2) sprite(NAVE, nave.x - 13, H - 56, "#ffd24a");
    c.fillStyle = "#e6d8bf";
    if (bala) c.fillRect(bala.x - 1.5, bala.y, 3, 12);
    c.fillStyle = "#ff5a5a";
    balasEnemigas.forEach(b => c.fillRect(b.x - 1.5, b.y, 3, 12));
    c.fillStyle = "#6fd06a"; c.fillRect(0, H - 30, W, 3);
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
  Juego.arrancar("invaders", { reiniciar: nueva, etiquetas: ["Oleada", "Vidas"], accion: "Disparar", ayuda: "Detén la invasión." });
})();
