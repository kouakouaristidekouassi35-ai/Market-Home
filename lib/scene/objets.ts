import {
  BufferGeometry, CapsuleGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, Group, IcosahedronGeometry,
  InstancedMesh, LatheGeometry, Material, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

/** Objets des trois univers, entièrement construits en code : aucun modèle à télécharger. */
const laque = (color: string, o: object = {}) => new MeshPhysicalMaterial({ color, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12, ...o })
const mat = (color: string, roughness = 0.7, o: object = {}) => new MeshStandardMaterial({ color, roughness, ...o })
export const verre = (color: string, opacity = 0.32) => new MeshPhysicalMaterial({ color, roughness: 0.06, metalness: 0, clearcoat: 1, transparent: true, opacity, side: DoubleSide, depthWrite: false, envMapIntensity: 1.8 })
const add = (g: Object3D, geo: BufferGeometry, m: Material, p: [number, number, number] = [0, 0, 0], r: [number, number, number] = [0, 0, 0], s: number | [number, number, number] = 1) => {
  const x = new Mesh(geo, m)
  x.position.set(...p); x.rotation.set(...r)
  if (typeof s === 'number') x.scale.setScalar(s); else x.scale.set(...s)
  g.add(x)
  return x
}
/** Objet flottant : `v` et `d` règlent son balancement. */
const pose = (g: Group, o: Object3D, p: [number, number, number], r: [number, number, number], s: number, d: number) => {
  o.position.set(...p); o.rotation.set(...r); o.scale.setScalar(s)
  o.userData = { y: p[1], rx: r[0], rz: r[2], d }
  g.add(o)
}

/** Le logo en volume : le sac et ses deux anses en M. */
export function sac() {
  const g = new Group(), k = 1 / 180, X = (x: number) => (x - 268) * k, Y = (y: number) => (300 - y) * k
  const s = new Shape()
  s.moveTo(X(76), Y(182)); s.bezierCurveTo(X(40), Y(182), X(26), Y(205), X(21), Y(236)); s.lineTo(X(1), Y(388))
  s.bezierCurveTo(X(-5), Y(445), X(25), Y(484), X(82), Y(484)); s.lineTo(X(454), Y(484)); s.bezierCurveTo(X(511), Y(484), X(541), Y(445), X(535), Y(388))
  s.lineTo(X(515), Y(236)); s.bezierCurveTo(X(510), Y(205), X(496), Y(182), X(460), Y(182)); s.closePath()
  const geo = new ExtrudeGeometry(s, { depth: 0.62, bevelEnabled: true, bevelSize: 0.13, bevelThickness: 0.16, bevelSegments: 8, curveSegments: 20 })
  geo.translate(0, 0, -0.31)
  add(g, geo, laque('#0a8f5b', { roughness: 0.24 }))
  for (const cx of [191, 345]) {
    const pts = [new Vector3(X(cx - 75.5), Y(215), 0)]
    for (let i = 0; i <= 14; i++) { const a = Math.PI - (Math.PI * i) / 14; pts.push(new Vector3(X(cx + Math.cos(a) * 75.5), Y(104.5 - Math.sin(a) * 75.5), 0)) }
    pts.push(new Vector3(X(cx + 75.5), Y(215), 0))
    add(g, new TubeGeometry(new CatmullRomCurve3(pts), 60, 0.155, 16), laque('#eef7ec', { roughness: 0.22 }))
  }
  // Surpiqûre et bouton-pression : de la matière sans surcharger
  add(g, new RoundedBoxGeometry(2.5, 0.05, 0.03, 3, 0.012), laque('#7dffc4', { emissive: '#14b87a', emissiveIntensity: 0.3 }), [0, 0.42, 0.475])
  add(g, new CylinderGeometry(0.13, 0.13, 0.08, 32), laque('#d3fb7d', { metalness: 0.3 }), [0, 0.42, 0.5], [Math.PI / 2, 0, 0])
  return g
}

function colis() {
  const g = new Group()
  add(g, new RoundedBoxGeometry(1.5, 1.15, 1.25, 5, 0.09), mat('#d9b98c', 0.78))
  const r = laque('#0f9a66')
  add(g, new RoundedBoxGeometry(0.24, 1.18, 1.29, 3, 0.03), r); add(g, new RoundedBoxGeometry(1.54, 1.18, 0.24, 3, 0.03), r)
  for (const z of [-1, 1]) add(g, new TorusGeometry(0.2, 0.07, 12, 32), r, [z * 0.2, 0.72, 0], [0.5, 0, z * -0.6], [1.15, 0.8, 1])
  add(g, new SphereGeometry(0.1, 16, 16), r, [0, 0.64, 0])
  return g
}
function ananas() {
  const g = new Group(), n = 150, peau = new InstancedMesh(new ConeGeometry(0.1, 0.13, 4), mat('#e39a2b', 0.55), n), o = new Object3D()
  add(g, new SphereGeometry(0.52, 32, 24), mat('#b86f16', 0.7), [0, 0, 0], [0, 0, 0], [1, 1.32, 1])
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996
    o.position.set(Math.cos(a) * r * 0.54, y * 0.71, Math.sin(a) * r * 0.54); o.lookAt(o.position.clone().multiplyScalar(2)); o.rotateX(Math.PI / 2); o.updateMatrix(); peau.setMatrixAt(i, o.matrix)
  }
  g.add(peau)
  const f = mat('#1c8a4f', 0.5)
  for (let i = 0; i < 20; i++) { const a = i * 2.39996, t = i / 20; add(g, new ConeGeometry(0.085, 0.75 - t * 0.18, 5), f, [Math.cos(a) * 0.16 * (1 - t * 0.7), 0.9 + t * 0.28, Math.sin(a) * 0.16 * (1 - t * 0.7)], [Math.sin(a) * (0.75 - t * 0.6), 0, -Math.cos(a) * (0.75 - t * 0.6)], [1, 1, 0.45]) }
  return g
}
function bouteille(jus: string) {
  const g = new Group(), pts = [[0, 0], [0.33, 0], [0.38, 0.06], [0.38, 0.95], [0.32, 1.12], [0.15, 1.34], [0.14, 1.58], [0.17, 1.6]].map(([x, y]) => new Vector2(x, y))
  add(g, new LatheGeometry(pts, 40), verre('#e8fff4', 0.34), [0, -0.8, 0])
  add(g, new CylinderGeometry(0.33, 0.33, 0.92, 40), laque(jus, { roughness: 0.15 }), [0, -0.3, 0])
  add(g, new CylinderGeometry(0.345, 0.345, 0.42, 40, 1, true), mat('#f4f8ef', 0.6, { side: DoubleSide }), [0, -0.3, 0], [0, 0, 0], 1.12)
  add(g, new CylinderGeometry(0.19, 0.19, 0.18, 24), laque('#0f9a66'), [0, 0.86, 0])
  return g
}
function mangue() {
  const g = new Group(), geo = new SphereGeometry(0.5, 48, 36), v = new Vector3(), c = new Color(), jaune = new Color('#ffb31f'), rouge = new Color('#e0402a'), vert = new Color('#8fb52e'), col: number[] = []
  for (let i = 0; i < geo.attributes.position.count; i++) { v.fromBufferAttribute(geo.attributes.position, i); c.copy(jaune).lerp(rouge, Math.min(1, Math.max(0, v.x * 1.7 + v.y * 0.5 + 0.15))).lerp(vert, Math.max(0, v.y * 1.6 - 0.45) * (v.x < 0.1 ? 1 : 0.2)); col.push(c.r, c.g, c.b) }
  geo.setAttribute('color', new Float32BufferAttribute(col, 3))
  add(g, geo, new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.2 }), [0, 0, 0], [0, 0, 0.35], [1.18, 0.94, 0.88])
  add(g, new CylinderGeometry(0.03, 0.04, 0.2, 8), mat('#5a3a1a'), [-0.12, 0.52, 0], [0, 0, 0.3])
  add(g, new SphereGeometry(0.3, 16, 12), mat('#1c8a4f', 0.45), [0.2, 0.62, 0], [0.3, 0, 0.4], [1, 0.08, 0.42])
  return g
}
function telephone(ecran: string, barres: string) {
  const g = new Group()
  add(g, new RoundedBoxGeometry(0.92, 1.86, 0.12, 6, 0.06), laque('#0b2a1f', { metalness: 0.6 }))
  add(g, new RoundedBoxGeometry(0.82, 1.74, 0.02, 4, 0.01), laque(ecran, { emissive: ecran, emissiveIntensity: 0.25 }), [0, 0, 0.062])
  const b = laque(barres, { emissive: barres, emissiveIntensity: 0.35 }), w = laque('#f1f6ee')
  add(g, new RoundedBoxGeometry(0.66, 0.5, 0.05, 4, 0.02), b, [0, 0.48, 0.11])
  for (const [x, y] of [[-0.18, -0.05], [0.18, -0.05], [-0.18, -0.45], [0.18, -0.45]]) add(g, new RoundedBoxGeometry(0.3, 0.33, 0.05, 4, 0.02), w, [x, y, 0.1])
  return g
}

export function market() {
  const g = new Group()
  pose(g, colis(), [0.05, -0.45, 0.35], [0.12, -0.55, 0.02], 1.05, 0)
  pose(g, ananas(), [-1.35, 0.25, -0.1], [0.1, 0.2, 0.22], 0.98, 1.4)
  pose(g, bouteille('#8f1235'), [1.42, 0.12, -0.1], [0.05, 0, -0.16], 1.02, 2.6)
  pose(g, mangue(), [1.02, -1.02, 1.0], [0.1, 0.5, 0], 0.72, 3.4)
  pose(g, telephone('#0f7a52', '#d3fb7d'), [0.25, 1.12, -0.75], [-0.08, -0.35, 0.12], 0.84, 4.6)
  return g
}

function bol() {
  const g = new Group(), pts = [[0, 0], [0.5, 0], [0.52, 0.08], [0.95, 0.38], [1.24, 0.86], [1.18, 0.88], [0.9, 0.46], [0, 0.3]].map(([x, y]) => new Vector2(x, y))
  add(g, new LatheGeometry(pts, 56), laque('#0f4a35', { roughness: 0.32, side: DoubleSide }), [0, -0.6, 0])
  add(g, new TorusGeometry(1.21, 0.035, 12, 72), laque('#ffc46b', { metalness: 0.5, roughness: 0.25 }), [0, 0.28, 0], [Math.PI / 2, 0, 0])
  // Attiéké : une semoule en grains, plus dense au centre
  add(g, new SphereGeometry(1.08, 40, 20), mat('#f0dda6', 0.95), [0, 0.02, 0], [0, 0, 0], [1, 0.42, 1])
  const n = 620, grains = new InstancedMesh(new SphereGeometry(0.048, 6, 5), mat('#fbeec4', 0.9), n), o = new Object3D()
  for (let i = 0; i < n; i++) { const r = Math.sqrt((i + 0.5) / n) * 1.07, a = i * 2.39996; o.position.set(Math.cos(a) * r, 0.03 + Math.sqrt(Math.max(0, 1.17 - r * r)) * 0.42 + Math.sin(i * 7.1) * 0.018, Math.sin(a) * r); o.scale.setScalar(0.75 + ((i * 37) % 50) / 80); o.updateMatrix(); grains.setMatrixAt(i, o.matrix) }
  g.add(grains)
  // Alloco, tomate, oignon, piment
  const al = laque('#e07a16', { roughness: 0.42, clearcoat: 0.6 }), bord = mat('#8f3f08', 0.5)
  for (const [x, z, y, a, b] of [[-0.6, 0.35, 0.42, 0.7, 0.2], [-0.35, 0.62, 0.42, 0.9, -0.4], [-0.78, 0, 0.42, 0.35, 0.9], [-0.42, 0.18, 0.54, 0.4, 0.1]]) { const t = new Group(); add(t, new CylinderGeometry(0.21, 0.21, 0.11, 28), al, [0, 0, 0], [0, 0, 0], [1.3, 1, 0.95]); add(t, new TorusGeometry(0.21, 0.03, 8, 28), bord, [0, 0, 0], [Math.PI / 2, 0, 0], [1.3, 0.95, 1]); t.position.set(x, y, z); t.rotation.set(a, b, 0.15); g.add(t) }
  const to = laque('#d8351f')
  for (const [x, z] of [[0.55, 0.55], [0.8, 0.22], [0.42, 0.78]]) add(g, new SphereGeometry(0.17, 20, 14, 0, Math.PI), to, [x, 0.4, z], [-0.9, x, 0.2])
  for (const [x, z, s] of [[0.15, 0.7, 0.2], [0.2, 0.5, 0.15]]) add(g, new TorusGeometry(s, 0.025, 8, 28), laque('#f3dcea'), [x, 0.5, z], [1.1, 0.2, 0])
  return g
}
function brochette() {
  const g = new Group(), v = laque('#7a3413', { roughness: 0.5, clearcoat: 0.7 }), p = laque('#1c9a54'), r = laque('#d8351f'), o = laque('#f3dcea')
  add(g, new CylinderGeometry(0.025, 0.025, 2.7, 8), mat('#d9b98c'), [0, 0, 0])
  const parts: [Material, number][] = [[v, 0.3], [p, 0.12], [v, 0.3], [o, 0.12], [v, 0.3], [r, 0.12], [v, 0.3]]
  let y = -0.85
  for (const [i, [m, h]] of parts.entries()) { y += h / 2 + 0.02; add(g, new RoundedBoxGeometry(h > 0.2 ? 0.38 : 0.42, h, h > 0.2 ? 0.36 : 0.4, 4, 0.05), m, [0, y, 0], [0, i * 0.7, 0]); y += h / 2 }
  return g
}
function piment(c: string) {
  const g = new Group(), pts = Array.from({ length: 9 }, (_, i) => new Vector3(Math.sin(i / 8 * 1.6) * 0.32, -i * 0.14, 0)), geo = new TubeGeometry(new CatmullRomCurve3(pts), 40, 0.15, 16), pos = geo.attributes.position, v = new Vector3()
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); const t = Math.min(1, Math.max(0, -v.y / 1.12)), cx = Math.sin(t * 1.6) * 0.32, k = Math.sqrt(Math.max(0.0004, 1 - t ** 2.2)); pos.setXYZ(i, cx + (v.x - cx) * k, v.y, v.z * k) }
  geo.computeVertexNormals()
  add(g, geo, laque(c, { roughness: 0.18 })); add(g, new SphereGeometry(0.16, 16, 10), mat('#1c8a4f', 0.5), [0, 0.02, 0], [0, 0, 0], [1, 0.5, 1]); add(g, new CylinderGeometry(0.03, 0.045, 0.3, 8), mat('#1c8a4f', 0.5), [-0.04, 0.17, 0], [0, 0, 0.35])
  return g
}
export function food() {
  const g = new Group()
  pose(g, bol(), [0, -0.5, 0], [0.42, -0.2, 0], 1.12, 0)
  pose(g, brochette(), [1.5, 0.72, -0.35], [0.1, 0, -0.62], 0.88, 1.7)
  pose(g, piment('#e02e1a'), [-1.55, 0.95, 0.25], [0, 0.4, 0.75], 0.88, 2.8)
  pose(g, piment('#ffb02e'), [-1.08, 1.32, -0.35], [0, 0.2, 0.2], 0.66, 3.9)
  pose(g, bouteille('#ff9a3d'), [0.3, 1.32, -0.95], [0.05, 0, 0.12], 0.72, 5)
  return g
}

function fenetre() {
  const g = new Group(), li = laque('#7dffc4', { emissive: '#29d796', emissiveIntensity: 0.55 }), b = laque('#eafff4', { emissive: '#bff0d3', emissiveIntensity: 0.18 })
  add(g, new RoundedBoxGeometry(2.9, 1.95, 0.1, 6, 0.05), laque('#11543d', { metalness: 0.15, roughness: 0.22 }))
  add(g, new RoundedBoxGeometry(2.9, 0.3, 0.05, 4, 0.02), laque('#1d8a62'), [0, 0.82, 0.07])
  for (const [i, c] of ['#ff7a5c', '#ffc46b', '#7dffc4'].entries()) add(g, new SphereGeometry(0.055, 16, 12), laque(c, { emissive: c, emissiveIntensity: 0.3 }), [-1.28 + i * 0.19, 0.82, 0.12])
  add(g, new RoundedBoxGeometry(1.15, 0.2, 0.07, 4, 0.03), b, [-0.68, 0.42, 0.14]); add(g, new RoundedBoxGeometry(0.85, 0.1, 0.05, 3, 0.02), laque('#4a9a7c'), [-0.83, 0.18, 0.12]); add(g, new RoundedBoxGeometry(1, 0.1, 0.05, 3, 0.02), laque('#4a9a7c'), [-0.75, 0.02, 0.12]); add(g, new RoundedBoxGeometry(0.6, 0.23, 0.1, 5, 0.05), li, [-0.95, -0.27, 0.16])
  // Histogramme en relief
  for (const [i, h] of [0.35, 0.62, 0.48, 0.92].entries()) add(g, new RoundedBoxGeometry(0.19, h, 0.19, 4, 0.03), i === 3 ? li : laque('#1f9d70'), [0.38 + i * 0.26, -0.55 + h / 2, 0.2])
  for (const x of [-1.05, -0.35]) add(g, new RoundedBoxGeometry(0.6, 0.24, 0.05, 4, 0.02), laque('#1d8a62'), [x, -0.7, 0.12])
  return g
}
function curseur() {
  const s = new Shape(); s.moveTo(0, 0); s.lineTo(0, -1.05); s.lineTo(0.25, -0.82); s.lineTo(0.42, -1.2); s.lineTo(0.61, -1.11); s.lineTo(0.45, -0.75); s.lineTo(0.78, -0.72); s.closePath()
  const g = new Group(); add(g, new ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 5 }), laque('#f4fff9')); return g
}
function chevrons() {
  const g = new Group(), m = laque('#d3fb7d', { emissive: '#8fe07a', emissiveIntensity: 0.45 })
  const l = (x: number, y: number, a: number, h: number) => add(g, new CapsuleGeometry(0.075, h, 8, 16), m, [x, y, 0], [0, 0, a])
  l(-0.5, 0.17, -0.85, 0.36); l(-0.5, -0.17, 0.85, 0.36); l(0.5, 0.17, 0.85, 0.36); l(0.5, -0.17, -0.85, 0.36); l(0, 0, -0.32, 0.78)
  return g
}
function noyau() {
  const g = new Group()
  add(g, new IcosahedronGeometry(0.34, 1), laque('#7dffc4', { emissive: '#29d796', emissiveIntensity: 0.6, flatShading: true }))
  add(g, new IcosahedronGeometry(0.62, 0), verre('#7dffc4', 0.2))
  const fil = new Mesh(new IcosahedronGeometry(0.63, 0), new MeshStandardMaterial({ color: '#bfffe2', emissive: '#7dffc4', emissiveIntensity: 0.7, wireframe: true })); g.add(fil)
  return g
}
export function service() {
  const g = new Group()
  pose(g, fenetre(), [-0.05, -0.05, 0], [0.04, -0.34, 0.03], 1.08, 0)
  pose(g, telephone('#0a5a40', '#7dffc4'), [1.55, -0.52, 0.75], [0, -0.45, -0.1], 0.84, 1.5)
  pose(g, chevrons(), [-1.35, 1.32, 0.35], [0.1, 0.35, 0.1], 0.86, 2.7)
  pose(g, noyau(), [1.42, 1.3, -0.1], [0.3, 0.3, 0], 0.82, 3.6)
  pose(g, curseur(), [-0.62, -0.5, 1.02], [0, -0.2, 0.1], 0.66, 4.8)
  return g
}

