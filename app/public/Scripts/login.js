// ===== LUDUS · inicio de sesión =====
(() => {
  const formulario = document.querySelector(".formulario");
  const mensaje = formulario.querySelector(".mensaje");
  const boton = formulario.querySelector("button[type=submit]");

  // si ya hay una sesión válida, entra directo
  if (Api.hayToken()) {
    Api.yo().then(() => location.replace("inicio.html")).catch(() => Api.borrarToken());
  }

  formulario.addEventListener("submit", async e => {
    e.preventDefault();
    mensaje.textContent = "";

    const identificador = formulario.usuario.value.trim();
    const clave = formulario.clave.value;
    if (!identificador || !clave) {
      mensaje.textContent = "Escribe tu usuario y tu contraseña.";
      return;
    }

    boton.disabled = true;
    try {
      const { token } = await Api.login(identificador, clave);
      Api.guardarToken(token);
      location.href = "inicio.html";
    } catch (error) {
      mensaje.textContent = error.message;
      boton.disabled = false;
    }
  });
})();
