// ===== LUDUS · comunicación con el servidor (compartido) =====
const Api = (() => {
  const CLAVE_TOKEN = "ludus_token";
  const ORIGEN_API = (window.LUDUS_API_URL || "").replace(/\/$/, "");

  async function pedir(ruta, metodo = "GET", cuerpo) {
    const cabeceras = { "Content-Type": "application/json" };
    const token = localStorage.getItem(CLAVE_TOKEN);
    if (token) cabeceras.Authorization = "Bearer " + token;

    let respuesta;
    try {
      respuesta = await fetch(ORIGEN_API + ruta, {
        method: metodo,
        headers: cabeceras,
        body: cuerpo ? JSON.stringify(cuerpo) : undefined
      });
    } catch {
      throw new Error("No se pudo conectar con el servidor. ¿Está encendido?");
    }
    const datos = await respuesta.json().catch(() => ({}));
    if (!respuesta.ok) throw new Error(datos.error || "Ocurrió un error. Inténtalo de nuevo.");
    return datos;
  }

  
  const esc = texto => String(texto).replace(/[&<>"']/g,
    c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  return {
    registro: datos => pedir("/api/registro", "POST", datos),
    login: (identificador, clave) => pedir("/api/login", "POST", { identificador, clave }),
    yo: () => pedir("/api/yo"),
    salir: () => pedir("/api/salir", "POST").catch(() => {}),
    get: ruta => pedir(ruta),
    post: (ruta, cuerpo) => pedir(ruta, "POST", cuerpo),
    borrar: ruta => pedir(ruta, "DELETE"),
    hayToken: () => !!localStorage.getItem(CLAVE_TOKEN),
    guardarToken: token => localStorage.setItem(CLAVE_TOKEN, token),
    borrarToken: () => localStorage.removeItem(CLAVE_TOKEN),
    esc
  };
})();
