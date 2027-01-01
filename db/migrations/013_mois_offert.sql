-- Un mois de vente offert : compte comme un abonnement, et un mois payé entre-temps s'ajoute à la suite
alter table partners add free_until timestamptz, add free_reminded int not null default 0;

create or replace function guard_partner() returns trigger language plpgsql as $$
begin
  if not app_sys() and current_user = 'mh_app' and (new.status, new.commission_rate, new.is_house, new.is_demo, new.slug, new.approved_at, new.paid_until, new.free_until) is distinct from (old.status, old.commission_rate, old.is_house, old.is_demo, old.slug, old.approved_at, old.paid_until, old.free_until)
  then raise exception 'champ réservé à l''administration' using errcode = 'insufficient_privilege'; end if;
  return new;
end $$;

-- Offre du 1er janvier 2027 : 30 jours pour les restaurants repris de l'ancien site
with offert as (
  update partners p set free_until = now() + interval '30 days', paid_until = greatest(paid_until, now() + interval '30 days')
  where status = 'approved' and type in ('restaurant', 'fast_food', 'patisserie') and not is_house and not is_demo
    and exists (select 1 from audit_log a where a.action = 'reprise.vendeur' and a.entity_id = p.id::text)
  returning id, free_until)
insert into audit_log(action, entity, entity_id, data) select 'abonnement.offert', 'partners', id, jsonb_build_object('jusqu_au', free_until) from offert;
