import Image from 'next/image'
import { Mark } from './logo'

/** Photo servie par la médiathèque. Sans photo, on l'assume : jamais d'image qui ne correspond pas au produit. */
export function Photo({ id, alt, sizes, className = '', priority = false }: { id: string | null; alt: string; sizes: string; className?: string; priority?: boolean }) {
  if (id) return <Image src={`/media/${id}`} alt={alt} fill sizes={sizes} preload={priority} quality={60} className={`object-cover ${className}`} />
  return (
    <span role="img" aria-label={`${alt} : photo à venir`} className={`absolute inset-0 grid place-items-center overflow-hidden text-white sans-photo ${className}`}>
      <Mark className="h-1/3 max-h-20 opacity-25" />
    </span>
  )
}
