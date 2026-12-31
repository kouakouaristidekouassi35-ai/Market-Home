import { fly } from '@/lib/envol'
import { relief } from '@/lib/relief'
import { UNIVERS, type Univers } from '@/lib/univers'

type Entree = { h: number; r: number; f: number; nom?: string; image?: string; prix?: string; genre?: string }
type Ligne = { cle: string; nom: string; detail: string; image: string; prix: number; qty: number; vendeur: string; food: boolean; page: string }
type Chaud = { snapshot?: (f: () => unknown) => void; ready?: (f: (d?: { panier?: Ligne[] }) => void) => void; data?: { panier?: Ligne[] } }
const APERCU = 'https://market-home-apercu.vercel.app'
const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s)!
const vue = $('#vue'), panneaux = $('#panneaux')
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const fcfa = (n: number) => `${n.toLocaleString('fr-FR').replace(/\s/g, '\u202f')}\u00a0FCFA`
const nombre = (s?: string | null) => Number((s ?? '').replace(/\D/g, ''))
const calme = matchMedia('(prefers-reduced-motion: reduce)')
const X = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>'
const F = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14m-7-7 7 7-7 7"/></svg>'

let table: { commun: string[]; index: Record<string, Entree> } = { commun: [], index: {} }
let courante = 'accueil', panier: Ligne[] = [], etats: string[] = [], accueil = ''
const univers = (n: string): Univers | null => (/^(supermarket|boutiques)/.test(n) ? 'market' : /^food/.test(n) ? 'food' : /^services/.test(n) ? 'service' : null)

// Pages ---------------------------------------------------------------------
function brancher() {
  haut(); compteur()
  setTimeout(() => vue.querySelectorAll<HTMLImageElement>('[role=tabpanel] img[loading=lazy]').forEach((i) => { i.loading = 'eager' }), 800)
}
function haut() { vue.querySelector('.entete')?.setAttribute('data-haut', String(scrollY < 24)) }
type Lot = Record<string, { m: string; v: string[] }>
const lots: Partial<Record<Univers, Promise<Lot>>> = {}
const lot = (u: Univers) => (lots[u] ??= fetch(`${u}.json`).then((r) => r.json() as Promise<Lot>).catch((e) => { delete lots[u]; throw e }))
async function aller() {
  const n = location.hash.slice(1) || 'accueil', e = table.index[n]
  if (!e || n === courante) return
  const u = univers(n), change = u && u !== univers(courante)
  courante = n
  const lever = change && !calme.matches ? passage(u) : null
  try {
    const p = n === 'accueil' ? { m: accueil, v: [] } : (await lot(u ?? 'service'))[n]
    if (courante !== n) return void lever?.()
    if (lever) await new Promise((r) => setTimeout(r, 480))
    etats = p.v; fermer()
    vue.innerHTML = table.commun[e.h] + table.commun[e.r] + p.m + table.commun[e.f]
    scrollTo(0, 0); brancher()
  } catch { toast('Page indisponible, réessayez.') } finally { lever?.() }
}
let clic = { x: innerWidth / 2, y: innerHeight / 2 }
function passage(u: Univers) {
  const x = UNIVERS[u], d = document.createElement('div')
  d.className = 'envoi'; d.setAttribute('aria-hidden', 'true'); d.style.background = x.ciel
  d.innerHTML = `<img src="img/${u}.webp" alt=""><b>${x.name}</b>`; document.body.append(d)
  const c = `at ${clic.x}px ${clic.y}px`
  d.animate({ clipPath: [`circle(0% ${c})`, `circle(150% ${c})`] }, { duration: 520, easing: 'cubic-bezier(.5,0,.1,1)', fill: 'both' })
  d.firstElementChild!.animate({ transform: ['translateY(40px) rotate(-14deg) scale(.6)', 'none'] }, { duration: 620, easing: 'cubic-bezier(.34,1.45,.64,1)' })
  return () => d.animate({ opacity: [1, 0], transform: ['none', 'scale(1.06)'] }, { duration: 380, fill: 'both' }).finished.then(() => d.remove())
}

// Panneaux ------------------------------------------------------------------
const fermer = () => { panneaux.innerHTML = '' }
function modal(titre: string, corps: string, cote = false) {
  fermer()
  panneaux.innerHTML = cote
    ? `<dialog aria-label="${titre}" class="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent"><aside class="verre absolute inset-y-0 right-0 flex w-full max-w-md flex-col text-encre sm:inset-y-3 sm:right-3 sm:rounded-[2rem]"><div class="flex items-center justify-between px-5 pb-3 pt-5"><h2 class="text-2xl text-vert">${titre}</h2><button data-fermer aria-label="Fermer" class="rond">${X}</button></div>${corps}</aside></dialog>`
    : `<dialog data-lenis-prevent aria-label="${titre}" class="verre m-auto mt-[max(1rem,8dvh)] max-h-[84dvh] w-[calc(100%-1.5rem)] overflow-y-auto overscroll-contain rounded-[2rem] p-5 text-encre sm:p-7 max-w-2xl" style="animation:ouvre .5s var(--ease-sortie) both"><div class="mb-4 flex items-center justify-between gap-4"><h2 class="text-2xl text-vert">${titre}</h2><button data-fermer aria-label="Fermer" class="rond -mr-2">${X}</button></div>${corps}</dialog>`
  const d = $<HTMLDialogElement>('dialog', panneaux); d.showModal(); d.addEventListener('close', () => d.remove())
  if (cote && !calme.matches) d.firstElementChild!.animate({ transform: ['translateX(100%)', 'none'] }, { duration: 460, easing: 'cubic-bezier(.16,1,.3,1)' })
}
const hors = (chemin: string, quoi: string) => modal('Dans l’aperçu complet', `<p class="text-gris">${esc(quoi)}</p><a class="btn btn-vif mt-5" href="${APERCU}${esc(chemin)}" target="_blank" rel="noopener">Ouvrir l’aperçu ${F}</a>`)
const carteUnivers = () => `<div class="grid gap-2.5 sm:grid-cols-3">${(Object.entries(UNIVERS) as [Univers, (typeof UNIVERS)[Univers]][]).map(([k, x]) => `<a href="#${x.href.slice(1)}" ${univers(courante) === k ? 'aria-current="true"' : ''} class="group relative flex min-h-36 flex-col justify-end overflow-hidden rounded-[1.3rem] p-4 text-white transition duration-300 active:scale-[0.97] aria-[current=true]:ring-3 aria-[current=true]:ring-lueur sm:min-h-52" style="background:${x.ciel}"><img src="img/${k}.webp" alt="" class="absolute -right-3 top-1/2 h-auto w-44 -translate-y-1/2 transition duration-700 ease-sortie group-hover:-translate-y-[56%] group-hover:rotate-[-4deg] group-hover:scale-108 sm:left-1/2 sm:right-auto sm:top-[38%] sm:w-[88%] sm:-translate-x-1/2"><b class="relative font-titre text-xl font-semibold tracking-tight [text-shadow:0_2px_12px_rgb(0_0_0/.5)]">${x.name}</b><span class="relative text-sm font-medium [text-shadow:0_1px_8px_rgb(0_0_0/.7)]">${x.short}</span></a>`).join('')}</div>`
function menu() {
  const u = univers(courante), l = ([['', 'Accueil'], ...(u ? UNIVERS[u].nav : []), ['/boutiques', 'Boutiques'], ['/food/restaurants', 'Restaurants'], ['/promotions', 'Promotions'], ['/devenir-partenaire', 'Vendre']] as [string, string][])
    .map(([h, t]) => [h ? h.slice(1).replace(/[^a-zA-Z0-9]+/g, '-') : 'accueil', t]).filter(([h], i, a) => table.index[h] && a.findIndex((x) => x[0] === h) === i)
  modal('Menu', `${carteUnivers()}<nav aria-label="Menu" class="mt-4 grid">${l.map(([h, t]) => `<a href="#${h}" class="group flex min-h-13 items-center justify-between border-b border-vert/12 font-titre text-lg font-medium text-vert">${t}${F}</a>`).join('')}</nav>`)
}
const plat = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const GENRES: Record<string, string> = { supermarket: 'Produit', boutiques: 'Boutique', 'food/plats': 'Plat', 'food/restaurants': 'Restaurant', services: 'Service' }
function recherche() {
  modal('Que cherchez-vous ?', '<input id="q" type="search" class="champ !min-h-14 !rounded-[1.2rem]" placeholder="Mangue, alloco, site…" aria-label="Rechercher"><ul id="res" class="mt-4 grid gap-1"></ul>')
  const q = $<HTMLInputElement>('#q', panneaux), res = $('#res', panneaux)
  const voir = () => {
    const t = plat(q.value.trim()), l = Object.entries(table.index).filter(([, e]) => e.nom && (!t ? /^(Alloco|Ananas|Boutique en ligne|Mangue)/.test(e.nom) : plat(e.nom).includes(t))).slice(0, 8)
    res.innerHTML = l.map(([n, e]) => `<li><a href="#${n}" class="flex items-center gap-3.5 rounded-2xl p-2 transition hover:bg-white"><span class="relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl sans-photo">${e.image ? `<img src="${e.image}" alt="" class="h-full w-full object-cover">` : ''}</span><span class="min-w-0 flex-1"><b class="block truncate">${esc(e.nom!)}</b><span class="text-sm text-gris">${GENRES[e.genre!]}</span></span><span class="prix text-sm">${esc(e.prix ?? '')}</span></a></li>`).join('') || `<li class="text-gris">Aucun résultat pour « ${esc(q.value)} ».</li>`
  }
  q.addEventListener('input', voir); voir(); q.focus()
}

// Panier de démonstration, gardé dans la page seulement --------------------
function toast(t: string) { const z = $('#toast'); z.innerHTML = `<div class="verre-nuit rounded-[1.3rem] px-5 py-3 text-sm font-semibold entrer">${esc(t)}</div>`; clearTimeout(minuteur); minuteur = window.setTimeout(() => { z.innerHTML = '' }, 2400) }
let minuteur = 0
function compteur() {
  const n = panier.reduce((s, l) => s + l.qty, 0)
  for (const e of vue.querySelectorAll('[data-panier]')) { e.querySelector('.bat')?.remove(); if (n) e.insertAdjacentHTML('beforeend', `<span class="bat prix absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-lueur px-1 text-[0.75rem] font-bold text-vert-nuit shadow-[0_0_0_2px_#0f4430]">${n}</span>`) }
}
function ajouter(l: Ligne, de: HTMLElement) {
  const d = panier.find((x) => x.cle === l.cle); if (d) d.qty += l.qty; else panier.push(l)
  fly(de); compteur(); toast('Ajouté au panier')
}
const pas = (l: Ligne, i: number) => `<div role="group" aria-label="Quantité, ${esc(l.nom)}" class="inline-flex items-center rounded-[1.1rem] bg-creme p-0.5"><button data-pas="${i},-1" class="grid h-11 w-11 place-items-center rounded-2xl text-xl hover:bg-vert/10" aria-label="Retirer un">−</button><span class="prix min-w-7 text-center">${l.qty}</span><button data-pas="${i},1" class="grid h-11 w-11 place-items-center rounded-2xl text-xl hover:bg-vert/10" aria-label="Ajouter un">+</button></div>`
function voirPanier() {
  const v = [...new Set(panier.map((l) => l.vendeur))], total = panier.reduce((s, l) => s + l.prix * l.qty, 0)
  modal('Votre panier', !panier.length
    ? `<div class="grid flex-1 place-content-center justify-items-center gap-4 px-8 text-center"><img src="img/ensemble.webp" alt="" class="flotte h-auto w-60"><p class="font-titre text-2xl font-semibold tracking-tight text-vert">Rien dans le sac pour l’instant.</p><a href="#supermarket" class="btn">Faire mes courses ${F}</a><a href="#food" class="btn btn-trait">Commander un repas ${F}</a></div>`
    : `<div class="flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4">${v.map((n) => `<section class="rounded-3xl bg-white p-4 shadow-pose"><div class="flex items-start justify-between gap-3"><h3 class="text-base text-vert">${esc(n)}</h3></div><ul class="divide-y divide-sable/70">${panier.map((l, i) => l.vendeur !== n ? '' : `<li class="flex gap-3.5 py-3.5"><span class="relative h-20 w-18 shrink-0 overflow-hidden rounded-2xl sans-photo">${l.image ? `<img src="${l.image}" alt="" class="h-full w-full object-cover">` : ''}</span><div class="min-w-0 flex-1"><a href="#${l.page}" class="font-semibold leading-snug hover:underline">${esc(l.nom)}</a><p class="text-sm text-gris">${esc(l.detail)}</p><div class="mt-2 flex items-center justify-between gap-2">${pas(l, i)}<span class="prix">${fcfa(l.prix * l.qty)}</span></div></div></li>`).join('')}</ul></section>`).join('')}</div><div class="space-y-3 border-t border-vert/10 bg-white/70 px-5 pb-5 pt-4 sm:rounded-b-[2rem]"><div class="flex items-baseline justify-between"><span class="font-semibold">Sous-total, hors livraison</span><span class="prix text-xl">${fcfa(total)}</span></div><button data-hors="/panier" class="btn btn-vif w-full">Commander ${F}</button></div>`, true)
}
function totalFiche() {
  const f = vue.querySelector<HTMLElement>('main form.contents'); if (!f) return
  const plus = [...f.querySelectorAll('fieldset.surface input:checked')].reduce((s, i) => s + nombre(i.closest('label')!.querySelector('.prix')?.textContent), 0)
  const q = nombre(f.querySelector('[aria-live] ')?.textContent) || 1, t = f.querySelector('.btn .prix')
  if (t) t.textContent = fcfa((nombre(f.querySelector('.prix')?.textContent) + plus) * q)
}
const COCHE = '<svg class="bat" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>'

// Un seul écouteur pour tout ------------------------------------------------
document.addEventListener('click', (ev) => {
  const t = ev.target as Element; clic = { x: ev.clientX || innerWidth / 2, y: ev.clientY || innerHeight / 2 }
  if (t instanceof HTMLDialogElement || t.closest('[data-fermer]')) return $<HTMLDialogElement>('dialog', panneaux)?.close()
  const h = t.closest<HTMLElement>('[data-hors]')
  if (h) { ev.preventDefault(); const c = h.dataset.hors!; return hors(c, /commander|panier/.test(c) ? 'Le panier, la livraison et le paiement de test fonctionnent dans l’aperçu complet.' : 'Cette page demande un compte ou des données en direct : elle fonctionne dans l’aperçu complet.') }
  const a = t.closest('a')
  if (a?.dataset.ancre !== undefined && (a.getAttribute('href') === '#' || a.getAttribute('href') === `#${courante}`)) { ev.preventDefault(); document.getElementById(a.dataset.ancre)?.scrollIntoView({ behavior: calme.matches ? 'auto' : 'smooth' }); return }
  if (a) { if (a.getAttribute('href') === `#${courante}`) { fermer(); document.getElementById('univers')?.remove() } return }
  const b = t.closest('button'); if (!b) return void document.getElementById('univers')?.remove()
  if (b.role === 'tab') {
    const l = b.parentElement!, tous = [...l.children] as HTMLElement[], n = tous.indexOf(b), avant = tous.findIndex((x) => x.ariaSelected === 'true')
    l.style.setProperty('--n', String(n)); (l.nextElementSibling as HTMLElement).style.setProperty('--sens', n > avant ? '1' : '-1')
    tous.forEach((x, i) => { x.ariaSelected = String(i === n); x.tabIndex = i === n ? 0 : -1; document.getElementById(x.getAttribute('aria-controls')!)!.hidden = i !== n })
    return
  }
  const nomB = b.getAttribute('aria-label') ?? ''
  if (b.dataset.pas) { const [i, d] = b.dataset.pas.split(',').map(Number); panier[i].qty += d; if (panier[i].qty < 1) panier.splice(i, 1); compteur(); return voirPanier() }
  if (b.getAttribute('aria-controls') === 'univers') { const o = document.getElementById('univers'); if (o) return o.remove(); b.insertAdjacentHTML('afterend', `<div id="univers" class="verre absolute left-0 top-[calc(100%+0.6rem)] w-full max-w-3xl origin-top rounded-[1.75rem] p-2.5 text-encre" style="animation:ouvre .45s var(--ease-sortie) both">${carteUnivers()}</div>`); return }
  if (nomB === 'Ouvrir le menu') return menu()
  if (nomB === 'Rechercher') return recherche()
  if (nomB.startsWith('Panier')) return voirPanier()
  if (nomB === 'Retirer un' || nomB === 'Ajouter un') { const s = b.parentElement!.querySelector('[aria-live]')!, n = Math.max(1, nombre(s.textContent) + (nomB === 'Ajouter un' ? 1 : -1)); s.innerHTML = `<span class="bat inline-block">${n}</span>`; b.parentElement!.querySelector('button')!.disabled = n < 2; return totalFiche() }
  if (b.hasAttribute('data-ajout')) {
    const c = b.closest('article')!, food = c.dataset.u === 'food', l = c.querySelector('h3 a')!, p = l.getAttribute('href')!.slice(1), prix = [...c.querySelectorAll('.prix:not(.etiquette)')].map((x) => nombre(x.textContent)).filter(Boolean)
    b.dataset.ok = 'true'; const avant = b.innerHTML; b.innerHTML = COCHE; setTimeout(() => { b.dataset.ok = 'false'; b.innerHTML = avant }, 1400)
    return ajouter({ cle: p, page: p, nom: l.textContent!, detail: c.querySelector('p')?.textContent ?? '', image: c.querySelector('img')?.getAttribute('src') ?? '', prix: prix[0], qty: 1, vendeur: food ? 'Mark Food' : 'Market Place', food }, b)
  }
  if (b.closest('form') || b.closest('dialog')) return
  if (nomB.includes('favoris')) return hors('/connexion', 'Les favoris s’enregistrent dans un compte : créez le vôtre dans l’aperçu complet.')
  hors(`/${(courante === 'accueil' ? '' : UNIVERS[univers(courante) ?? 'market'].href.slice(1))}`, 'La ville de livraison et les filtres détaillés interrogent la base en direct : ils fonctionnent dans l’aperçu complet.')
})
document.addEventListener('submit', (ev) => {
  ev.preventDefault(); const f = ev.target as HTMLFormElement
  if (!f.matches('main form.contents')) return hors(courante.startsWith('services') ? '/services/devis' : '/', 'Rien n’est envoyé depuis cette démonstration. Le formulaire fonctionne dans l’aperçu complet.')
  const q = nombre(f.querySelector('[aria-live]')?.textContent) || 1, choix = [...f.querySelectorAll('input:checked')].map((i) => i.closest('label')!.querySelector('.flex-1')?.textContent ?? i.closest('label')!.textContent!).join(', '), food = courante.startsWith('food')
  ajouter({ cle: `${courante} ${choix}`, page: courante, nom: $('main h1', vue).textContent!, detail: choix, image: vue.querySelector('main [data-photo]')?.querySelector('img')?.getAttribute('src') ?? '', prix: Math.round(nombre(f.querySelector('.btn .prix')?.textContent) / q), qty: q, vendeur: food ? 'Mark Food' : 'Market Place', food }, f)
})
document.addEventListener('change', (ev) => {
  const i = ev.target as HTMLInputElement
  if (i.name === 'format') { const f = i.closest('form')!, n = [...f.querySelectorAll('input[name=format]')].indexOf(i); if (etats[n]) { f.innerHTML = etats[n]; f.querySelectorAll<HTMLInputElement>('input[name=format]')[n]?.focus() } return }
  if (i.closest('fieldset.surface')) {
    for (const x of i.closest('fieldset')!.querySelectorAll<HTMLInputElement>('input')) { const s = x.nextElementSibling!; s.innerHTML = x.checked ? COCHE : ''; for (const c of ['border-vert', 'bg-vert', 'text-creme']) s.classList.toggle(c, x.checked); s.classList.toggle('border-sable', !x.checked) }
    return totalFiche()
  }
  if (i.tagName === 'SELECT' && i.closest('main') && !i.closest('form[action]') && /^(supermarket|food)/.test(courante) && !courante.includes('-plats-')) { const base = courante.startsWith('food') ? 'food' : 'supermarket', n = i.value ? `${base}-tri-${i.value}` : base; if (table.index[n]) location.hash = n }
})
addEventListener('keydown', (e) => { if (e.key === 'Escape') document.getElementById('univers')?.remove() })
addEventListener('scroll', haut, { passive: true })
addEventListener('hashchange', aller)

accueil = $('main', vue).outerHTML
relief(); brancher()
const chaud = (window as unknown as { claude?: { hot?: Chaud } }).claude?.hot
const demarrer = (d?: { panier?: Ligne[] }) => { if (Array.isArray(d?.panier)) { panier = d.panier; compteur() } }
if (chaud?.ready) chaud.ready(demarrer); else demarrer(chaud?.data)
chaud?.snapshot?.(() => ({ panier }))
fetch('index.json').then((r) => r.json()).then((d) => { table = d; void aller(); setTimeout(() => { for (const u of ['market', 'food', 'service'] as const) lot(u).catch(() => {}) }, 2500) }).catch(() => toast('Certaines pages ne se chargent pas. Rechargez la page.'))
