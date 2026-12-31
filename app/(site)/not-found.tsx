import Link from 'next/link'
import { Vide } from '@/components/ui/bits'
export default function NotFound() { return <div className="page pt-32"><Vide titre="Cette page n’est plus en rayon" action={<Link href="/" className="btn">Retour à l’accueil</Link>}>L’adresse a changé, ou l’article n’est plus proposé.</Vide></div> }
