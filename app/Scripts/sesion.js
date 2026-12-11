// ===== LUDUS · sesión de las páginas internas =====
// - Sin sesión válida → manda al inicio de sesión.
// - Con sesión → rellena nombre, rol y monedas, y añade al menú lo que le toca a su rol.
// - Las páginas esperan al usuario con:  Sesion.listo.then(usuario => { ... })
// - <body data-roles="moderador"> limita una página a ciertos roles.
(() => {
  const LOGIN = "Inicio_Secion.html";
  const ICONO_PERSONAS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 11a3 3 0 1 0-3-3 3 3 0 0 0 3 3zm-8 0a3 3 0 1 0-3-3 3 3 0 0 0 3 3zm0 2c-2.3 0-7 1.2-7 3.5V19h14v-2.5C15 14.2 10.3 13 8 13zm8 0c-.3 0-.6 0-1 .1 1.2.9 2 2 2 3.4V19h6v-2.5c0-2.3-4.7-3.5-7-3.5z"/></svg>';

  // lo extra que ve cada rol en el menú
  const MENU_POR_ROL = {
    moderador: { href: "jugadores.html", texto: "Jugadores" },
    administrador: { href: "usuarios.html", texto: "Usuarios" }
  };

  let resolver;
  window.Sesion = { usuario: null, listo: new Promise(ok => { resolver = ok; }) };

  // oculta la página hasta comprobar la sesión (evita ver contenido ajeno un instante)
  document.documentElement.style.visibility = "hidden";

  const domListo = new Promise(ok =>
    document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", ok) : ok());

  function irA(pagina) {
    location.replace(pagina);
  }

  function cerrarYSalir() {
    Api.borrarToken();
    irA(LOGIN);
  }

  async function iniciar() {
    if (!Api.hayToken()) return cerrarYSalir();

    let usuario;
    try {
      usuario = (await Api.yo()).usuario;
    } catch {
      return cerrarYSalir();
    }
    await domListo;

    // página restringida a ciertos roles
    const permitidos = (document.body.dataset.roles || "").split(",").filter(Boolean);
    if (permitidos.length && !permitidos.includes(usuario.rol)) return irA("inicio.html");

    const poner = (id, texto) => { const el = document.getElementById(id); if (el) el.textContent = texto; };
    poner("nombre-usuario", usuario.usuario);
    poner("saludo-usuario", usuario.usuario);
    poner("monedas", usuario.monedas);
    const foto = document.querySelector(".usuario__foto");
    if (foto) foto.textContent = usuario.usuario[0].toUpperCase();

    // etiqueta del rol (solo moderador y administrador)
    if (usuario.rol !== "jugador") {
      const nombre = document.getElementById("nombre-usuario");
      if (nombre) {
        const etiqueta = document.createElement("span");
        etiqueta.className = "usuario__rol";
        etiqueta.textContent = usuario.rol;
        nombre.after(etiqueta);
      }
    }

    // opción extra del menú según el rol
    const extra = MENU_POR_ROL[usuario.rol];
    const menu = document.querySelector(".menu");
    if (extra && menu) {
      const enlace = document.createElement("a");
      enlace.href = extra.href;
      enlace.innerHTML = ICONO_PERSONAS + "<span>" + extra.texto + "</span>";
      if (location.pathname.endsWith("/" + extra.href)) {
        enlace.classList.add("activo");
        enlace.setAttribute("aria-current", "page");
      }
      menu.appendChild(enlace);
    }

    const salir = document.querySelector(".salir");
    if (salir) salir.addEventListener("click", async e => {
      e.preventDefault();
      await Api.salir();
      cerrarYSalir();
    });

    Sesion.usuario = usuario;
    document.documentElement.style.visibility = "";
    resolver(usuario);
  }

  iniciar();
})();
