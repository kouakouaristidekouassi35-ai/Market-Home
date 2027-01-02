/** Exécuté avant le premier affichage : évite que l'accueil apparaisse puis soit recouvert. */
export const INTRO_SCRIPT = `try{if(!localStorage.getItem('mh_intro')&&location.pathname==='/'&&!matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.dataset.intro='1';localStorage.setItem('mh_intro','1')}catch(e){}`
