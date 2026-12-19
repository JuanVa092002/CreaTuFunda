import { notFound } from 'next/navigation'

// Cualquier dirección que no existe muestra la página 404 en el idioma del cliente
export default function CatchAll() {
  notFound()
}
