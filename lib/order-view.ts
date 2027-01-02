import type { Tx } from './db'
import type { OrderStatus } from './format'

export type OrderView = {
  id: string; number: string; status: OrderStatus; mode: 'delivery' | 'pickup'; universe: string; vendor: string; vendor_phone: string | null; pickup: string | null; checkout_id: string; is_sandbox: boolean
  subtotal: number; discount: number; delivery_fee: number; total: number; eta_min: number; eta_max: number; note: string | null; handover_code: string; created_at: Date; expires_at: Date | null; user_id: string; partner_id: string
  address: { full_name: string; phone: string; city: string; commune: string | null; district: string | null; street: string | null; landmark: string | null; lat: number | null; lng: number | null } | null
  items: { id: string; name: string; detail: string | null; note: string | null; qty: number; unit_price: number; total: number; image_id: string | null; meal: boolean; reviewed: boolean }[]
  events: { to_status: OrderStatus; created_at: string; note: string | null }[]
}
/** Lecture commune à tous les espaces. Le Row Level Security de la transaction décide de ce qui est visible. */
export async function readOrders(tx: Tx, where: ReturnType<Tx>, limit = 50): Promise<OrderView[]> {
  return (await tx`select o.*, case when o.universe = 'food' then coalesce((select name from restaurants r where r.partner_id = o.partner_id), pa.name) else pa.name end as vendor,
      case when pa.is_house then null else pa.phone end as vendor_phone, case when o.mode = 'pickup' then concat_ws(', ', pa.address, c.name) end as pickup,
      (select json_agg(json_build_object('id', i.id, 'name', i.name, 'detail', i.detail, 'note', i.note, 'qty', i.qty, 'unit_price', i.unit_price, 'total', i.total, 'image_id', i.image_id, 'meal', i.meal_id is not null, 'reviewed', exists (select 1 from reviews v where v.order_item_id = i.id)) order by i.name) from order_items i where i.order_id = o.id) as items,
      (select json_agg(json_build_object('to_status', e.to_status, 'created_at', e.created_at, 'note', e.note) order by e.id) from order_events e where e.order_id = o.id) as events
    from orders o left join partners pa on pa.id = o.partner_id left join cities c on c.id = pa.city_id where ${where as never} order by o.created_at desc, o.number limit ${limit}`) as unknown as OrderView[]
}
