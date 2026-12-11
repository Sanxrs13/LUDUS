// ===== LUDUS · Snake =====
(() => {
  const lienzo = document.getElementById("lienzo");
  const c = lienzo.getContext("2d");
  const N = 20, T = 24;                       // tablero de 20x20 casillas de 24 px
  const DIRS = {
    ArrowUp: [0, -1], w: [0, -1], W: [0, -1], ArrowDown: [0, 1], s: [0, 1], S: [0, 1],
    ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0], ArrowRight: [1, 0], d: [1, 0], D: [1, 0]
  };

  let cuerpo, dir, cola, comida, puntos, comidas, acum, ultimo;
  const nivel = () => 1 + Math.floor(comidas / 5);
  const intervalo = () => Math.max(60, 140 - (nivel() - 1) * 10);   // más rápido en cada nivel

  function colocarComida() {
    do { comida = { x: Math.floor(Math.random() * N), y: Math.floor(Math.random() * N) }; }
    while (cuerpo.some(s => s.x === comida.x && s.y === comida.y));
  }

  function nueva() {
    cuerpo = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
    dir = [1, 0];
    cola = [];
    puntos = 0;
    comidas = 0;
    acum = 0;
    colocarComida();
    Juego.extra(1, 1);
  }

  document.addEventListener("keydown", e => {
    const d = DIRS[e.key];
    if (!d || Juego.enPausa) return;
    const previa = cola.length ? cola[cola.length - 1] : dir;
    if (d[0] === -previa[0] && d[1] === -previa[1]) return;          // no se puede dar la vuelta
    if (cola.length < 2) cola.push(d);
  });

  function paso() {
    if (cola.length) dir = cola.shift();
    const cabeza = { x: cuerpo[0].x + dir[0], y: cuerpo[0].y + dir[1] };
    const come = cabeza.x === comida.x && cabeza.y === comida.y;
    const cuerpoQueChoca = come ? cuerpo : cuerpo.slice(0, -1);       // la cola se mueve y deja libre su casilla

    if (cabeza.x < 0 || cabeza.y < 0 || cabeza.x >= N || cabeza.y >= N ||
        cuerpoQueChoca.some(s => s.x === cabeza.x && s.y === cabeza.y)) {
      Juego.fin(puntos, "¡Game over!", "La serpiente chocó.");
      return;
    }
    cuerpo.unshift(cabeza);
    if (come) {
      comidas++;
      puntos += 10 * nivel();
      Juego.puntos(puntos);
      Juego.extra(1, nivel());
      colocarComida();
    } else cuerpo.pop();
  }

  function dibujar() {
    c.fillStyle = "#0f0c20";
    c.fillRect(0, 0, lienzo.width, lienzo.height);
    c.fillStyle = "#1a1240";                                          // cuadrícula sutil
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if ((i + j) % 2) c.fillRect(i * T, j * T, T, T);

    c.fillStyle = "#ff5a5a";                                          // manzana
    c.fillRect(comida.x * T + 4, comida.y * T + 6, T - 8, T - 8);
    c.fillStyle = "#6fd06a";
    c.fillRect(comida.x * T + 11, comida.y * T + 2, 3, 5);

    cuerpo.forEach((s, i) => {
      c.fillStyle = i === 0 ? "#ffd24a" : (i % 2 ? "#6fd06a" : "#4fb34a");
      c.fillRect(s.x * T + 1, s.y * T + 1, T - 2, T - 2);
      c.fillStyle = "rgba(255,255,255,.25)";
      c.fillRect(s.x * T + 3, s.y * T + 3, T - 10, 3);
    });
    const h = cuerpo[0];                                              // ojos
    c.fillStyle = "#0f0c20";
    c.fillRect(h.x * T + 6, h.y * T + 7, 4, 4);
    c.fillRect(h.x * T + 14, h.y * T + 7, 4, 4);
  }

  function bucle(t) {
    requestAnimationFrame(bucle);
    if (ultimo === undefined || Juego.enPausa) ultimo = t;
    else {
      acum += t - ultimo;
      ultimo = t;
      while (acum >= intervalo() && !Juego.enPausa) { acum -= intervalo(); paso(); }
    }
    dibujar();
  }

  nueva();
  requestAnimationFrame(bucle);
  Juego.arrancar("snake", { reiniciar: nueva, etiquetas: ["Nivel"], ayuda: "Come manzanas y no choques." });
})();
