// ===== LUDUS · Tetris =====
(() => {
  const lienzo = document.getElementById("lienzo");
  const c = lienzo.getContext("2d");
  const COL = 10, FIL = 20, T = 28;            // tablero de 10x20 (280x560); a la derecha va "Siguiente"

  const FORMAS = {
    I: [[1, 1, 1, 1]], O: [[1, 1], [1, 1]], T: [[0, 1, 0], [1, 1, 1]], S: [[0, 1, 1], [1, 1, 0]],
    Z: [[1, 1, 0], [0, 1, 1]], J: [[1, 0, 0], [1, 1, 1]], L: [[0, 0, 1], [1, 1, 1]]
  };
  const COLORES = { I: "#4de1ff", O: "#ffd24a", T: "#b36bff", S: "#6fd06a", Z: "#ff5a5a", J: "#4d7bff", L: "#ff9a3d" };

  let tablero, pieza, siguiente, bolsa, puntos, lineas, acum, ultimo;
  const nivel = () => 1 + Math.floor(lineas / 10);
  const velocidad = () => Math.max(90, 800 - (nivel() - 1) * 70);          // ms por casilla

  function sacarDeLaBolsa() {                                              // las 7 piezas salen mezcladas
    if (!bolsa.length) {
      bolsa = Object.keys(FORMAS);
      for (let i = bolsa.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bolsa[i], bolsa[j]] = [bolsa[j], bolsa[i]];
      }
    }
    const tipo = bolsa.pop();
    return { tipo, forma: FORMAS[tipo].map(f => [...f]), x: 0, y: 0 };
  }

  const girar = f => f[0].map((_, i) => f.map(fila => fila[i]).reverse());

  function choca(forma, x, y) {
    return forma.some((fila, j) => fila.some((v, i) => {
      if (!v) return false;
      const px = x + i, py = y + j;
      return px < 0 || px >= COL || py >= FIL || (py >= 0 && tablero[py][px]);
    }));
  }

  function aparecer() {
    pieza = siguiente;
    siguiente = sacarDeLaBolsa();
    pieza.x = Math.floor((COL - pieza.forma[0].length) / 2);
    pieza.y = 0;
    if (choca(pieza.forma, pieza.x, pieza.y)) Juego.fin(puntos, "¡Game over!", "El tablero se llenó.");
  }

  function nueva() {
    tablero = Array.from({ length: FIL }, () => Array(COL).fill(null));
    bolsa = [];
    puntos = 0; lineas = 0; acum = 0;
    siguiente = sacarDeLaBolsa();
    aparecer();
    Juego.extra(1, 1);
    Juego.extra(2, 0);
  }

  function fijar() {
    pieza.forma.forEach((fila, j) => fila.forEach((v, i) => {
      if (v && pieza.y + j >= 0) tablero[pieza.y + j][pieza.x + i] = COLORES[pieza.tipo];
    }));
    let borradas = 0;
    for (let j = FIL - 1; j >= 0; j--) {
      if (tablero[j].every(Boolean)) { tablero.splice(j, 1); tablero.unshift(Array(COL).fill(null)); borradas++; j++; }
    }
    if (borradas) {
      puntos += [0, 100, 300, 500, 800][borradas] * nivel();
      lineas += borradas;
      Juego.puntos(puntos);
      Juego.extra(1, nivel());
      Juego.extra(2, lineas);
    }
    aparecer();
  }

  function bajar() {
    if (!choca(pieza.forma, pieza.x, pieza.y + 1)) { pieza.y++; return true; }
    fijar();
    return false;
  }

  document.addEventListener("keydown", e => {
    if (Juego.enPausa) return;
    if (e.key === "ArrowLeft" && !choca(pieza.forma, pieza.x - 1, pieza.y)) pieza.x--;
    else if (e.key === "ArrowRight" && !choca(pieza.forma, pieza.x + 1, pieza.y)) pieza.x++;
    else if (e.key === "ArrowDown") { if (bajar()) { puntos++; Juego.puntos(puntos); } acum = 0; }
    else if (e.key === "ArrowUp") {
      const nueva = girar(pieza.forma);
      for (const dx of [0, -1, 1, -2, 2]) {                               // si choca con la pared, la empuja un poco
        if (!choca(nueva, pieza.x + dx, pieza.y)) { pieza.forma = nueva; pieza.x += dx; break; }
      }
    } else if (e.key === " ") {
      let filas = 0;
      while (!choca(pieza.forma, pieza.x, pieza.y + 1)) { pieza.y++; filas++; }
      puntos += filas * 2;
      Juego.puntos(puntos);
      fijar();
    }
  });

  function bloque(x, y, color, tam = T) {
    c.fillStyle = color;
    c.fillRect(x, y, tam, tam);
    c.fillStyle = "rgba(255,255,255,.35)";
    c.fillRect(x, y, tam, 3);
    c.fillRect(x, y, 3, tam);
    c.fillStyle = "rgba(0,0,0,.35)";
    c.fillRect(x, y + tam - 3, tam, 3);
    c.fillRect(x + tam - 3, y, 3, tam);
  }

  function dibujar() {
    c.fillStyle = "#0f0c20";
    c.fillRect(0, 0, lienzo.width, lienzo.height);
    c.fillStyle = "#1a1240";
    for (let i = 0; i < COL; i++) for (let j = 0; j < FIL; j++) if ((i + j) % 2) c.fillRect(i * T, j * T, T, T);
    tablero.forEach((fila, j) => fila.forEach((col, i) => col && bloque(i * T, j * T, col)));

    // sombra de dónde caerá la pieza
    let gy = pieza.y;
    while (!choca(pieza.forma, pieza.x, gy + 1)) gy++;
    c.globalAlpha = .25;
    pieza.forma.forEach((fila, j) => fila.forEach((v, i) => v && bloque((pieza.x + i) * T, (gy + j) * T, COLORES[pieza.tipo])));
    c.globalAlpha = 1;
    pieza.forma.forEach((fila, j) => fila.forEach((v, i) => v && bloque((pieza.x + i) * T, (pieza.y + j) * T, COLORES[pieza.tipo])));

    // panel derecho
    c.fillStyle = "#1a1240";
    c.fillRect(COL * T, 0, lienzo.width - COL * T, lienzo.height);
    c.fillStyle = "#ffd24a";
    c.font = '18px "Pixelify Sans", monospace';
    c.fillText("Siguiente", COL * T + 22, 34);
    const f = siguiente.forma, tam = 22;
    const ox = COL * T + (lienzo.width - COL * T - f[0].length * tam) / 2;
    f.forEach((fila, j) => fila.forEach((v, i) => v && bloque(ox + i * tam, 56 + j * tam, COLORES[siguiente.tipo], tam)));
  }

  function bucle(t) {
    requestAnimationFrame(bucle);
    if (ultimo === undefined || Juego.enPausa) ultimo = t;
    else {
      acum += t - ultimo;
      ultimo = t;
      while (acum >= velocidad() && !Juego.enPausa) { acum -= velocidad(); bajar(); }
    }
    dibujar();
  }

  nueva();
  requestAnimationFrame(bucle);
  Juego.arrancar("tetris", { reiniciar: nueva, etiquetas: ["Nivel", "Líneas"], accion: "⤓", ayuda: "Completa líneas para sumar puntos." });
})();
