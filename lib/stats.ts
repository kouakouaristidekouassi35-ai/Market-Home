import 'server-only'
import { sql, type Tx } from './db'
import type { Day } from '@/components/pro/chart'
export const RANGES = [7, 30, 90]
/** Ventes = commandes payées et non annulées. */
export async function salesByDay(tx: Tx, days: number, sandbox: boolean, partner?: string) {
  return [...(await tx`select to_char(d, 'YYYY-MM-DD') as day, coalesce(sum(o.subtotal) filter (where o.universe = 'supermarket'), 0)::int as market, coalesce(sum(o.subtotal) filter (where o.universe = 'food'), 0)::int as food
    from generate_series(current_date - ${days - 1}::int, current_date, interval '1 day') d
    left join orders o on o.created_at >= d and o.created_at < d + interval '1 day' and o.status not in ('pending','cancelled') and o.is_sandbox = ${sandbox} ${partner ? sql`and o.partner_id = ${partner}` : sql``} group by d order by d`)] as unknown as Day[]
}
