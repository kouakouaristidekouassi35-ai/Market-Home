import { redirect } from 'next/navigation'
import { ResourceList } from '@/components/pro/resource'
import { requirePartner } from '@/lib/auth'
export default async function Page({ params, searchParams }: { params: Promise<{ resource: string }>; searchParams: Promise<Record<string, string>> }) {
  const { resource } = await params, u = await requirePartner()
  if (resource === 'partenaires') redirect(`/partenaire/gerer/partenaires/${u.partnerId}`)
  return <ResourceList space="partenaire" name={resource} sp={await searchParams} />
}
