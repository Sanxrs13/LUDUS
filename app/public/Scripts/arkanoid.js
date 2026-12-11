// ===== LUDUS · Arkanoid =====
(() => {
  const lienzo = document.getElementById("lienzo");
  const c = lienzo.getContext("2d");
  const W = lienzo.width, H = lienzo.height;
  const COLS = 10, FILAS = 6, BW = W / COLS, BH = 24, TOP = 60;
  const COLORES = ["#ff5a5a", "#ff9a3d", "#ffd24a", "#6fd06a", "#4de1ff", "#b36bff"];
  const PW = 90, PH = 14, PY = H - 40, R = 8;

  let ladrillos, pala, bola, vidas, puntos, nivel, teclas = {}, ultimo;

  function crearLadrillos() {
    ladrillos = [];
    for (let f = 0; f < FILAS; f++) for (let i = 0; i < COLS; i++)
      ladrillos.push({ x: i * BW, y: TOP + f * BH, vivo: true, color: COLORES[f], valor: (FILAS - f) * 10 });
  }

  function pegarBola() {                             
    bola = { x: pala.x, y: PY - R - 1, vx: 0, vy: 0, pegada: true };
  }

  function nueva() {
    pala = { x: W / 2 };
    vidas = 3; puntos = 0; nivel = 1;
    crearLadrillos();
    pegarBola();
    Juego.extra(1, nivel);
    Juego.extra(2, vidas);
  }

  function lanzar() {
    if (!bola.pegada || Juego.enPausa) return;
    const v = 300 + (nivel - 1) * 35;
    const ang = (Math.random() * 0.6 - 0.3);
    bola.vx = v * Math.sin(ang);
    bola.vy = -v * Math.cos(ang);
    bola.pegada = false;
  }

  document.addEventListener("keydown", e => {
    teclas[e.key] = true;
    if (e.key === " ") lanzar();
  });
  document.addEventListener("keyup", e => { teclas[e.key] = false; });
  lienzo.addEventListener("pointermove", e => {      
    if (Juego.enPausa) return;
    const r = lienzo.getBoundingClientRect();
    pala.x = (e.clientX - r.left) * W / r.width;
  });
  lienzo.addEventListener("pointerdown", lanzar);

  function actualizar(dt) {
    if (teclas.ArrowLeft || teclas.a || teclas.A) pala.x -= 520 * dt;
    if (teclas.ArrowRight || teclas.d || teclas.D) pala.x += 520 * dt;
    pala.x = Math.max(PW / 2, Math.min(W - PW / 2, pala.x));

    if (bola.pegada) { bola.x = pala.x; return; }
    bola.x += bola.vx * dt;
    bola.y += bola.vy * dt;

    if (bola.x < R) { bola.x = R; bola.vx = Math.abs(bola.vx); }
    if (bola.x > W - R) { bola.x = W - R; bola.vx = -Math.abs(bola.vx); }
    if (bola.y < R) { bola.y = R; bola.vy = Math.abs(bola.vy); }

    if (bola.vy > 0 && bola.y + R >= PY && bola.y + R <= PY + PH + 8 && Math.abs(bola.x - pala.x) <= PW / 2 + R) {
      const rel = (bola.x - pala.x) / (PW / 2);
      const v = Math.hypot(bola.vx, bola.vy);
      bola.vx = v * Math.sin(rel * 1.0);
      bola.vy = -v * Math.cos(rel * 1.0);
      bola.y = PY - R;
    }

    for (const l of ladrillos) {
      if (!l.vivo) continue;
      if (bola.x + R > l.x && bola.x - R < l.x + BW && bola.y + R > l.y && bola.y - R < l.y + BH) {
        l.vivo = false;
        puntos += l.valor * nivel;
        Juego.puntos(puntos);
        
        const dx = Math.min(bola.x + R - l.x, l.x + BW - (bola.x - R));
        const dy = Math.min(bola.y + R - l.y, l.y + BH - (bola.y - R));
        if (dx < dy) bola.vx = -bola.vx; else bola.vy = -bola.vy;
        break;
      }
    }

    if (ladrillos.every(l => !l.vivo)) {                
      nivel++;
      Juego.extra(1, nivel);
      crearLadrillos();
      pegarBola();
      return;
    }
    if (bola.y > H + R) {                               
      vidas--;
      Juego.extra(2, vidas);
      if (vidas <= 0) Juego.fin(puntos, "¡Game over!", "Te quedaste sin vidas.");
      else pegarBola();
    }
  }

  function dibujar() {
    c.fillStyle = "#0f0c20";
    c.fillRect(0, 0, W, H);
    ladrillos.forEach(l => {
      if (!l.vivo) return;
      c.fillStyle = l.color; c.fillRect(l.x + 1, l.y + 1, BW - 2, BH - 2);
      c.fillStyle = "rgba(255,255,255,.35)"; c.fillRect(l.x + 1, l.y + 1, BW - 2, 4);
      c.fillStyle = "rgba(0,0,0,.3)"; c.fillRect(l.x + 1, l.y + BH - 5, BW - 2, 4);
    });
    c.fillStyle = "#e6d8bf"; c.fillRect(pala.x - PW / 2, PY, PW, PH);
    c.fillStyle = "#ffb71a"; c.fillRect(pala.x - PW / 2, PY, PW, 4);
    c.fillStyle = "#ffd24a"; c.beginPath(); c.arc(bola.x, bola.y, R, 0, 7); c.fill();
    c.fillStyle = "#fff"; c.fillRect(bola.x - 3, bola.y - 4, 3, 3);
    if (bola.pegada && !Juego.enPausa) {
      c.fillStyle = "#cfc2ff"; c.font = '16px "Pixelify Sans", monospace'; c.textAlign = "center";
      c.fillText("Espacio o clic para lanzar", W / 2, H - 80);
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
  Juego.arrancar("arkanoid", { reiniciar: nueva, etiquetas: ["Nivel", "Vidas"], accion: "Lanzar", ayuda: "Rompe todos los ladrillos." });
})();
