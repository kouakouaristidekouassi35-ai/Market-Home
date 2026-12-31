// Démonstration à ouvrir dans un artefact : le vrai rendu du site (npm start sur le port 3000), sans serveur ni compte.
// Usage : node demo/construire.mjs <dossier de sortie>
import { chromium } from '@playwright/test'
import { build } from 'esbuild'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ICI = dirname(fileURLToPath(import.meta.url)), OUT = process.argv[2], U = 'http://localhost:3000'
for (const d of ['', '/img']) mkdirSync(OUT + d, { recursive: true })
export const nom = (h) => (h === '/' ? 'accueil' : h.slice(1).replace(/[^a-zA-Z0-9]+/g, '-').replace(/-$/, ''))
const garde = (h) => /^\/($|supermarket|boutiques|food|services|promotions|devenir-partenaire)/.test(h) && !/page=|prestation=/.test(h)
const court = (h) => (/&cat=/.test(h) ? h.replace(/\?.*cat=/, '?cat=') : h) // une seule facette à la fois
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH }), ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' })
await ctx.addInitScript(() => localStorage.setItem('mh_intro', '1'))
const file = ['/', '/supermarket', '/food', '/services', '/boutiques', '/promotions', ...['prix', 'prix-desc', 'nouveau', 'nom'].map((t) => `/supermarket?tri=${t}`), ...['prix', 'prix-desc', 'rapide'].map((t) => `/food?tri=${t}`)]
const vus = new Set(file), pages = {}, images = new Map(); let css, classe, encours = 0
async function une(p, path) {
  await p.goto(U + path); await p.waitForTimeout(200)
  // Le prix dépend du format choisi : on garde l'état du formulaire pour chacun
  const formats = await p.locator('main input[name=format]').count(), etats = []
  if (formats > 1) for (let i = formats - 1; i >= 0; i--) { await p.locator('main input[name=format]').nth(i).evaluate((e) => e.click()); await p.waitForTimeout(40); etats.unshift(await p.locator('main form.contents').evaluate((f) => { f.querySelectorAll('input[name=format]').forEach((x) => x.toggleAttribute('checked', x.checked)); return f.innerHTML })) }
  const d = await p.evaluate(() => {
    document.querySelectorAll('script, template').forEach((x) => x.remove())
    document.querySelectorAll('main input').forEach((x) => x.toggleAttribute('checked', x.checked))
    const g = (s) => document.querySelector(s)?.outerHTML ?? '', liens = [...document.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute('href').split('#')[0] || '/')
    const m = document.querySelector('main h1')?.textContent, ph = document.querySelector('main [data-photo]'), im = ph ? ph.querySelector('img') : document.querySelector('main img'), prix = document.querySelector('main form.contents .prix')?.textContent
    return { t: document.title, k: document.documentElement.className, css: [...document.querySelectorAll('link[rel=stylesheet]')].map((l) => l.href), liens, h: g('header'), r: g('body > nav'), m: g('main'), f: g('footer'), nom: m, image: im?.outerHTML.match(/url=([^&"]+)/)?.[1], prix }
  })
  if (path === '/') { css = d.css; classe = d.k }
  const lien = (h) => { const q = court(h.split('#')[0] || '/'); return garde(q) ? q : null }
  const ecrit = (s) => s.replace(/\s(?:srcset|imagesrcset|sizes|fetchpriority|data-nimg|decoding|srcSet)="[^"]*"/gi, '')
    .replace(/src="\/_next\/image\?url=([^&"]+)[^"]*"/g, (_, u) => `src="${image(decodeURIComponent(u))}"`)
    .replace(/href="(\/[^"]*)"/g, (_, h) => { h = h.replaceAll('&amp;', '&'); const q = lien(h), ancre = h.split('#')[1]; return q ? `href="#${nom(q)}"${ancre ? ` data-ancre="${ancre}"` : ''}` : `href="#" data-hors="${h.split('?')[0]}"` })
    .replace(/href="#([^"]*)"(?! data-)/g, (x, a) => (Object.hasOwn(noms, a) || [...vus].some((v) => nom(v) === a) ? x : `href="#" data-ancre="${a}"`))
  for (const h of d.liens) { const q = lien(h); if (q && !vus.has(q)) { vus.add(q); file.push(q) } }
  pages[path] = { t: d.t, h: ecrit(d.h), r: ecrit(d.r), m: ecrit(d.m), f: ecrit(d.f), v: etats.map(ecrit), nom: d.nom, image: d.image && image(decodeURIComponent(d.image)), prix: d.prix }
}
const noms = {}
function image(u) { if (!images.has(u)) images.set(u, `img/${u.startsWith('/scene/') ? u.slice(7) : u.startsWith('/accueil/') ? `accueil-${u.slice(9)}` : u.startsWith('/detoure/') ? `detoure-${u.slice(9)}` : `${u.split('/').pop().slice(0, 13)}.webp`}`); return images.get(u) }
await Promise.all([1, 2, 3, 4].map(async () => {
  const p = await ctx.newPage()
  for (;;) { const x = file.shift(); if (!x) { if (!encours) return; await p.waitForTimeout(60); continue } encours++; try { await une(p, x) } finally { encours-- } }
}))
await b.close()

for (const [u, f] of images) {
  const r = await fetch(`${U}/_next/image?url=${encodeURIComponent(u)}&w=${/^\/(scene|accueil|detoure\/sort-)/.test(u) ? 1080 : 640}&q=75`, { headers: { accept: 'image/webp' } })
  if (!r.ok) throw new Error(`${u} ${r.status}`)
  writeFileSync(join(OUT, f), Buffer.from(await r.arrayBuffer()))
}
let style = (await Promise.all(css.map(async (u) => ({ u, s: await (await fetch(u)).text() }))))
style = (await Promise.all(style.map(async ({ u, s }) => {
  for (const [x, l] of [...s.matchAll(/url\(([^)]+\.woff2)\)/g)].map((m) => [m[0], m[1].replace(/["']/g, '')])) s = s.replace(x, `url(data:font/woff2;base64,${Buffer.from(await (await fetch(new URL(l, u))).arrayBuffer()).toString('base64')})`)
  return s
}))).join('\n')
writeFileSync(join(OUT, 'site.css'), style)

// En-têtes et pieds répétés : une seule copie, dans la page
const lots = {}, univers = (p) => (/^\/(supermarket|boutiques)/.test(p) ? 'market' : /^\/food/.test(p) ? 'food' : 'service')
const commun = [], index = {}, rang = (s) => { let i = commun.indexOf(s); if (i < 0) i = commun.push(s) - 1; return i }
for (const [p, x] of Object.entries(pages)) {
  index[nom(p)] = { h: rang(x.h), r: rang(x.r), f: rang(x.f), ...(p.includes('?') || !/^\/(supermarket|boutiques|food\/plats|food\/restaurants|services)\/./.test(p) || p.endsWith('devis') ? {} : { nom: x.nom, image: x.image, prix: x.prix, genre: p.split('/').slice(1, -1).join('/') }) }
  if (p !== '/') (lots[univers(p)] ??= []).push(`${JSON.stringify(nom(p))}:${JSON.stringify({ m: x.m, v: x.v })}`)
}
for (const [k, l] of Object.entries(lots)) writeFileSync(join(OUT, `${k}.json`), `{\n${l.join(',\n')}\n}`)
writeFileSync(join(OUT, 'index.json'), JSON.stringify({ commun, index }))
await build({ entryPoints: [join(ICI, 'demo.ts')], bundle: true, minify: true, format: 'iife', target: 'es2022', outfile: join(OUT, 'site.js'), legalComments: 'none', alias: { '@': join(ICI, '..') }, define: { 'process.env.NODE_ENV': '"production"' } })
const a = pages['/']
writeFileSync(join(OUT, 'index.html'), readFileSync(join(ICI, 'gabarit.html'), 'utf8').replace('CLASSE', classe).replace('<!--VUE-->', () => a.h + a.r + a.m + a.f))
console.log(Object.keys(pages).length, 'pages', images.size, 'images', commun.length, 'communs')
