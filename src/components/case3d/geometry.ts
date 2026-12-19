// Geometría pura de la funda (sin React): polígonos redondeados, el hueco de cámara
// de cada modelo y los parámetros por material. Se usa en el visor 3D y en las
// pruebas que verifican que ningún hueco se cruce con el borde de la funda.

import * as THREE from 'three'
import type { CaseSpec } from './specs'

export type CaseMaterialKind = 'silicone' | 'polycarbonate'

export type Params = {
  wall: number
  back: number
  lip: number
  bevelT: number
  bevelS: number
  seg: number
  ringW: number
  ringH: number
  ringBevel: number
  bump: number
}

export const PARAMS: Record<CaseMaterialKind, Params> = {
  silicone: { wall: 1.7, back: 1.5, lip: 1.2, bevelT: 2.1, bevelS: 1.55, seg: 10, ringW: 1.6, ringH: 1.75, ringBevel: 0.55, bump: 0.75 },
  polycarbonate: { wall: 1.15, back: 1.1, lip: 0.8, bevelT: 0.95, bevelS: 0.8, seg: 6, ringW: 1.25, ringH: 2.0, ringBevel: 0.3, bump: 0.55 },
}

// ---- Polígonos con esquinas redondeadas (huecos rectos, cápsula, en L o de lado a lado)

export type Pt = [number, number]
// Vértices en sentido antihorario (y hacia arriba) y radio de cada esquina
export type Poly = { pts: Pt[]; r: number[] }

export const rectPoly = (x: number, y: number, w: number, h: number, r: number): Poly => ({
  pts: [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ],
  r: [r, r, r, r],
})

const unit = (a: Pt, b: Pt): Pt => {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const l = Math.hypot(dx, dy) || 1
  return [dx / l, dy / l]
}

// Desplaza un polígono de lados rectos hacia afuera (d > 0) o hacia adentro (d < 0)
export function offsetPoly(p: Poly, d: number): Poly {
  const n = p.pts.length
  const pts: Pt[] = []
  const r: number[] = []
  for (let i = 0; i < n; i++) {
    const prev = p.pts[(i - 1 + n) % n]
    const cur = p.pts[i]
    const next = p.pts[(i + 1) % n]
    const din = unit(prev, cur)
    const dout = unit(cur, next)
    const nin: Pt = [din[1], -din[0]]
    const nout: Pt = [dout[1], -dout[0]]
    pts.push([cur[0] + d * (nin[0] + nout[0]), cur[1] + d * (nin[1] + nout[1])])
    const convex = din[0] * dout[1] - din[1] * dout[0] > 0
    r.push(Math.max(0.15, convex ? p.r[i] + d : p.r[i] - d))
  }
  return { pts, r }
}

// squircle: curvatura continua como las esquinas del iPhone; si no, arco circular
export function tracePoly(path: THREE.Path, p: Poly, squircle = false) {
  const n = p.pts.length
  const f = squircle ? 1.22 : 1
  const cf = squircle ? 0.36 : 0.4477
  const len = (i: number) => {
    const a = p.pts[i]
    const b = p.pts[(i + 1) % n]
    return Math.hypot(b[0] - a[0], b[1] - a[1])
  }
  const ext = p.r.map((r) => r * f)
  const e = ext.map((ei, i) => {
    const ip = (i - 1 + n) % n
    const inx = (i + 1) % n
    return Math.min(ei, (len(ip) * ei) / (ext[ip] + ei || 1), (len(i) * ei) / (ei + ext[inx] || 1))
  })
  let first: Pt | null = null
  for (let i = 0; i < n; i++) {
    const v = p.pts[i]
    const din = unit(p.pts[(i - 1 + n) % n], v)
    const dout = unit(v, p.pts[(i + 1) % n])
    const a: Pt = [v[0] - din[0] * e[i], v[1] - din[1] * e[i]]
    const b: Pt = [v[0] + dout[0] * e[i], v[1] + dout[1] * e[i]]
    if (!first) {
      first = a
      path.moveTo(a[0], a[1])
    } else path.lineTo(a[0], a[1])
    path.bezierCurveTo(
      v[0] - din[0] * e[i] * cf,
      v[1] - din[1] * e[i] * cf,
      v[0] + dout[0] * e[i] * cf,
      v[1] + dout[1] * e[i] * cf,
      b[0],
      b[1]
    )
  }
  if (first) path.lineTo(first[0], first[1])
}

export function shapeFromPoly(p: Poly, squircle = false) {
  const s = new THREE.Shape()
  tracePoly(s, p, squircle)
  return s
}
export function pathFromPoly(p: Poly) {
  const s = new THREE.Path()
  tracePoly(s, p)
  return s
}

export type Rect = { x: number; y: number; w: number; h: number }

// Hueco de cámara en mm (centro de la funda en 0,0; y hacia arriba) y el módulo de lentes dentro
export type CameraGeometry = {
  hole: Poly
  island: Rect
  islandR: number
  // Desplazamiento (mm) aplicado al módulo para alejarlo del borde de la funda;
  // el flash y el micrófono que van sobre el cuerpo se mueven igual
  shift: { x: number; y: number }
}

// Hueco de cámara en mm (centro de la funda en 0,0; y hacia arriba) y el módulo de lentes.
// `away` aleja el módulo de las esquinas superiores (mm) sin cambiar su tamaño.
export function cameraGeometry(spec: CaseSpec, W: number, H: number, away = 0): CameraGeometry {
  const fx = (f: number) => (f - 0.5) * W
  const fy = (f: number) => (0.5 - f) * H
  const [b0, b1, b2, b3] = spec.hole
  const plateau = spec.layout === 'plateau'
  // La meseta va de lado a lado: se angosta igual por ambos lados; el resto se desplaza
  const x0 = fx(b0) + away
  const x1 = fx(b2) + (plateau ? -away : away)
  const yTop = fy(b1) - away
  const yBot = fy(b3) - away
  const shift = { x: plateau ? 0 : away, y: -away }
  const w = x1 - x0
  const h = yTop - yBot
  const inset = 0.016 * W

  if (spec.layout === 'pill-dual' && spec.tab) {
    const x2 = fx(spec.tab.x1) + away
    const yTab = fy(spec.tab.y1) - away
    const tabW = x2 - x1
    const tabH = yTop - yTab
    const hole: Poly = {
      pts: [
        [x0, yBot],
        [x1, yBot],
        [x1, yTab],
        [x2, yTab],
        [x2, yTop],
        [x0, yTop],
      ],
      r: [w / 2, w / 2, 1.2, Math.min(tabW, tabH) * 0.85, Math.min(tabW, tabH) * 0.55, w / 2],
    }
    const island: Rect = { x: x0 + inset, y: yBot + inset, w: w - 2 * inset, h: h - 2 * inset }
    return { hole, island, islandR: island.w / 2, shift }
  }

  const pill = spec.layout === 'pill-x'
  const r = pill ? Math.min(w, h) / 2 : Math.min(w, h) * (plateau ? 0.2 : 0.23)
  const island: Rect = { x: x0 + inset, y: yBot + inset, w: w - 2 * inset, h: h - 2 * inset }
  return { hole: rectPoly(x0, yBot, w, h, r), island, islandR: Math.max(0.1, r - inset), shift }
}

// ---- Separación segura entre el hueco y el borde de la funda

function samplePoly(p: Poly, squircle = false): Pt[] {
  const path = new THREE.Path()
  tracePoly(path, p, squircle)
  return path.getPoints(24).map((v) => [v.x, v.y] as Pt)
}

function insidePolygon(pt: Pt, poly: Pt[]) {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    if (yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c
  }
  return c
}

function segmentDistance(p: Pt, a: Pt, b: Pt) {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)
}

// Margen mínimo (mm) de un contorno dentro de otro; negativo si se sale
export function contourClearance(inner: Pt[], outer: Pt[]) {
  let m = Infinity
  for (const p of inner) {
    let d = Infinity
    for (let i = 0; i < outer.length; i++) {
      d = Math.min(d, segmentDistance(p, outer[i], outer[(i + 1) % outer.length]))
    }
    m = Math.min(m, insidePolygon(p, outer) ? d : -d)
  }
  return m
}

export const MIN_HOLE_CLEARANCE = 0.4
export const MIN_RING_CLEARANCE = 0.3

// En la cara superior el bisel achica el borde de la funda y agranda el hueco: si se tocan,
// la malla se rompe (se cuelan pedazos de la foto). Se aleja el módulo de las esquinas
// lo justo para que el hueco y su aro queden siempre dentro, con margen.
export function safeCameraGeometry(spec: CaseSpec, W: number, H: number, R: number, P: Params) {
  const outerTop = samplePoly(offsetPoly(rectPoly(-W / 2, -H / 2, W, H, R), -P.bevelS), true)
  const fits = (cam: CameraGeometry) =>
    contourClearance(samplePoly(offsetPoly(cam.hole, P.bevelS)), outerTop) >= MIN_HOLE_CLEARANCE &&
    contourClearance(samplePoly(offsetPoly(cam.hole, P.ringW)), outerTop) >= MIN_RING_CLEARANCE
  for (let away = 0; away <= 3; away += 0.25) {
    const cam = cameraGeometry(spec, W, H, away)
    if (fits(cam)) return cam
  }
  return cameraGeometry(spec, W, H, 3)
}
