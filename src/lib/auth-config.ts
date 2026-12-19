// Sin dependencias del servidor: lo usan el layout estático, la barra superior y el middleware.
// Clerk es opcional: sin sus claves la tienda funciona sin inicio de sesión.
export const isAuthConfigured = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY
)
