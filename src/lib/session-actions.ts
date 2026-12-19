'use server'

import { getSessionUser } from '@/lib/auth'

/**
 * La barra superior es estática: después de que Clerk confirma la sesión en el
 * navegador, pregunta aquí si el usuario es el administrador para mostrar el panel.
 * getSessionUser() también deja creado el usuario local, como hacía antes la barra.
 */
export async function getAdminAccess(): Promise<boolean> {
  const user = await getSessionUser()
  const adminEmail = process.env.ADMIN_EMAIL

  return Boolean(user?.email && adminEmail && user.email === adminEmail)
}
