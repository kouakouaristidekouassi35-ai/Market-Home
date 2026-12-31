-- Prix effectif : meilleure promotion active (produit, plat ou catégorie)
create or replace function best_promo(p_partner uuid, p_category int, p_product uuid, p_meal uuid) returns int
language sql stable as $$
  select max(percent) from public.promotions
  where is_active and now() >= starts_at and (ends_at is null or now() < ends_at)
    and (partner_id is null or partner_id = p_partner)
    and (product_id = p_product or meal_id = p_meal or category_id = p_category)
$$;
-- Arrondi aux 5 FCFA (plus petite pièce courante, et contrainte des agrégateurs)
create or replace function promo_price(price int, percent int) returns int language sql immutable as
$$ select case when percent is null then price else greatest(5, (round(price * (100 - percent) / 500.0) * 5)::int) end $$;

create view v_variants with (security_invoker = true) as
select v.id, v.product_id, v.label, v.unit, v.unit_qty, v.price as base_price, pr.percent,
  promo_price(v.price, pr.percent) as price, v.sort,
  greatest(0, coalesce(i.on_hand - i.reserved, 0)) as stock, coalesce(i.low_threshold, 5) as low_threshold,
  p.partner_id
from product_variants v
join products p on p.id = v.product_id
left join inventory i on i.variant_id = v.id
left join lateral (select best_promo(p.partner_id, p.category_id, p.id, null) as percent) pr on true
where v.is_active;

-- Une ligne par produit visible, avec sa variante la moins chère
create view v_products with (security_invoker = true) as
select p.id, p.slug, p.name, p.description, p.origin, p.is_local, p.is_featured, p.is_demo, p.created_at,
  p.category_id, c.slug as category_slug, c.name as category_name,
  p.partner_id, pa.name as partner_name, pa.slug as partner_slug, pa.city_id as partner_city_id, pa.is_house,
  v.id as variant_id, v.label as variant_label, v.unit, v.base_price, v.price, v.percent, v.stock,
  s.total_stock, s.variants,
  (select media_id from product_images pi where pi.product_id = p.id order by sort, id limit 1) as image_id
from products p
join partners pa on pa.id = p.partner_id and pa.status = 'approved'
join categories c on c.id = p.category_id and c.is_active
join lateral (select * from v_variants vv where vv.product_id = p.id order by (vv.stock > 0) desc, vv.sort, vv.price limit 1) v on true
join lateral (select sum(stock)::int as total_stock, count(*)::int as variants from v_variants vv where vv.product_id = p.id) s on true
where p.is_active and (not p.is_demo or setting('demo_visible') = 'oui');

-- Heures d'ouverture, y compris les services qui passent minuit. Abidjan = UTC+0.
create or replace function is_open(rid uuid, at timestamptz default now()) returns boolean language sql stable as $$
  with t as (select (at at time zone 'Africa/Abidjan') as l)
  select exists (
    select 1 from public.restaurant_hours h, t where h.restaurant_id = rid and (
      (h.weekday = extract(dow from l) and l::time >= h.opens and (l::time < h.closes or h.closes <= h.opens))
      or (h.closes <= h.opens and h.weekday = (extract(dow from l)::int + 6) % 7 and l::time < h.closes)))
$$;

create view v_restaurants with (security_invoker = true) as
select r.id, r.slug, r.name, r.tagline, r.description, coalesce(r.address, pa.address) as address, r.cover_id, pa.logo_id,
  r.prep_min, r.prep_max, r.is_featured, r.partner_id, pa.is_demo, pa.is_house, pa.city_id as partner_city_id, ci.name as city_name,
  pa.supports_delivery, pa.supports_pickup, is_open(r.id) as is_open,
  (select round(avg(rating), 1)::float from reviews rv where rv.restaurant_id = r.id and rv.status = 'published') as rating,
  (select count(*)::int from reviews rv where rv.restaurant_id = r.id and rv.status = 'published') as review_count,
  (select min(coalesce(pz.fee, z.fee)) from partner_zones pz join delivery_zones z on z.id = pz.zone_id and z.is_active
     where pz.partner_id = r.partner_id and pz.is_active) as fee_from
from restaurants r
join partners pa on pa.id = r.partner_id and pa.status = 'approved'
left join cities ci on ci.id = pa.city_id
where r.is_active and (not pa.is_demo or setting('demo_visible') = 'oui');

create view v_meals with (security_invoker = true) as
select m.id, m.slug, m.name, m.description, m.image_id, m.prep_min, m.is_available, m.is_featured, m.is_demo, m.created_at,
  m.category_id, c.slug as category_slug, c.name as category_name, m.partner_id,
  r.id as restaurant_id, r.name as restaurant_name, r.slug as restaurant_slug, r.is_open, r.partner_city_id,
  m.price as base_price, pr.percent, promo_price(m.price, pr.percent) as price,
  exists (select 1 from meal_options o where o.meal_id = m.id) as has_options
from meals m
join v_restaurants r on r.id = m.restaurant_id
join categories c on c.id = m.category_id and c.is_active
left join lateral (select best_promo(m.partner_id, m.category_id, null, m.id) as percent) pr on true
where m.is_active and (not m.is_demo or setting('demo_visible') = 'oui');

-- Un vendeur sert-il une ville ? (sur place, ou par une zone active)
create or replace function serves_city(p uuid, c int) returns boolean language sql stable as $$
  select exists (select 1 from public.partners where id = p and city_id = c)
    or exists (select 1 from public.partner_zones pz join public.delivery_zones z on z.id = pz.zone_id
      where pz.partner_id = p and pz.is_active and z.is_active and z.city_id = c)
$$;

-- Zone applicable à une adresse : la commune précise l'emporte sur la ville entière
create or replace function match_zone(p uuid, c int, com int)
returns table (zone_id int, zone_name text, fee int, free_from int, eta_min int, eta_max int) language sql stable as $$
  select z.id, z.name, coalesce(pz.fee, z.fee), z.free_from, z.eta_min, z.eta_max
  from public.partner_zones pz join public.delivery_zones z on z.id = pz.zone_id
  where pz.partner_id = p and pz.is_active and z.is_active and z.city_id = c
    and (z.commune_id is null or z.commune_id = com)
    and (not z.is_demo or public.setting('demo_visible') = 'oui')
  order by z.commune_id nulls last, z.id limit 1
$$;

-- Stocks : la réservation est atomique grâce au verrou de ligne pris par UPDATE
create or replace function reserve_stock(v uuid, q int) returns boolean language plpgsql as $$
begin
  update public.inventory set reserved = reserved + q, updated_at = now() where variant_id = v and on_hand - reserved >= q;
  return found;
end $$;

-- Machine à états des commandes, garantie par la base elle-même
create or replace function guard_order_status() returns trigger language plpgsql as $$
begin
  if new.status is distinct from old.status and not (
    (old.status = 'pending'    and new.status in ('paid','cancelled')) or
    (old.status = 'paid'       and new.status in ('accepted','cancelled')) or
    (old.status = 'accepted'   and new.status in ('preparing','cancelled')) or
    (old.status = 'preparing'  and new.status in ('ready','cancelled')) or
    (old.status = 'ready'      and (new.status = 'delivering' and new.mode = 'delivery' or new.status = 'delivered' and new.mode = 'pickup' or new.status = 'cancelled')) or
    (old.status = 'delivering' and new.status in ('delivered','cancelled'))
  ) then raise exception 'transition interdite : % vers %', old.status, new.status using errcode = 'check_violation'; end if;
  new.updated_at = now();
  return new;
end $$;
create trigger orders_guard before update on orders for each row execute function guard_order_status();

-- Mouvements de stock liés au cycle de vie : réservé -> sorti (payé) ou relâché / remis en rayon (annulé)
create or replace function order_stock_effects() returns trigger language plpgsql security definer set search_path = public as $$
declare it record;
begin
  if new.status = old.status then return new; end if;
  for it in select variant_id, sum(qty)::int as q from order_items where order_id = new.id and variant_id is not null group by 1 order by 1 loop
    if new.status = 'paid' then
      update inventory set on_hand = on_hand - it.q, reserved = reserved - it.q, updated_at = now() where variant_id = it.variant_id;
      insert into stock_movements(variant_id, delta, reason, order_id) values (it.variant_id, -it.q, 'vente', new.id);
    elsif new.status = 'cancelled' and old.status = 'pending' then
      update inventory set reserved = reserved - it.q, updated_at = now() where variant_id = it.variant_id;
    elsif new.status = 'cancelled' and old.status <> 'delivering' then
      update inventory set on_hand = on_hand + it.q, updated_at = now() where variant_id = it.variant_id;
      insert into stock_movements(variant_id, delta, reason, order_id) values (it.variant_id, it.q, 'annulation', new.id);
    end if;
  end loop;
  return new;
end $$;
create trigger orders_stock after update of status on orders for each row execute function order_stock_effects();

-- Chaque variante a toujours une ligne de stock
create or replace function ensure_inventory() returns trigger language plpgsql as $$
begin insert into public.inventory(variant_id) values (new.id) on conflict do nothing; return new; end $$;
create trigger variants_inventory after insert on product_variants for each row execute function ensure_inventory();
