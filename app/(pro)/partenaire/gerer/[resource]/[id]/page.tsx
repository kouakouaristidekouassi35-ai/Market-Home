import { ResourceEdit } from '@/components/pro/resource'
export default async function Page({ params, searchParams }: { params: Promise<{ resource: string; id: string }>; searchParams: Promise<Record<string, string>> }) { const { resource, id } = await params; return <ResourceEdit space="partenaire" name={resource} id={decodeURIComponent(id)} created={!!(await searchParams).cree} /> }
