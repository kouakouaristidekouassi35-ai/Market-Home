-- Commission de 1 % sur chaque vente, abonnement mensuel pour vendre
alter table partners alter commission_rate set default 1;
update partners set commission_rate = 1 where not is_house;
alter table partners add paid_until timestamptz;
insert into settings(key, label, value, help) values ('abonnement_vendeur', 'Abonnement vendeur, FCFA par mois', '5000', 'Somme à régler chaque mois par un vendeur pour que ses articles soient en vente.') on conflict do nothing;

create table subscriptions (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  partner_id uuid not null references partners on delete cascade, user_id uuid not null references users,
  method payment_method not null, provider text not null,
  status payment_status not null default 'pending',
  amount int not null check (amount > 0),
  provider_ref text, redirect_url text, error text, is_sandbox boolean not null,
  period_start timestamptz, period_end timestamptz, reminded int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (status <> 'succeeded' or (period_start is not null and period_end > period_start))
);
create index on subscriptions(partner_id, created_at desc);
create index on subscriptions(user_id);
create unique index one_open_subscription on subscriptions(partner_id) where status in ('pending','processing');
alter table subscriptions enable row level security;
create policy see on subscriptions for select using (app_member(partner_id));
create policy sys on subscriptions using (app_sys()) with check (app_sys());

-- Un vendeur est en vente s'il est validé et à jour. La maison et les vendeurs de démonstration ne paient pas d'abonnement.
create function sells(p partners) returns boolean language sql stable as $$
  select p.status = 'approved' and (p.is_house or p.is_demo or coalesce(p.paid_until > now(), false)) $$;

create or replace function guard_partner() returns trigger language plpgsql as $$
begin
  if not app_sys() and current_user = 'mh_app' and (new.status, new.commission_rate, new.is_house, new.is_demo, new.slug, new.approved_at, new.paid_until) is distinct from (old.status, old.commission_rate, old.is_house, old.is_demo, old.slug, old.approved_at, old.paid_until)
  then raise exception 'champ réservé à l''administration' using errcode = 'insufficient_privilege'; end if;
  return new;
end $$;

create or replace view v_products with (security_invoker = true) as
select p.id, p.slug, p.name, p.description, p.origin, p.is_local, p.is_featured, p.is_demo, p.created_at,
  p.category_id, c.slug as category_slug, c.name as category_name,
  p.partner_id, pa.name as partner_name, pa.slug as partner_slug, pa.city_id as partner_city_id, pa.is_house,
  v.id as variant_id, v.label as variant_label, v.unit, v.base_price, v.price, v.percent, v.stock,
  s.total_stock, s.variants,
  (select media_id from product_images pi where pi.product_id = p.id order by sort, id limit 1) as image_id
from products p
join partners pa on pa.id = p.partner_id and sells(pa)
join categories c on c.id = p.category_id and c.is_active
join lateral (select * from v_variants vv where vv.product_id = p.id order by (vv.stock > 0) desc, vv.sort, vv.price limit 1) v on true
join lateral (select sum(stock)::int as total_stock, count(*)::int as variants from v_variants vv where vv.product_id = p.id) s on true
where p.is_active and (not p.is_demo or setting('demo_visible') = 'oui');

create or replace view v_restaurants with (security_invoker = true) as
select r.id, r.slug, r.name, r.tagline, r.description, coalesce(r.address, pa.address) as address, r.cover_id, pa.logo_id,
  r.prep_min, r.prep_max, r.is_featured, r.partner_id, pa.is_demo, pa.is_house, pa.city_id as partner_city_id, ci.name as city_name,
  pa.supports_delivery, pa.supports_pickup, is_open(r.id) as is_open,
  (select round(avg(rating), 1)::float from reviews rv where rv.restaurant_id = r.id and rv.status = 'published') as rating,
  (select count(*)::int from reviews rv where rv.restaurant_id = r.id and rv.status = 'published') as review_count,
  (select min(coalesce(pz.fee, z.fee)) from partner_zones pz join delivery_zones z on z.id = pz.zone_id and z.is_active
     where pz.partner_id = r.partner_id and pz.is_active) as fee_from
from restaurants r
join partners pa on pa.id = r.partner_id and sells(pa)
left join cities ci on ci.id = pa.city_id
where r.is_active and (not pa.is_demo or setting('demo_visible') = 'oui');

update contents set body = replace(replace(body, 'Son taux est indiqué dans l’espace partenaire.', 'Son taux est de 1 % sur chaque vente.'), '## Commission et reversements', '## Abonnement
L’inscription et l’ouverture du compte sont gratuites. Pour mettre ses articles en vente, le partenaire règle un abonnement de 5 000 FCFA par mois. Il n’y a pas de prélèvement automatique : chaque mois se paie depuis l’espace partenaire. Sans abonnement en cours, les articles ne sont plus proposés aux clients ; les commandes déjà payées restent à honorer.

## Commission et reversements')
  where slug = 'conditions-partenaires' and body like '%Son taux est indiqué dans l’espace partenaire.%';
