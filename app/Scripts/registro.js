// ===== LUDUS · crear cuenta =====
(() => {
  const formulario = document.querySelector(".formulario");
  const mensaje = formulario.querySelector(".mensaje");
  const boton = formulario.querySelector("button[type=submit]");

  formulario.addEventListener("submit", async e => {
    e.preventDefault();
    mensaje.textContent = "";

    const usuario = formulario.usuario.value.trim();
    const correo = formulario.correo.value.trim();
    const clave = formulario.clave.value;

    // las mismas reglas que valida el servidor
    if (!/^[A-Za-z0-9_]{3,20}$/.test(usuario))
      return void (mensaje.textContent = "Usuario: de 3 a 20 letras, números o guion bajo.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo))
      return void (mensaje.textContent = "Escribe un correo válido.");
    if (clave.length < 6)
      return void (mensaje.textContent = "La contraseña debe tener al menos 6 caracteres.");

    boton.disabled = true;
    try {
      const { token } = await Api.registro({ usuario, correo, clave });
      Api.guardarToken(token);          // la cuenta nueva entra directo
      location.href = "inicio.html";
    } catch (error) {
      mensaje.textContent = error.message;
      boton.disabled = false;
    }
  });
})();
