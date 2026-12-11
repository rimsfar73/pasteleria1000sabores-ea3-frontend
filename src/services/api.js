import axios from "axios";

// El JWT vive solo en memoria. El navegador administra la cookie HttpOnly.
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:8080/api/v1",
  withCredentials: true,
  timeout: 15000,
});
export const marcaSalida = "ea3-sesion-cerrada";
let accessToken = null;
let csrfToken = null;
let csrfPendiente = null;
let renovacion = null;
let versionSesion = 0;
let salidaLocal = false;

// Las pestañas comparten la cookie. Se turnan para renovarla o cerrarla.
function conCookieSesion(accion) {
  return navigator.locks ? navigator.locks.request("ea3-cookie-sesion", accion) : accion();
}
export function iniciarSesion(correo, clave) {
  return conCookieSesion(async () => {
    await obtenerCsrf();
    return api.post("/auth/login", { correo, clave });
  });
}
export function cerrarSesionRemota() {
  return conCookieSesion(async () => {
    await obtenerCsrf();
    return api.post("/auth/logout");
  });
}

function salidaSolicitada() {
  try { return salidaLocal || localStorage.getItem(marcaSalida) === "si"; }
  catch { return salidaLocal; }
}
export function establecerToken(token) {
  versionSesion++;
  accessToken = token;
  if (token) {
    salidaLocal = false;
    try { localStorage.removeItem(marcaSalida); } catch { /* Memoria disponible. */ }
  }
}
export function cerrarSesionLocal() {
  versionSesion++;
  accessToken = null;
  salidaLocal = true;
  // Solo una preferencia, nunca una contraseña ni un JWT. Evita restaurar la
  // cookie al recargar si el servidor no recibió el cierre por falta de red.
  try { localStorage.setItem(marcaSalida, "si"); } catch { /* Se limpia la memoria igualmente. */ }
  window.dispatchEvent(new Event("sesion-vencida"));
}
export async function obtenerCsrf() {
  if (!csrfPendiente) csrfPendiente = api.get("/auth/csrf").then(({ data }) => {
    csrfToken = data.token;
    return csrfToken;
  }).finally(() => { csrfPendiente = null; });
  return csrfPendiente;
}
export async function renovarSesion() {
  if (salidaSolicitada()) throw new Error("La sesión fue cerrada.");
  // Comparte una renovación y descarta su respuesta si hubo un cierre de sesión.
  if (!renovacion) {
    const version = versionSesion;
    renovacion = conCookieSesion(async () => {
      if (version !== versionSesion || salidaSolicitada()) throw new Error("Sesión modificada.");
      // El servidor u otra pestaña pueden haber reemplazado la cookie CSRF.
      await obtenerCsrf();
      return api.post("/auth/refresh");
    }).then(({ data }) => {
      if (version !== versionSesion || salidaSolicitada()) throw new Error("Sesión modificada.");
      accessToken = data.accessToken;
      window.dispatchEvent(new CustomEvent("sesion-renovada", { detail: data.usuario }));
      return data.usuario;
    }).catch(error => {
      if (version === versionSesion) {
        accessToken = null;
        window.dispatchEvent(new Event("sesion-vencida"));
      }
      throw error;
    }).finally(() => { renovacion = null; });
  }
  return renovacion;
}
api.interceptors.request.use(async config => {
  // Estas rutas usan cookies/credenciales, no el JWT que puede estar vencido.
  const sinBearer = ["/auth/csrf", "/auth/login", "/auth/register", "/auth/refresh", "/auth/logout"].includes(config.url);
  if (accessToken && !sinBearer && !salidaSolicitada()) config.headers.Authorization = `Bearer ${accessToken}`;
  else delete config.headers.Authorization;
  if (!["get", "head", "options"].includes(config.method)) {
    if (!csrfToken) await obtenerCsrf();
    config.headers["X-XSRF-TOKEN"] = csrfToken;
  }
  return config;
});
api.interceptors.response.use(response => response, async error => {
  const config = error.config;
  const permiteRenovar = config && (!config.url.startsWith("/auth/") || config.url === "/auth/me");
  if (error.response?.status === 401 && permiteRenovar && !config._reintento && !salidaSolicitada()) {
    config._reintento = true;
    if (!accessToken || config.headers.Authorization === `Bearer ${accessToken}`) await renovarSesion();
    return api(config);
  }
  throw error;
});

const mensajesHttp = {
  400: "La solicitud contiene datos inválidos. Revisa la información ingresada.",
  401: "No se pudo autenticar. Verifica tus credenciales o vuelve a iniciar sesión.",
  403: "No tienes permisos para realizar esta operación.",
  404: "El recurso solicitado no existe.",
  409: "Existe un conflicto con los datos actuales. Actualiza la información.",
  422: "No se pudo procesar la solicitud. Revisa los datos ingresados.",
  429: "Demasiadas solicitudes. Espera un momento antes de intentar nuevamente.",
  500: "Ocurrió un error interno en el servidor. Intenta nuevamente.",
  503: "El servicio no está disponible temporalmente. Intenta más tarde.",
};

export function mensajeError(error) {
  // 1. El servidor respondió con un error HTTP.
  if (error?.response) {
    const mensaje = error.response.data?.mensaje;

    // Prioriza el mensaje funcional entregado por el backend.
    if (typeof mensaje === "string" && mensaje.trim()) {
      return mensaje;
    }

    return mensajesHttp[error.response.status]
      || "El servidor respondió con un error. Intenta nuevamente.";
  }

  // 2. Se agotó el tiempo de espera.
  if (
    error?.code === "ECONNABORTED"
    || error?.code === "ETIMEDOUT"
  ) {
    return "El servidor demoró demasiado. Intenta nuevamente.";
  }

  // 3. La solicitud fue enviada, pero no hubo respuesta.
  if (error?.request || error?.code === "ERR_NETWORK") {
    return "No se pudo conectar con el servidor. Comprueba tu conexión y que el backend esté iniciado.";
  }

  // 4. Error local, de configuración o inesperado.
  return "No se pudo preparar la solicitud. Intenta nuevamente.";
}
