// Especificaciones 3D de cada modelo de iPhone.
//
// Las fracciones (0..1) están medidas sobre las plantillas del editor
// (public/phone-templates/*.png, 896x1831, vistas desde la espalda): x desde la
// izquierda, y desde arriba. Así la imagen que el cliente acomoda en el editor
// cae exactamente en el mismo sitio sobre la funda 3D.
// Las medidas en mm (alto y grosor) son las oficiales de Apple.

export const TEMPLATE_AR = 896 / 1831

export type CameraLayout =
  | 'triple' // Pro y Pro Max hasta el 16: módulo cuadrado con 3 lentes, flash y LiDAR
  | 'plateau' // 17 Pro y 18 Pro: meseta de cámara de lado a lado
  | 'dual-diagonal' // 13, 14, 15
  | 'dual-vertical' // 11, 12
  | 'pill-dual' // 16 y 17: cápsula vertical con el flash al lado (hueco en L)
  | 'pill-x' // X: cápsula vertical con flash entre lentes

export type Box = [x0: number, y0: number, x1: number, y1: number]

export type ButtonSpec = {
  side: 'L' | 'R'
  y0: number
  y1: number
  kind: 'bump' | 'cutout'
}

// Lente, flash o micrófono que va sobre el cuerpo del teléfono (fuera del módulo).
// x, y en fracciones de la plantilla; d en fracción del ancho.
export type BodyOptic = { x: number; y: number; d: number; kind: 'flash' | 'mic' }

export type CaseSpec = {
  height: number // mm del teléfono
  depth: number // mm del teléfono
  layout: CameraLayout
  hole: Box // hueco de cámara (en 'pill-dual', la columna de la cápsula)
  tab?: { x1: number; y1: number } // 'pill-dual': extensión del hueco hacia el flash
  bodyOptics?: BodyOptic[]
  phoneColor: string // color del cuerpo visible por el hueco
  metal: string // aro de las lentes
  buttons: ButtonSpec[]
}

const X0 = 0.045
const Y0 = 0.022
// El área oscura de la plantilla incluye un margen alrededor del módulo
const MARGIN_X = 0.018
const MARGIN_Y = 0.018 * TEMPLATE_AR

const hole = (x1: number, y1: number): Box => [X0, Y0, x1 - MARGIN_X, y1 - MARGIN_Y]

const LEGACY_BUTTONS: ButtonSpec[] = [
  { side: 'L', y0: 0.155, y1: 0.185, kind: 'cutout' },
  { side: 'L', y0: 0.235, y1: 0.295, kind: 'bump' },
  { side: 'L', y0: 0.315, y1: 0.375, kind: 'bump' },
  { side: 'R', y0: 0.27, y1: 0.37, kind: 'bump' },
]
const ACTION_BUTTONS: ButtonSpec[] = [
  { side: 'L', y0: 0.155, y1: 0.19, kind: 'bump' },
  ...LEGACY_BUTTONS.slice(1),
]
const CAMERA_CONTROL_BUTTONS: ButtonSpec[] = [
  ...ACTION_BUTTONS,
  { side: 'R', y0: 0.62, y1: 0.69, kind: 'cutout' },
]

// iPhone 16 y 17: cápsula de dos lentes y, a su derecha, flash y micrófono.
// El hueco de la funda es una sola pieza en L, igual que en la plantilla.
const PILL_DUAL = {
  layout: 'pill-dual' as const,
  hole: hole(0.285, 0.2485),
  tab: { x1: 0.398 - MARGIN_X, y1: 0.175 - MARGIN_Y },
  bodyOptics: [
    { x: 0.318, y: 0.097, d: 0.056, kind: 'flash' as const },
    { x: 0.318, y: 0.136, d: 0.013, kind: 'mic' as const },
  ],
}

// iPhone 17 Pro / 18 Pro: meseta de aluminio de lado a lado
const PLATEAU = {
  layout: 'plateau' as const,
  hole: [X0, Y0, 1 - X0, 0.27 - MARGIN_Y] as Box,
}

export const CASE_SPECS: Record<string, CaseSpec> = {
  iphonex: {
    height: 143.6, depth: 7.7, layout: 'pill-x', hole: hole(0.25, 0.2239),
    phoneColor: '#d9dadc', metal: '#c9cacd', buttons: LEGACY_BUTTONS,
  },
  iphone11: {
    height: 150.9, depth: 8.3, layout: 'dual-vertical', hole: hole(0.4743, 0.2321),
    phoneColor: '#2a2a2d', metal: '#3a3a3e', buttons: LEGACY_BUTTONS,
  },
  iphone12: {
    height: 146.7, depth: 7.4, layout: 'dual-vertical', hole: hole(0.4788, 0.2343),
    phoneColor: '#ecebe8', metal: '#d4d3d0', buttons: LEGACY_BUTTONS,
  },
  iphone13: {
    height: 146.7, depth: 7.65, layout: 'dual-diagonal', hole: hole(0.49, 0.2398),
    phoneColor: '#e6e0d6', metal: '#d6cfc3', buttons: LEGACY_BUTTONS,
  },
  iphone13pro: {
    height: 146.7, depth: 7.65, layout: 'triple', hole: hole(0.5212, 0.2551),
    phoneColor: '#9fb3c8', metal: '#a9bccf', buttons: LEGACY_BUTTONS,
  },
  iphone13promax: {
    height: 160.8, depth: 7.65, layout: 'triple', hole: hole(0.4944, 0.2419),
    phoneColor: '#4a4b4f', metal: '#5a5b60', buttons: LEGACY_BUTTONS,
  },
  iphone14: {
    height: 146.7, depth: 7.8, layout: 'dual-diagonal', hole: hole(0.51, 0.2496),
    phoneColor: '#2e3440', metal: '#3b4250', buttons: LEGACY_BUTTONS,
  },
  iphone14pro: {
    height: 147.5, depth: 7.85, layout: 'triple', hole: hole(0.5435, 0.266),
    phoneColor: '#4b4552', metal: '#5c5563', buttons: LEGACY_BUTTONS,
  },
  iphone14promax: {
    height: 160.7, depth: 7.85, layout: 'triple', hole: hole(0.51, 0.2496),
    phoneColor: '#3b3a3f', metal: '#4b4a50', buttons: LEGACY_BUTTONS,
  },
  iphone15: {
    height: 147.6, depth: 7.8, layout: 'dual-diagonal', hole: hole(0.5212, 0.2551),
    phoneColor: '#ead8d6', metal: '#dcc6c3', buttons: LEGACY_BUTTONS,
  },
  iphone15pro: {
    height: 146.6, depth: 8.25, layout: 'triple', hole: hole(0.5502, 0.2693),
    phoneColor: '#8f8a83', metal: '#a29d95', buttons: ACTION_BUTTONS,
  },
  iphone15promax: {
    height: 159.9, depth: 8.25, layout: 'triple', hole: hole(0.5167, 0.2529),
    phoneColor: '#8f8a83', metal: '#a29d95', buttons: ACTION_BUTTONS,
  },
  iphone16: {
    height: 147.6, depth: 7.8, ...PILL_DUAL,
    phoneColor: '#3c4a5c', metal: '#55657a', buttons: CAMERA_CONTROL_BUTTONS,
  },
  iphone16pro: {
    height: 149.6, depth: 8.25, layout: 'triple', hole: hole(0.5569, 0.2725),
    phoneColor: '#a7a39d', metal: '#b5b1aa', buttons: CAMERA_CONTROL_BUTTONS,
  },
  iphone16promax: {
    height: 163, depth: 8.25, layout: 'triple', hole: hole(0.5212, 0.2551),
    phoneColor: '#3d3d40', metal: '#4d4d51', buttons: CAMERA_CONTROL_BUTTONS,
  },
  iphone17: {
    height: 149.6, depth: 7.95, ...PILL_DUAL,
    phoneColor: '#9aa79c', metal: '#7f8c82', buttons: CAMERA_CONTROL_BUTTONS,
  },
  iphone17pro: {
    height: 150.0, depth: 8.75, ...PLATEAU,
    phoneColor: '#c8cacd', metal: '#9a9da2', buttons: CAMERA_CONTROL_BUTTONS,
  },
  iphone17promax: {
    height: 163.4, depth: 8.75, ...PLATEAU,
    phoneColor: '#2f3b52', metal: '#46536c', buttons: CAMERA_CONTROL_BUTTONS,
  },
  iphone18pro: {
    height: 150.0, depth: 8.75, ...PLATEAU,
    phoneColor: '#b9b4ad', metal: '#8f8b85', buttons: CAMERA_CONTROL_BUTTONS,
  },
  iphone18promax: {
    height: 163.4, depth: 8.75, ...PLATEAU,
    phoneColor: '#3a3b3f', metal: '#55565b', buttons: CAMERA_CONTROL_BUTTONS,
  },
}

export function getCaseSpec(model: string | null | undefined): CaseSpec {
  return CASE_SPECS[model ?? ''] ?? CASE_SPECS.iphone16pro
}

// Posiciones de las lentes dentro del módulo (u, v de 0 a 1 desde arriba a la izquierda);
// d = diámetro relativo al lado menor del módulo.
export type Optic = { u: number; v: number; d: number; kind: 'lens' | 'flash' | 'lidar' | 'mic' }

export const OPTICS: Record<CameraLayout, Optic[]> = {
  triple: [
    { u: 0.265, v: 0.255, d: 0.37, kind: 'lens' },
    { u: 0.265, v: 0.745, d: 0.37, kind: 'lens' },
    { u: 0.735, v: 0.5, d: 0.37, kind: 'lens' },
    { u: 0.735, v: 0.19, d: 0.13, kind: 'flash' },
    { u: 0.735, v: 0.81, d: 0.14, kind: 'lidar' },
    { u: 0.86, v: 0.655, d: 0.03, kind: 'mic' },
  ],
  // Coinciden con la plantilla 2D generada para estos modelos
  plateau: [
    { u: 0.128, v: 0.233, d: 0.372, kind: 'lens' },
    { u: 0.128, v: 0.754, d: 0.372, kind: 'lens' },
    { u: 0.392, v: 0.493, d: 0.372, kind: 'lens' },
    { u: 0.808, v: 0.233, d: 0.137, kind: 'flash' },
    { u: 0.808, v: 0.752, d: 0.161, kind: 'lidar' },
    { u: 0.936, v: 0.493, d: 0.03, kind: 'mic' },
  ],
  'dual-diagonal': [
    { u: 0.28, v: 0.28, d: 0.4, kind: 'lens' },
    { u: 0.72, v: 0.72, d: 0.4, kind: 'lens' },
    { u: 0.74, v: 0.26, d: 0.15, kind: 'flash' },
    { u: 0.27, v: 0.75, d: 0.035, kind: 'mic' },
  ],
  'dual-vertical': [
    { u: 0.28, v: 0.27, d: 0.4, kind: 'lens' },
    { u: 0.28, v: 0.73, d: 0.4, kind: 'lens' },
    { u: 0.74, v: 0.27, d: 0.15, kind: 'flash' },
    { u: 0.74, v: 0.5, d: 0.035, kind: 'mic' },
  ],
  'pill-dual': [
    { u: 0.5, v: 0.25, d: 0.8, kind: 'lens' },
    { u: 0.5, v: 0.75, d: 0.8, kind: 'lens' },
  ],
  'pill-x': [
    { u: 0.5, v: 0.21, d: 0.8, kind: 'lens' },
    { u: 0.5, v: 0.79, d: 0.8, kind: 'lens' },
    { u: 0.5, v: 0.5, d: 0.32, kind: 'flash' },
  ],
}

// Modelos con Dynamic Island (para la pantalla de bloqueo del frente)
export const HAS_DYNAMIC_ISLAND = /iphone(14pro|15|16|17|18)/
