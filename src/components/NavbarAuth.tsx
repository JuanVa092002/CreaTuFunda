'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { UserButton, useAuth } from '@clerk/nextjs'
import { buttonVariants } from './ui/button'
import { cn } from '@/lib/utils'
import { getAdminAccess } from '@/lib/session-actions'

type Labels = { signUp: string; login: string; dashboard: string }

// Se pregunta una vez por pestaña si el usuario es el administrador
function useAdminAccess(userId: string | null | undefined) {
  const [isAdmin, setIsAdmin] = useState(false)

  useEffect(() => {
    if (!userId) {
      setIsAdmin(false)
      return
    }

    const key = `ctf-admin:${userId}`
    try {
      const cached = sessionStorage.getItem(key)
      if (cached !== null) {
        setIsAdmin(cached === '1')
        return
      }
    } catch {}

    let alive = true
    getAdminAccess()
      .then((ok) => {
        if (!alive) return
        setIsAdmin(ok)
        try {
          sessionStorage.setItem(key, ok ? '1' : '0')
        } catch {}
      })
      .catch(() => {})

    return () => {
      alive = false
    }
  }, [userId])

  return isAdmin
}

function GuestLinks({ labels, className }: { labels: Labels; className?: string }) {
  return (
    <>
      {/* En el celular no caben ambos: "Iniciar sesión" también permite crear la cuenta */}
      <Link
        href='/sign-up'
        className={buttonVariants({
          size: 'sm',
          variant: 'ghost',
          className: cn('hidden sm:inline-flex', className),
        })}>
        {labels.signUp}
      </Link>

      <Link
        href='/sign-in'
        className={buttonVariants({
          size: 'sm',
          variant: 'ghost',
          className,
        })}>
        {labels.login}
      </Link>

      <div className={cn('h-8 w-px bg-zinc-200 hidden sm:block', className)} />
    </>
  )
}

/**
 * Parte de la barra superior que depende de la sesión. La página llega ya generada
 * (igual para todos) y aquí se resuelve la sesión cuando carga Clerk. Mientras tanto,
 * el CSS muestra los enlaces o un avatar provisional según la marca que deja
 * SESSION_HINT_SCRIPT, para no mostrar "Iniciar sesión" a quien ya entró.
 */
export default function NavbarAuth({ labels }: { labels: Labels }) {
  const { isLoaded, userId } = useAuth()
  const isAdmin = useAdminAccess(isLoaded ? userId : null)

  if (!isLoaded) {
    return (
      <>
        <span
          aria-hidden='true'
          className='auth-session-only inline-block h-7 w-7 shrink-0 rounded-full bg-zinc-200 animate-pulse'
        />
        <GuestLinks labels={labels} className='auth-guest-only' />
      </>
    )
  }

  if (!userId) return <GuestLinks labels={labels} />

  return (
    <>
      <UserButton />
      {isAdmin ? (
        <Link
          href='/dashboard'
          className={buttonVariants({
            size: 'sm',
            variant: 'ghost',
          })}>
          {labels.dashboard}
        </Link>
      ) : null}
    </>
  )
}
