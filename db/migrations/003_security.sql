-- Row Level Security. Le serveur se connecte avec le rôle limité mh_app et déclare
-- qui agit (app.uid / app.scope) au début de chaque transaction. Sans déclaration,
-- aucune donnée privée n'est lisible : un oubli de filtre dans le code ne fuit rien.
create or replace function app_uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
create or replace function app_sys() returns boolean language sql stable as $$ select coalesce(current_setting('app.scope', true), '') in ('system','staff') $$;
create or replace function app_member(p uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from partner_members where partner_id = p and user_id = app_uid()) $$;
create or replace function app_carries(o uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from deliveries d join delivery_agents a on a.id = d.agent_id where d.order_id = o and a.user_id = app_uid() and a.is_active) $$;

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
  -- Réservé au système et à l'administration
  foreach t in array array['users','user_roles','sessions','password_resets','rate_limits','audit_log','payment_events','refunds','checkouts','carts','cart_items','profiles','delivery_agents'] loop
    execute format('create policy sys on %I using (app_sys()) with check (app_sys())', t);
  end loop;
  -- Catalogue et référentiels : lecture publique, écriture système
  foreach t in array array['roles','cities','communes','districts','delivery_zones','units','categories','settings','banners','contents'] loop
    execute format('create policy pub on %I for select using (true)', t);
    execute format('create policy sys on %I using (app_sys()) with check (app_sys())', t);
  end loop;
  -- Données propres au vendeur, lisibles par tous
  foreach t in array array['restaurants','products','meals','promotions','partner_zones'] loop
    execute format('create policy pub on %I for select using (true)', t);
    execute format('create policy own on %I using (app_sys() or app_member(partner_id)) with check (app_sys() or app_member(partner_id))', t);
  end loop;
  -- Strictement personnelles
  foreach t in array array['addresses','favorites','notifications'] loop
    execute format('create policy own on %I using (app_sys() or user_id = app_uid()) with check (app_sys() or user_id = app_uid())', t);
  end loop;
end $$;

create policy self on profiles using (user_id = app_uid()) with check (user_id = app_uid());
create policy self on users for select using (id = app_uid());
create policy self on delivery_agents for select using (user_id = app_uid());
create policy pub on partners for select using (status = 'approved' or app_sys() or app_member(id));
create policy own on partners for update using (app_sys() or app_member(id)) with check (app_sys() or app_member(id));
create policy sys on partners using (app_sys()) with check (app_sys());
create policy own on partner_members for select using (user_id = app_uid());
create policy sys on partner_members using (app_sys()) with check (app_sys());
create policy own on partner_documents for select using (app_member(partner_id));
create policy sys on partner_documents using (app_sys()) with check (app_sys());

create policy pub on media for select using (not is_private or app_sys() or app_member(partner_id));
create policy own on media for insert with check (app_sys() or app_member(partner_id));
create policy sys on media using (app_sys()) with check (app_sys());

create policy pub on restaurant_hours for select using (true);
create policy own on restaurant_hours using (app_sys() or exists (select 1 from restaurants r where r.id = restaurant_id and app_member(r.partner_id)))
  with check (app_sys() or exists (select 1 from restaurants r where r.id = restaurant_id and app_member(r.partner_id)));
create policy pub on product_images for select using (true);
create policy own on product_images using (app_sys() or exists (select 1 from products p where p.id = product_id and app_member(p.partner_id)))
  with check (app_sys() or exists (select 1 from products p where p.id = product_id and app_member(p.partner_id)));
create policy pub on product_variants for select using (true);
create policy own on product_variants using (app_sys() or exists (select 1 from products p where p.id = product_id and app_member(p.partner_id)))
  with check (app_sys() or exists (select 1 from products p where p.id = product_id and app_member(p.partner_id)));
create policy pub on inventory for select using (true);
create policy own on inventory using (app_sys() or exists (select 1 from product_variants v join products p on p.id = v.product_id where v.id = variant_id and app_member(p.partner_id)))
  with check (app_sys() or exists (select 1 from product_variants v join products p on p.id = v.product_id where v.id = variant_id and app_member(p.partner_id)));
create policy own on stock_movements using (app_sys() or exists (select 1 from product_variants v join products p on p.id = v.product_id where v.id = variant_id and app_member(p.partner_id)))
  with check (app_sys() or exists (select 1 from product_variants v join products p on p.id = v.product_id where v.id = variant_id and app_member(p.partner_id)));
create policy pub on meal_options for select using (true);
create policy own on meal_options using (app_sys() or exists (select 1 from meals m where m.id = meal_id and app_member(m.partner_id)))
  with check (app_sys() or exists (select 1 from meals m where m.id = meal_id and app_member(m.partner_id)));
create policy pub on meal_option_values for select using (true);
create policy own on meal_option_values using (app_sys() or exists (select 1 from meal_options o join meals m on m.id = o.meal_id where o.id = option_id and app_member(m.partner_id)))
  with check (app_sys() or exists (select 1 from meal_options o join meals m on m.id = o.meal_id where o.id = option_id and app_member(m.partner_id)));

-- Commandes : client, vendeur concerné, livreur affecté. Écriture : système seulement.
create policy see on orders for select using (user_id = app_uid() or app_member(partner_id) or app_carries(id));
create policy sys on orders using (app_sys()) with check (app_sys());
create policy see on order_items for select using (exists (select 1 from orders o where o.id = order_id));
create policy sys on order_items using (app_sys()) with check (app_sys());
create policy see on order_events for select using (exists (select 1 from orders o where o.id = order_id));
create policy sys on order_events using (app_sys()) with check (app_sys());
create policy see on deliveries for select using (exists (select 1 from orders o where o.id = order_id));
create policy sys on deliveries using (app_sys()) with check (app_sys());
create policy see on payments for select using (user_id = app_uid());
create policy sys on payments using (app_sys()) with check (app_sys());
create policy see on commissions for select using (app_member(partner_id));
create policy sys on commissions using (app_sys()) with check (app_sys());
create policy see on payouts for select using (app_member(partner_id));
create policy sys on payouts using (app_sys()) with check (app_sys());
create policy pub on reviews for select using (status = 'published' or user_id = app_uid());
create policy sys on reviews using (app_sys()) with check (app_sys());

grant usage on schema public to mh_app;
grant select, insert, update, delete on all tables in schema public to mh_app;
grant usage on all sequences in schema public to mh_app;
grant execute on all functions in schema public to mh_app;
alter default privileges in schema public grant select, insert, update, delete on tables to mh_app;
alter default privileges in schema public grant usage on sequences to mh_app;
-- Supabase expose le schéma public par son API : on ferme cet accès, tout passe par notre serveur.
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on all tables in schema public from anon, authenticated;
    revoke execute on all functions in schema public from anon, authenticated;
    alter default privileges in schema public revoke all on tables from anon, authenticated;
  end if;
end $$;
