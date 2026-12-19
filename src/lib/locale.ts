// Idiomas de la tienda, sin los textos: lo usan el middleware (Edge) y el servidor,
// así que no debe importar nada pesado.
export type Locale = 'es' | 'en'

export const LOCALES: readonly Locale[] = ['es', 'en']
export const DEFAULT_LOCALE: Locale = 'es'
export const LOCALE_COOKIE = 'lang'

export function normalizeLocale(value?: string | null): Locale {
  return value === 'en' ? 'en' : 'es'
}

export function isLocale(value: unknown): value is Locale {
  return value === 'es' || value === 'en'
}
