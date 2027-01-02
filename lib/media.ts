import 'server-only'
import sharp from 'sharp'
import type { Tx } from './db'

export class UploadError extends Error {}
const MAX = 8 * 1024 * 1024
/** Réencode toute image : oriente, réduit, retire les métadonnées (dont la position GPS). */
export async function saveImage(tx: Tx, file: File, o: { alt?: string; partnerId?: string | null; ownerId: string; isPrivate?: boolean }) {
  if (file.size > MAX) throw new UploadError('Image trop lourde : 8 Mo au maximum.')
  try {
    const { data, info } = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 60_000_000 }).rotate().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true })
    const [m] = await tx`insert into media ${tx({ mime: 'image/webp', bytes: data, width: info.width, height: info.height, alt: o.alt ?? null, partner_id: o.partnerId ?? null, owner_id: o.ownerId, is_private: !!o.isPrivate })} returning id`
    return m.id as string
  } catch (e) {
    if (e instanceof Error && 'code' in e) throw e // erreur de base de données
    throw new UploadError('Cette image ne peut pas être lue. Utilisez un fichier JPEG, PNG ou WebP.')
  }
}
export async function saveDocument(tx: Tx, file: File, o: { partnerId: string; ownerId: string }) {
  if (file.type !== 'application/pdf') return saveImage(tx, file, { ...o, isPrivate: true })
  const bytes = Buffer.from(await file.arrayBuffer())
  if (file.size > MAX) throw new UploadError('Document trop lourd : 8 Mo au maximum.')
  if (bytes.subarray(0, 5).toString() !== '%PDF-') throw new UploadError('Ce fichier n’est pas un PDF valide.')
  const [m] = await tx`insert into media ${tx({ mime: 'application/pdf', bytes, partner_id: o.partnerId, owner_id: o.ownerId, is_private: true })} returning id`
  return m.id as string
}
