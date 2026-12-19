// Corre en <head> antes de pintar: si el navegador tiene una sesión de Clerk
// (cookie __client_uat distinta de 0), marca <html data-session>. Mientras Clerk
// carga, la barra superior muestra el avatar provisional en lugar de "Iniciar sesión".
export const SESSION_HINT_SCRIPT =
  "try{if(/(?:^|;\\s*)__client_uat(?:_[^=]*)?=[1-9]/.test(document.cookie))document.documentElement.setAttribute('data-session','')}catch(e){}"
