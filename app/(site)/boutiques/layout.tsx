import { redirect } from 'next/navigation'
import { getMarche } from '@/lib/catalog'

/** Market Place fermé : ces adresses mènent à la carte des restaurants. */
export default async function Layout({ children }: { children: React.ReactNode }) {
  if (!(await getMarche())) redirect('/food')
  return <div data-u="market">{children}</div>
}
