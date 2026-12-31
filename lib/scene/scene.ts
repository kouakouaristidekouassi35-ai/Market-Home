import { AmbientLight, BufferAttribute, BufferGeometry, DirectionalLight, Group, PMREMGenerator, PerspectiveCamera, PointLight, Points, PointsMaterial, Scene, NeutralToneMapping, WebGLRenderer, Mesh, type Material } from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { food, market, sac, service } from './objets'

type Pose = { p: [number, number, number]; s: number; r: number }
/** Place de chaque ensemble aux quatre étapes : ouverture, Market Place, Mark Food, Service. */
const POSES: Record<'sac' | 'market' | 'food' | 'service', Pose[]> = {
  sac: [{ p: [-0.2, 0.05, -0.9], s: 0.94, r: -0.24 }, { p: [-3.1, 3.6, -7.5], s: 0.8, r: 0.6 }, { p: [3.6, 4.1, -8.5], s: 0.75, r: 1.1 }, { p: [-3.8, 4.2, -8.5], s: 0.75, r: 2.4 }],
  market: [{ p: [-1.36, -1.12, 1.1], s: 0.49, r: 0.25 }, { p: [0, -0.05, 0.6], s: 1, r: 0 }, { p: [-3.4, 3.6, -5], s: 0.45, r: -0.9 }, { p: [3.2, 3.6, -7], s: 0.4, r: -1.6 }],
  food: [{ p: [1.3, -1.12, 1.15], s: 0.52, r: -0.2 }, { p: [3.6, -3.4, -4], s: 0.5, r: 0.9 }, { p: [0, 0, 0.6], s: 1, r: 0 }, { p: [-3.6, 3.4, -5], s: 0.45, r: -0.9 }],
  service: [{ p: [1.92, 0.85, -0.2], s: 0.46, r: -0.3 }, { p: [-3.4, -3.4, -6], s: 0.4, r: 1.2 }, { p: [3.6, -3.4, -4], s: 0.5, r: 0.8 }, { p: [0, 0, 0.6], s: 1, r: 0 }],
}
const LUEURS = [[0.83, 0.98, 0.49], [0.45, 1, 0.75], [1, 0.62, 0.22], [0.3, 1, 0.7]]
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
const mix = (a: number, b: number, t: number) => a + (b - a) * t

export type Options = { mobile: boolean; fixe?: number; /** image fixe : aucune animation */ fige?: boolean }
export function creer(canvas: HTMLCanvasElement, o: Options) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.fige })
  renderer.toneMapping = NeutralToneMapping
  renderer.toneMappingExposure = 1.05
  let dpr = Math.min(devicePixelRatio || 1, o.mobile ? 1.6 : 1.75)
  renderer.setPixelRatio(o.fige ? 2 : dpr)
  const scene = new Scene(), cam = new PerspectiveCamera(30, 1, 0.1, 60)
  const pm = new PMREMGenerator(renderer), env = pm.fromScene(new RoomEnvironment(), 0.03)
  scene.environment = env.texture
  scene.environmentIntensity = 0.38
  const key = new DirectionalLight('#fff4de', 1.9), rim = new DirectionalLight('#7dffc4', 1.5), lueur = new PointLight('#fff', 5, 14)
  key.position.set(-3.5, 5, 6); rim.position.set(4, 2, -5); lueur.position.set(1.5, -2.6, 4.2)
  scene.add(key, rim, lueur, new AmbientLight('#dff3e4', 0.12))
  const monde = new Group(), parts = { sac: sac(), market: market(), food: food(), service: service() }
  monde.add(parts.sac, parts.market, parts.food, parts.service); scene.add(monde)
  // Poussière lumineuse
  const n = o.mobile ? 60 : 140, pos = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) { pos[i * 3] = Math.sin(i * 12.9) * 7; pos[i * 3 + 1] = Math.sin(i * 78.2) * 4.5; pos[i * 3 + 2] = -1 - Math.abs(Math.sin(i * 37.7)) * 6 }
  const pg = new BufferGeometry(); pg.setAttribute('position', new BufferAttribute(pos, 3))
  const dust = new Points(pg, new PointsMaterial({ color: '#eaffd0', size: 0.035, transparent: true, opacity: 0.6, depthWrite: false }))
  if (!o.fige) scene.add(dust)

  let cible = 0, cur = 0, mx = 0, my = 0, cx = 0, cy = 0, raf = 0, last = 0, lent = 0, vues = 0, entree = o.fige ? 1 : 0.82
  const taille = () => {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1, large = w / h > 1
    renderer.setSize(w, h, false)
    cam.aspect = w / h
    // Le sujet tient toujours en entier : à droite sur écran large, dans la moitié haute sur téléphone
    const demi = Math.tan((30 * Math.PI) / 360)
    if (o.fige) { cam.position.z = o.fixe ? 10.4 : 11.6; monde.position.set(0, 0, 0) }
    else if (large) { const z = Math.max(11.5, 6.6 / (demi * cam.aspect * 0.98)); cam.position.z = z; monde.position.set(z * demi * cam.aspect * 0.44, -0.05, 0) }
    else { const z = Math.max(12.5, 2.75 / (demi * cam.aspect)); cam.position.z = z; monde.position.set(0, z * demi * 0.4, 0) }
    cam.updateProjectionMatrix()
  }
  const placer = (t: number) => {
    const i = Math.min(2, Math.floor(cur)), f = ease(Math.min(1, Math.max(0, cur - i)))
    for (const k of Object.keys(parts) as (keyof typeof parts)[]) {
      const a = POSES[k][i], b = POSES[k][i + 1], g = parts[k], e = k === 'sac' ? 1 : entree
      g.position.set(mix(a.p[0], b.p[0], f) * (0.4 + 0.6 * e), mix(a.p[1], b.p[1], f), mix(a.p[2], b.p[2], f))
      g.scale.setScalar(Math.max(0.001, mix(a.s, b.s, f) * (k === 'sac' ? 0.7 + 0.3 * entree : e)))
      g.rotation.y = mix(a.r, b.r, f) + (k === 'sac' ? Math.sin(t * 0.5) * 0.16 + (1 - entree) * -2.4 : Math.sin(t * 0.4) * 0.07)
      g.visible = o.fixe === undefined || o.fixe === 0 || k === (['sac', 'market', 'food', 'service'] as const)[o.fixe]
      if (k !== 'sac') for (const c of g.children) { const u = c.userData; c.position.y = u.y + Math.sin(t * 0.9 + u.d) * 0.07; c.rotation.x = u.rx + Math.sin(t * 0.7 + u.d) * 0.05; c.rotation.z = u.rz + Math.cos(t * 0.6 + u.d) * 0.05 }
      else g.position.y += Math.sin(t * 0.8) * 0.06
    }
    const A = LUEURS[i], B = LUEURS[i + 1]
    lueur.color.setRGB(mix(A[0], B[0], f), mix(A[1], B[1], f), mix(A[2], B[2], f))
    monde.rotation.set(cy * 0.1, cx * 0.2, 0)
    dust.rotation.y = t * 0.02 + cur * 0.25
  }
  const image = (now: number) => {
    raf = requestAnimationFrame(image)
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016)
    // Appareil à la peine : on baisse la définition plutôt que la fluidité
    if (last && ++vues > 12) { lent = lent * 0.92 + (now - last) * 0.08; if (lent > 30 && dpr > 0.9 && vues % 40 === 0) { dpr = Math.max(0.85, dpr - 0.3); renderer.setPixelRatio(dpr); taille() } }
    last = now
    const k = 1 - Math.exp(-dt * 6)
    cur += (cible - cur) * k; cx += (mx - cx) * k * 0.7; cy += (my - cy) * k * 0.7
    entree += (1 - entree) * (1 - Math.exp(-dt * 2.6))
    placer(now / 1000)
    renderer.render(scene, cam)
  }
  taille()
  if (o.fixe !== undefined) cur = cible = o.fixe
  placer(1.2)
  renderer.render(scene, cam)
  return {
    aller: (p: number) => { cible = Math.min(3, Math.max(0, p)) },
    regard: (x: number, y: number) => { mx = x; my = y },
    jouer: (v: boolean) => { cancelAnimationFrame(raf); raf = 0; last = 0; if (v) raf = requestAnimationFrame(image) },
    taille,
    fin: () => { cancelAnimationFrame(raf); scene.traverse((x) => { if (x instanceof Mesh) { x.geometry.dispose(); (x.material as Material).dispose() } }); pg.dispose(); env.dispose(); pm.dispose(); renderer.dispose() },
  }
}
