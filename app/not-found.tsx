import Link from 'next/link'
export default function NotFound() { return <main className="grid min-h-dvh place-content-center justify-items-center gap-5 bg-vert p-6 text-center text-creme"><h1 className="text-4xl">Cette page n’existe pas.</h1><Link href="/" className="btn btn-orange">Retour à l’accueil</Link></main> }
