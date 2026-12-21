'use client'

import dynamic from 'next/dynamic'
import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Move3d } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLocale } from '@/components/LanguageContext'
import type { CaseFinishKind, CaseMaterialKind, DragState, ViewPreset } from './CaseScene'

const CaseScene = dynamic(() => import('./CaseScene'), { ssr: false })

type CaseViewerProps = {
  model: string | null | undefined
  material: string | null | undefined
  finish: string | null | undefined
  colorHex: string
  image: string | HTMLCanvasElement | null
  className?: string
  controls?: boolean
  // Se muestra si el navegador no puede dibujar en 3D
  fallback?: ReactNode
  // false = el visor está oculto: deja de dibujar y no recibe toques ni clics
  active?: boolean
  // true (por defecto) = el 3D se dibuja también sin aceleración gráfica, para que la experiencia
  // sea la misma en todos los equipos. Solo se usa `fallback` si el navegador no tiene WebGL.
  allowSoftwareRendering?: boolean
}

class GLBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

// failIfMajorPerformanceCaveat: el navegador rechaza el contexto si solo puede dibujar
// por software (sin GPU), donde el 3D a 60 cuadros por segundo bloquea la página
function supportsWebGL(allowSoftwareRendering: boolean) {
  try {
    const c = document.createElement('canvas')
    const attrs: WebGLContextAttributes = {
      failIfMajorPerformanceCaveat: !allowSoftwareRendering,
    }
    const gl = c.getContext('webgl2', attrs) || c.getContext('webgl', attrs)
    // Libera el contexto de prueba en el acto (los navegadores limitan cuántos hay abiertos)
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return Boolean(gl)
  } catch {
    return false
  }
}

export default function CaseViewer({
  model,
  material,
  finish,
  colorHex,
  image,
  className,
  controls = true,
  fallback = null,
  active = true,
  allowSoftwareRendering = true,
}: CaseViewerProps) {
  const { t, locale } = useLocale()
  const [preset, setPreset] = useState<ViewPreset>('back')
  const [ready, setReady] = useState(false)
  const [webgl, setWebgl] = useState<boolean | null>(null)
  const [hintVisible, setHintVisible] = useState(true)
  const drag = useRef<DragState>({ yaw: 0, pitch: 0, dragging: false })
  const last = useRef<{ x: number; y: number } | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  // Fuera de pantalla (p. ej. al bajar a pagar en el celular) no se dibuja
  const [inView, setInView] = useState(true)

  useEffect(() => setWebgl(supportsWebGL(allowSoftwareRendering)), [allowSoftwareRendering])
  const onReady = useCallback(() => setReady(true), [])

  useEffect(() => {
    const el = rootRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting))
    observer.observe(el)
    return () => observer.disconnect()
  }, [webgl])

  const onPointerDown = (e: React.PointerEvent) => {
    last.current = { x: e.clientX, y: e.clientY }
    drag.current.dragging = true
    drag.current.wake?.()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    setHintVisible(false)
  }
  const onPointerMove = (e: React.PointerEvent) => {
    if (!last.current) return
    const dx = e.clientX - last.current.x
    const dy = e.clientY - last.current.y
    last.current = { x: e.clientX, y: e.clientY }
    drag.current.yaw += dx * 0.011
    drag.current.pitch = Math.max(-0.5, Math.min(0.5, drag.current.pitch + dy * 0.006))
  }
  const onPointerUp = () => {
    last.current = null
    drag.current.dragging = false
  }

  const mat: CaseMaterialKind = material === 'polycarbonate' ? 'polycarbonate' : 'silicone'
  const fin: CaseFinishKind = finish === 'textured' ? 'textured' : 'smooth'

  if (webgl === false) return <>{fallback}</>

  return (
    <div ref={rootRef} className={cn('relative select-none', className)}>
      <div
        className='absolute inset-0 cursor-grab active:cursor-grabbing'
        style={{ touchAction: 'pan-y' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}>
        <GLBoundary fallback={fallback}>
          {webgl && (
            <CaseScene
              model={model}
              material={mat}
              finish={fin}
              colorHex={colorHex}
              image={image}
              preset={preset}
              drag={drag}
              onReady={onReady}
              paused={!active || !inView}
              locale={locale}
            />
          )}
        </GLBoundary>
      </div>

      {!ready && (
        <div className='pointer-events-none absolute inset-0 flex items-center justify-center'>
          <div className='h-[62%] aspect-[896/1831] rounded-[18%/9%] bg-zinc-200/70 animate-pulse' />
        </div>
      )}

      {controls && (
        <>
          <div
            className={cn(
              // En pantallas angostas va a la derecha para no tapar los botones Editar / Vista 3D
              'pointer-events-none absolute right-3 top-3 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-xs font-medium text-zinc-600 shadow-sm ring-1 ring-zinc-900/5 backdrop-blur transition-opacity duration-500',
              hintVisible && ready ? 'opacity-100' : 'opacity-0'
            )}>
            <Move3d className='h-3.5 w-3.5' />
            {t.design.dragToRotate}
          </div>
          <div className='absolute bottom-3 left-1/2 -translate-x-1/2 flex rounded-full bg-white/85 p-1 shadow-sm ring-1 ring-zinc-900/5 backdrop-blur'>
            {(['back', 'side', 'front'] as const).map((p) => (
              <button
                key={p}
                type='button'
                onClick={() => {
                  setPreset(p)
                  drag.current.yaw = 0
                  drag.current.pitch = 0
                  drag.current.wake?.()
                }}
                aria-pressed={preset === p}
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-medium transition-colors',
                  preset === p ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:text-zinc-900'
                )}>
                {t.design.views[p]}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
