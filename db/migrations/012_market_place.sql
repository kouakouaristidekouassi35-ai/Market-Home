-- Market Place ouvert ou fermé. Fermé, aucun produit n'est proposé ni vendu ; vendeurs et articles restent enregistrés.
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
where p.is_active and (not p.is_demo or setting('demo_visible') = 'oui') and setting('market_place') is distinct from 'non';
