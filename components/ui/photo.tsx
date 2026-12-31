import Image from 'next/image'
import { Mark } from './logo'

/** Photo servie par la médiathèque. Sans photo, on l'assume : jamais d'image qui ne correspond pas au produit. */
export function Photo({ id, alt, sizes, className = '', priority = false }: { id: string | null; alt: string; sizes: string; className?: string; priority?: boolean }) {
  if (id) return <Image src={`/media/${id}`} alt={alt} fill sizes={sizes} preload={priority} quality={60} className={`object-cover ${className}`} />
  return (
    <span role="img" aria-label={`${alt} : photo à venir`} className={`absolute inset-0 grid place-items-center overflow-hidden bg-vert-2 text-creme ${className}`}>
      <span aria-hidden className="lisiere lisiere-claire absolute inset-x-0 top-[22%] opacity-40" /><span aria-hidden className="lisiere lisiere-claire absolute inset-x-0 bottom-[22%] opacity-40" />
      <Mark className="h-1/4 max-h-16 opacity-80" />
    </span>
  )
}
