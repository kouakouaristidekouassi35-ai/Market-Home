import { ResourceList } from '@/components/pro/resource'
export default async function Page({ params, searchParams }: { params: Promise<{ resource: string }>; searchParams: Promise<Record<string, string>> }) { return <ResourceList space="admin" name={(await params).resource} sp={await searchParams} /> }
