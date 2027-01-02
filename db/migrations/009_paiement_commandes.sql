-- Commandes réellement couvertes par chaque paiement : seule une commande couverte peut être remboursée.
alter table payments add column order_ids uuid[] not null default '{}';
update payments p set order_ids = coalesce((
  select array_agg(o.id) from orders o where o.checkout_id = p.checkout_id
    and not exists (select 1 from order_events e where e.order_id = o.id and e.to_status = 'cancelled' and e.created_at < p.created_at)), '{}');
