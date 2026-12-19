'use client'

// Visor 3D de la funda en tiempo real (three.js).
// La geometría se construye por modelo (specs.ts) y cambia con el material:
// la silicona es más gruesa y de bordes suaves; el policarbonato, más delgado,
// de aristas definidas y acabado brillante. El acabado texturizado añade un
// grano fino que se nota en los reflejos.

import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { ContactShadows, Environment, Lightformer, RoundedBox } from '@react-three/drei'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import { cloudinaryUrl, isCloudinaryUrl } from '@/lib/cloudinary-image'
import { getCaseSpec, HAS_DYNAMIC_ISLAND, OPTICS, TEMPLATE_AR, type CaseSpec } from './specs'
import {
  offsetPoly,
  PARAMS,
  pathFromPoly,
  rectPoly,
  safeCameraGeometry,
  shapeFromPoly,
  type CaseMaterialKind,
  type Params,
  type Rect,
} from './geometry'

export type { CaseMaterialKind }
export type CaseFinishKind = 'smooth' | 'textured'
export type ViewPreset = 'back' | 'side' | 'front'
// wake: lo registra el visor para que un toque lo saque del reposo
export type DragState = { yaw: number; pitch: number; dragging: boolean; wake?: () => void }

export type CaseSceneProps = {
  model: string | null | undefined
  material: CaseMaterialKind
  finish: CaseFinishKind
  colorHex: string
  image: string | HTMLCanvasElement | null
  preset: ViewPreset
  drag: MutableRefObject<DragState>
  onReady?: () => void
  // Cuando el visor no se ve, deja de dibujar (ahorra batería y GPU)
  paused?: boolean
  locale?: 'es' | 'en'
}

type CaseModelProps = CaseSceneProps & {
  sleeping: boolean
  onSleep: () => void
}

// Segundos sin interacción antes de que el balanceo se apague y el visor deje de dibujar
const IDLE_BEFORE_REST = 8

const CASE_HEIGHT_UNITS = 2.3
const PRESET_YAW: Record<ViewPreset, number> = {
  back: 0.42,
  side: 1.18,
  front: Math.PI + 0.38,
}

// ---------------------------------------------------------------- geometría

type Built = {
  W: number
  H: number
  D: number
  P: Params
  caseGeo: THREE.ExtrudeGeometry
  rings: THREE.ExtrudeGeometry[]
  island: Rect
  shift: { x: number; y: number }
  islandGeo: THREE.ExtrudeGeometry
  backingGeo: THREE.ShapeGeometry
  screenGeo: THREE.ShapeGeometry
  islandH: number
  lensH: number
  phoneBackZ: number
  phoneMidZ: number
}

function buildCase(spec: CaseSpec, material: CaseMaterialKind): Built {
  const P = PARAMS[material]
  const H = spec.height + 2 * P.wall
  const W = H * TEMPLATE_AR
  const D = spec.depth + P.back + P.lip
  const R = W * 0.165

  const { hole, island, islandR, shift } = safeCameraGeometry(spec, W, H, R, P)

  // Cuerpo de la funda
  const shape = shapeFromPoly(offsetPoly(rectPoly(-W / 2, -H / 2, W, H, R), -P.bevelS), true)
  shape.holes.push(pathFromPoly(offsetPoly(hole, P.bevelS)))

  const depth = Math.max(0.5, D - 2 * P.bevelT)
  const caseGeo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: P.bevelT,
    bevelSize: P.bevelS,
    bevelSegments: P.seg,
    curveSegments: 24,
  })
  caseGeo.translate(0, 0, -depth / 2)

  // Grupos: frente y laterales con el material del marco; la espalda lleva el diseño
  const [caps, sides] = caseGeo.groups
  const half = caps.count / 2
  caseGeo.clearGroups()
  caseGeo.addGroup(caps.start, half, 0)
  caseGeo.addGroup(caps.start + half, half, 1)
  caseGeo.addGroup(sides.start, sides.count, 0)

  // UV de la espalda = mismas proporciones que la plantilla del editor
  const pos = caseGeo.attributes.position as THREE.BufferAttribute
  const uv = caseGeo.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    if (i < caps.start + caps.count) {
      uv.setXY(i, pos.getX(i) / W + 0.5, pos.getY(i) / H + 0.5)
    } else {
      uv.setXY(i, uv.getX(i) / 40, uv.getY(i) / 40)
    }
  }
  uv.needsUpdate = true
  // Normales suaves: sin facetas en las curvas ni en los biseles (clave en acabado brillante)
  toCreasedNormals(caseGeo, Math.PI / 3)

  // Aro elevado que protege la cámara (sigue la forma exacta del hueco)
  const ringShape = shapeFromPoly(offsetPoly(hole, P.ringW - P.ringBevel))
  ringShape.holes.push(pathFromPoly(offsetPoly(hole, P.ringBevel)))
  const ringGeo = new THREE.ExtrudeGeometry(ringShape, {
    depth: Math.max(0.05, P.ringH - P.ringBevel),
    bevelEnabled: true,
    bevelThickness: P.ringBevel * 0.8,
    bevelSize: P.ringBevel,
    bevelSegments: 5,
    curveSegments: 24,
  })
  ringGeo.translate(0, 0, D / 2 - 0.25)
  toCreasedNormals(ringGeo, Math.PI / 3)

  // Teléfono visible a través del hueco
  const phoneBackZ = D / 2 - P.back
  const phoneMidZ = (P.lip - P.back) / 2
  const islandH = spec.layout === 'triple' || spec.layout === 'plateau' ? 1.55 : 1.0
  const lensH = spec.layout === 'triple' || spec.layout === 'plateau' ? 1.25 : 0.9
  const islandGeo = new THREE.ExtrudeGeometry(
    shapeFromPoly(offsetPoly(rectPoly(island.x, island.y, island.w, island.h, islandR), -0.35)),
    {
      depth: islandH - 0.5,
      bevelEnabled: true,
      bevelThickness: 0.25,
      bevelSize: 0.35,
      bevelSegments: 4,
      curveSegments: 24,
    }
  )
  islandGeo.translate(0, 0, phoneBackZ + 0.25)
  toCreasedNormals(islandGeo, Math.PI / 3)

  const backingGeo = new THREE.ShapeGeometry(
    shapeFromPoly(rectPoly(-W / 2 + P.wall, -H / 2 + P.wall, W - 2 * P.wall, H - 2 * P.wall, R - P.wall), true),
    24
  )
  backingGeo.translate(0, 0, phoneBackZ)

  const sw = W - 2 * (P.wall + 1.0)
  const sh = H - 2 * (P.wall + 1.0)
  const screenGeo = new THREE.ShapeGeometry(
    shapeFromPoly(rectPoly(-sw / 2, -sh / 2, sw, sh, R - P.wall - 1), true),
    24
  )
  {
    const sp = screenGeo.attributes.position as THREE.BufferAttribute
    const su = screenGeo.attributes.uv as THREE.BufferAttribute
    for (let i = 0; i < sp.count; i++) su.setXY(i, sp.getX(i) / sw + 0.5, sp.getY(i) / sh + 0.5)
  }
  screenGeo.rotateY(Math.PI)
  screenGeo.translate(0, 0, -D / 2 - 0.02)

  return {
    W,
    H,
    D,
    P,
    caseGeo,
    rings: [ringGeo],
    island,
    shift,
    islandGeo,
    backingGeo,
    screenGeo,
    islandH,
    lensH,
    phoneBackZ,
    phoneMidZ,
  }
}

// ---------------------------------------------------------------- texturas

let grainCache: THREE.DataTexture | null = null
// Mapa de normales con grano fino (repetible) para el acabado texturizado
function grainNormal(): THREE.DataTexture {
  if (grainCache) return grainCache
  const N = 256
  const h = new Float32Array(N * N)
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < h.length; i++) h[i] = rnd()
  const blur = (src: Float32Array) => {
    const out = new Float32Array(src.length)
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        let s = 0
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) s += src[((y + dy + N) % N) * N + ((x + dx + N) % N)]
        out[y * N + x] = s / 9
      }
    return out
  }
  const hb = blur(h)
  const data = new Uint8Array(N * N * 4)
  const k = 6
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const l = hb[y * N + ((x - 1 + N) % N)]
      const r = hb[y * N + ((x + 1) % N)]
      const u = hb[((y - 1 + N) % N) * N + x]
      const d = hb[((y + 1) % N) * N + x]
      let nx = (l - r) * k
      let ny = (d - u) * k
      let nz = 1
      const len = Math.hypot(nx, ny, nz)
      nx /= len
      ny /= len
      nz /= len
      const i = (y * N + x) * 4
      data[i] = (nx * 0.5 + 0.5) * 255
      data[i + 1] = (ny * 0.5 + 0.5) * 255
      data[i + 2] = (nz * 0.5 + 0.5) * 255
      data[i + 3] = 255
    }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  grainCache = tex
  return tex
}

let lensCache: THREE.CanvasTexture | null = null
// Interior de la lente: anillos concéntricos, elementos ópticos y pupila
function lensTexture(): THREE.CanvasTexture {
  if (lensCache) return lensCache
  const S = 256
  const c = document.createElement('canvas')
  c.width = c.height = S
  const g = c.getContext('2d')!
  const m = S / 2
  const bg = g.createRadialGradient(m, m, 0, m, m, m)
  bg.addColorStop(0, '#020308')
  bg.addColorStop(0.28, '#0a1430')
  bg.addColorStop(0.46, '#050812')
  bg.addColorStop(0.7, '#10131a')
  bg.addColorStop(0.86, '#05060a')
  bg.addColorStop(1, '#1b1d22')
  g.fillStyle = bg
  g.fillRect(0, 0, S, S)
  g.lineWidth = 1.5
  for (const [r, a] of [
    [0.93, 0.35],
    [0.78, 0.18],
    [0.62, 0.22],
    [0.44, 0.3],
    [0.3, 0.25],
  ] as const) {
    g.strokeStyle = `rgba(150,170,210,${a})`
    g.beginPath()
    g.arc(m, m, r * m, 0, Math.PI * 2)
    g.stroke()
  }
  g.fillStyle = 'rgba(90,120,255,0.35)'
  g.beginPath()
  g.arc(m + 0.22 * m, m + 0.24 * m, 0.05 * m, 0, Math.PI * 2)
  g.fill()
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  lensCache = tex
  return tex
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

// Diseño impreso: color de la funda de fondo + imagen del cliente encima
function useDesignTexture(image: string | HTMLCanvasElement | null, colorHex: string) {
  const [source, setSource] = useState<CanvasImageSource | null>(null)
  const { gl } = useThree()

  useEffect(() => {
    let alive = true
    if (!image) setSource(null)
    else if (typeof image === 'string') {
      loadImage(isCloudinaryUrl(image) ? cloudinaryUrl(image, { width: 1024 }) : image)
        .then((img) => alive && setSource(img))
        .catch(() => alive && setSource(null))
    } else setSource(image)
    return () => {
      alive = false
    }
  }, [image])

  const texture = useMemo(() => {
    const w = 1024
    const h = Math.round(w / TEMPLATE_AR)
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const g = c.getContext('2d')!
    g.fillStyle = colorHex
    g.fillRect(0, 0, w, h)
    if (source) {
      const sw = (source as HTMLImageElement).naturalWidth || (source as HTMLCanvasElement).width
      const sh = (source as HTMLImageElement).naturalHeight || (source as HTMLCanvasElement).height
      if (sw && sh) {
        const s = Math.max(w / sw, h / sh) // "cover": con el diseño recortado coincide exacto
        g.imageSmoothingQuality = 'high'
        g.drawImage(source, (w - sw * s) / 2, (h - sh * s) / 2, sw * s, sh * s)
      }
    }
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = gl.capabilities.getMaxAnisotropy()
    return tex
  }, [source, colorHex, gl])

  useEffect(() => () => texture.dispose(), [texture])
  return { texture, ready: Boolean(source) || !image }
}

// Pantalla de bloqueo: el diseño difuminado de fondo, la hora y la isla o el notch del modelo
function lockScreenTexture(design: HTMLCanvasElement, model: string, locale: string) {
  const w = 600
  const h = Math.round(w / 0.462)
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  g.fillStyle = '#05070a'
  g.fillRect(0, 0, w, h)
  g.filter = 'blur(28px) brightness(0.62) saturate(1.2)'
  g.drawImage(design, -40, -40, w + 80, h + 80)
  g.filter = 'none'
  const shade = g.createLinearGradient(0, 0, 0, h)
  shade.addColorStop(0, 'rgba(0,0,0,0.25)')
  shade.addColorStop(0.45, 'rgba(0,0,0,0)')
  shade.addColorStop(1, 'rgba(0,0,0,0.35)')
  g.fillStyle = shade
  g.fillRect(0, 0, w, h)
  g.fillStyle = 'rgba(255,255,255,0.92)'
  g.textAlign = 'center'
  const date = new Date(2026, 8, 9).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })
  g.font = '500 30px -apple-system, "SF Pro Display", "Segoe UI", system-ui, sans-serif'
  g.fillText(date.charAt(0).toUpperCase() + date.slice(1), w / 2, h * 0.15)
  g.font = '600 170px -apple-system, "SF Pro Display", "Segoe UI", system-ui, sans-serif'
  g.fillText('9:41', w / 2, h * 0.29)
  g.fillStyle = 'rgba(255,255,255,0.85)'
  g.beginPath()
  g.roundRect(w / 2 - 70, h - 26, 140, 9, 5)
  g.fill()
  g.fillStyle = '#000'
  if (HAS_DYNAMIC_ISLAND.test(model)) {
    g.beginPath()
    g.roundRect(w / 2 - 92, 26, 184, 54, 27)
    g.fill()
  } else {
    g.beginPath()
    g.roundRect(w / 2 - 125, -30, 250, 82, 30)
    g.fill()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

// ---------------------------------------------------------------- modelo

function CaseModel({
  model,
  material,
  finish,
  colorHex,
  image,
  preset,
  drag,
  onReady,
  paused,
  sleeping,
  onSleep,
  locale = 'es',
}: CaseModelProps) {
  const spec = getCaseSpec(model)
  const built = useMemo(() => buildCase(spec, material), [spec, material])
  const { texture, ready } = useDesignTexture(image, colorHex)
  const group = useRef<THREE.Group>(null)
  const pulse = useRef(0)
  // Reposo: tras unos segundos sin tocarla, el balanceo se apaga suavemente y el visor
  // deja de dibujar; un toque, un cambio de vista o de diseño lo vuelve a animar
  const lastActive = useRef(0)
  const resetIdle = useRef(true)
  const sway = useRef(1)

  useEffect(() => {
    resetIdle.current = true
  }, [preset, model, material, finish, colorHex, texture, paused, sleeping])

  // La textura puede terminar de cargar con el visor en reposo: se despierta para mostrarla
  useEffect(() => {
    drag.current.wake?.()
  }, [texture, drag])
  const screenTex = useMemo(
    () =>
      lockScreenTexture(
        texture.image as HTMLCanvasElement,
        model ?? 'iphone16pro',
        locale === 'en' ? 'en-US' : 'es-CO'
      ),
    [texture, model, locale]
  )
  useEffect(() => () => screenTex.dispose(), [screenTex])
  const first = useRef(true)

  useEffect(() => {
    if (ready) onReady?.()
  }, [ready, onReady])

  // Pequeño "pulso" al cambiar modelo, material o acabado: se nota que algo cambió
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    pulse.current = 1
  }, [model, material, finish])

  useEffect(
    () => () => {
      built.caseGeo.dispose()
      built.rings.forEach((g) => g.dispose())
      built.islandGeo.dispose()
      built.backingGeo.dispose()
      built.screenGeo.dispose()
    },
    [built]
  )

  const mats = useMemo(() => {
    const silicone = material === 'silicone'
    const textured = finish === 'textured'
    const grain = grainNormal()
    const printGrain = grain.clone()
    printGrain.repeat.set(2.5, 5)
    printGrain.needsUpdate = true

    const surface = (extra: THREE.MeshPhysicalMaterialParameters) =>
      new THREE.MeshPhysicalMaterial({
        ...(silicone
          ? {
              roughness: textured ? 0.78 : 0.55,
              sheen: textured ? 0.35 : 0.55,
              sheenRoughness: 0.6,
              sheenColor: new THREE.Color('#ffffff'),
              clearcoat: 0,
            }
          : {
              roughness: textured ? 0.5 : 0.24,
              clearcoat: textured ? 0.5 : 1,
              clearcoatRoughness: textured ? 0.4 : 0.035,
              specularIntensity: 0.9,
            }),
        ...extra,
      })

    const print = surface({
      map: texture,
      ...(textured
        ? {
            normalMap: printGrain,
            normalScale: new THREE.Vector2(silicone ? 0.35 : 0.5, silicone ? 0.35 : 0.5),
            ...(silicone ? {} : { clearcoatNormalMap: printGrain, clearcoatNormalScale: new THREE.Vector2(0.4, 0.4) }),
          }
        : {}),
    })
    const frame = surface({
      color: new THREE.Color(colorHex),
      ...(textured ? { normalMap: grain, normalScale: new THREE.Vector2(0.3, 0.3) } : {}),
    })
    // Aro de cámara: en policarbonato es metálico anodizado; en silicona, del mismo color
    const ring = silicone
      ? frame
      : new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#2f3034'),
          metalness: 0.92,
          roughness: 0.28,
          clearcoat: 0.6,
          clearcoatRoughness: 0.1,
        })
    const body = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(spec.phoneColor),
      roughness: spec.layout === 'triple' ? 0.42 : 0.2,
      metalness: 0.1,
      clearcoat: 0.6,
      clearcoatRoughness: spec.layout === 'triple' ? 0.35 : 0.06,
    })
    const island = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(spec.phoneColor),
      roughness: 0.14,
      metalness: 0.15,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
    })
    const metal = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(spec.metal).multiplyScalar(0.55),
      metalness: 1,
      roughness: 0.28,
      envMapIntensity: 0.65,
    })
    // Las lentes reales tienen recubrimiento antirreflejo: se ven casi negras con un reflejo sutil
    const glass = new THREE.MeshPhysicalMaterial({
      map: lensTexture(),
      roughness: 0.05,
      metalness: 0,
      specularIntensity: 0.15,
      clearcoat: 0.3,
      clearcoatRoughness: 0.02,
      envMapIntensity: 0.12,
    })
    const flash = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#fff4dc'),
      emissive: new THREE.Color('#ffcf7a'),
      emissiveIntensity: 0.12,
      roughness: 0.35,
      clearcoat: 1,
    })
    const dark = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#060709'),
      roughness: 0.15,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
    })
    const screen = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#000000'),
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: screenTex,
      emissiveIntensity: 0.9,
      roughness: 0.06,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
    })
    return { print, frame, ring, body, island, metal, glass, flash, dark, screen }
  }, [material, finish, colorHex, texture, spec, screenTex])

  useEffect(
    () => () => {
      Object.values(mats).forEach((m) => {
        m.dispose()
      })
    },
    [mats]
  )

  // Animación: entrada con giro, balanceo suave, arrastre con retorno elástico
  useLayoutEffect(() => {
    if (group.current) group.current.rotation.y = PRESET_YAW[preset] - 1.5
    // solo en el primer montaje
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useFrame((state, dt) => {
    const g = group.current
    if (!g) return
    const t = state.clock.elapsedTime
    const d = drag.current
    if (resetIdle.current || d.dragging) {
      lastActive.current = t
      resetIdle.current = false
    }
    const resting = t - lastActive.current > IDLE_BEFORE_REST
    sway.current = THREE.MathUtils.damp(sway.current, resting ? 0 : 1, 1.2, dt)
    const a = sway.current
    const idleYaw = d.dragging ? 0 : Math.sin(t * 0.55) * 0.09 * a
    const targetYaw = PRESET_YAW[preset] + d.yaw + idleYaw
    const targetPitch = -0.07 + d.pitch + (d.dragging ? 0 : Math.sin(t * 0.43) * 0.025 * a)
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, targetYaw, 5, dt)
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, targetPitch, 5, dt)
    g.position.y = 0.08 + Math.sin(t * 0.9) * 0.022 * a
    if (!d.dragging) {
      d.yaw = THREE.MathUtils.damp(d.yaw, 0, 1.6, dt)
      d.pitch = THREE.MathUtils.damp(d.pitch, 0, 2.5, dt)
    }
    pulse.current = THREE.MathUtils.damp(pulse.current, 0, 5, dt)
    const s = (CASE_HEIGHT_UNITS / built.H) * (1 + 0.035 * Math.sin(pulse.current * Math.PI))
    g.scale.setScalar(s)

    // Quieta del todo: deja de dibujar hasta la próxima interacción
    if (
      resting &&
      !sleeping &&
      a < 0.002 &&
      !d.dragging &&
      Math.abs(d.yaw) < 0.001 &&
      Math.abs(d.pitch) < 0.001 &&
      pulse.current < 0.001 &&
      Math.abs(g.rotation.y - targetYaw) < 0.001 &&
      Math.abs(g.rotation.x - targetPitch) < 0.001
    ) {
      onSleep()
    }
  })

  const { W, H, P, island, shift, islandH, lensH, phoneBackZ, phoneMidZ } = built
  const opticsTop = phoneBackZ + islandH
  const islandMin = Math.min(island.w, island.h)

  return (
    <group ref={group}>
      {/* Funda */}
      <mesh geometry={built.caseGeo} material={[mats.frame, mats.print]} />
      {built.rings.map((g, i) => (
        <mesh key={i} geometry={g} material={mats.ring} />
      ))}

      {/* Teléfono por dentro del hueco */}
      <mesh geometry={built.backingGeo} material={mats.body} />
      <mesh geometry={built.islandGeo} material={mats.island} />
      {OPTICS[spec.layout].map((o, i) => {
        const cx = island.x + o.u * island.w
        const cy = island.y + island.h - o.v * island.h
        const r = (o.d * islandMin) / 2
        if (o.kind === 'mic')
          return (
            <mesh key={i} position={[cx, cy, opticsTop + 0.01]} rotation={[Math.PI / 2, 0, 0]} material={mats.dark}>
              <cylinderGeometry args={[r, r, 0.04, 16]} />
            </mesh>
          )
        if (o.kind === 'lens')
          return (
            <group key={i} position={[cx, cy, opticsTop]}>
              <mesh position={[0, 0, lensH / 2]} rotation={[Math.PI / 2, 0, 0]} material={mats.metal}>
                <cylinderGeometry args={[r, r * 1.02, lensH, 64]} />
              </mesh>
              <mesh position={[0, 0, lensH + 0.01]} rotation={[Math.PI / 2, 0, 0]} material={mats.glass}>
                <cylinderGeometry args={[r * 0.86, r * 0.86, 0.04, 64]} />
              </mesh>
            </group>
          )
        return (
          <mesh
            key={i}
            position={[cx, cy, opticsTop + 0.05]}
            rotation={[Math.PI / 2, 0, 0]}
            material={o.kind === 'flash' ? mats.flash : mats.dark}>
            <cylinderGeometry args={[r, r, 0.12, 32]} />
          </mesh>
        )
      })}
      {/* Flash y micrófono sobre el cuerpo (iPhone 16 y 17) */}
      {spec.bodyOptics?.map((o, i) => {
        const r = (o.d * W) / 2
        return (
          <mesh
            key={`b${i}`}
            position={[(o.x - 0.5) * W + shift.x, (0.5 - o.y) * H + shift.y, phoneBackZ + 0.06]}
            rotation={[Math.PI / 2, 0, 0]}
            material={o.kind === 'flash' ? mats.flash : mats.dark}>
            <cylinderGeometry args={[r, r, 0.12, 32]} />
          </mesh>
        )
      })}

      {/* Botones laterales cubiertos, recortes y puerto de carga */}
      {spec.buttons.map((b, i) => {
        const len = (b.y1 - b.y0) * H
        const y = (0.5 - (b.y0 + b.y1) / 2) * H
        const sx = b.side === 'L' ? -1 : 1
        return b.kind === 'bump' ? (
          <RoundedBox
            key={i}
            args={[P.bump * 2, len, 3.2]}
            radius={Math.min(P.bump * 0.9, 0.7)}
            smoothness={4}
            position={[sx * (W / 2 - P.bump * 0.55), y, phoneMidZ]}
            material={mats.frame}
          />
        ) : (
          <RoundedBox
            key={i}
            args={[0.5, len, 2.4]}
            radius={0.2}
            smoothness={3}
            position={[sx * (W / 2 - 0.2), y, phoneMidZ]}
            material={mats.dark}
          />
        )
      })}
      <RoundedBox args={[12, 0.6, 3.4]} radius={0.25} smoothness={3} position={[0, -H / 2 + 0.2, phoneMidZ]} material={mats.dark} />

      {/* Pantalla */}
      <mesh geometry={built.screenGeo} material={mats.screen} />
    </group>
  )
}

// Encuadre: aleja la cámara en contenedores angostos (móvil)
function Fit({ onResize }: { onResize: () => void }) {
  const { camera, size } = useThree()
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height)
    const z = 6.6 * Math.max(1, 0.6 / aspect)
    camera.position.set(0, 0, z)
    camera.updateProjectionMatrix()
    // Al cambiar el tamaño el lienzo se borra: si estaba en reposo, se vuelve a dibujar
    onResize()
  }, [camera, size, onResize])
  return null
}

export default function CaseScene(props: CaseSceneProps) {
  const { drag, preset, model, material, finish, colorHex, image, paused } = props
  const [sleeping, setSleeping] = useState(false)
  const wake = useCallback(() => setSleeping(false), [])
  const sleep = useCallback(() => setSleeping(true), [])

  useEffect(() => {
    const d = drag.current
    d.wake = wake
    return () => {
      if (d.wake === wake) d.wake = undefined
    }
  }, [drag, wake])

  // Cambiar de vista, de diseño o volver a mostrarse también lo despierta
  useEffect(() => {
    setSleeping(false)
  }, [preset, model, material, finish, colorHex, image, paused])

  return (
    <Canvas
      frameloop={paused || sleeping ? 'never' : 'always'}
      dpr={[1, 2]}
      camera={{ position: [0, 0, 5.25], fov: 28 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.NeutralToneMapping
        gl.toneMappingExposure = 1.0
      }}>
      <Fit onResize={wake} />
      <ambientLight intensity={0.15} />
      <directionalLight position={[2.5, 4, 5]} intensity={0.9} />
      <Environment resolution={512} frames={1}>
        <color attach='background' args={['#7f8682']} />
        {/* Franja principal: es la que se refleja en la espalda en la vista de reverso y la recorre con el balanceo */}
        <Lightformer form='rect' intensity={3.4} position={[3.7, 1.2, 3.3]} rotation-y={Math.PI / 4.3} scale={[0.65, 9, 1]} />
        {/* Caja de luz superior, tiras laterales (los reflejos alargados) y relleno frontal */}
        <Lightformer form='rect' intensity={2.2} position={[0, 5, 1.5]} rotation-x={Math.PI / 2} scale={[9, 4, 1]} />
        <Lightformer form='rect' intensity={3.2} position={[-4.5, 0.8, 1.5]} rotation-y={Math.PI / 2} scale={[1.1, 8, 1]} />
        <Lightformer form='rect' intensity={2.4} position={[4.5, 0.4, 1]} rotation-y={-Math.PI / 2} scale={[1.1, 8, 1]} />
        <Lightformer form='rect' intensity={1.1} position={[0, 0.5, 6]} scale={[7, 5, 1]} />
        <Lightformer form='ring' intensity={1.6} position={[2.5, 2.5, -5]} scale={3} />
        <Lightformer form='rect' intensity={0.6} color='#dff5e6' position={[0, -4, 1]} rotation-x={-Math.PI / 2} scale={[8, 4, 1]} />
      </Environment>
      <CaseModel {...props} sleeping={sleeping} onSleep={sleep} />
      <ContactShadows
        position={[0, -CASE_HEIGHT_UNITS / 2 + 0.01, 0]}
        opacity={0.34}
        scale={4.5}
        blur={2.6}
        far={2.2}
        resolution={512}
        color='#16231b'
      />
    </Canvas>
  )
}
