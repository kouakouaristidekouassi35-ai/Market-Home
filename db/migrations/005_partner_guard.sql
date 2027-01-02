-- Un partenaire modifie sa fiche, jamais son statut, sa commission ni son identité commerciale interne
create or replace function guard_partner() returns trigger language plpgsql as $$
begin
  if not app_sys() and current_user = 'mh_app' and (new.status, new.commission_rate, new.is_house, new.is_demo, new.slug, new.approved_at) is distinct from (old.status, old.commission_rate, old.is_house, old.is_demo, old.slug, old.approved_at)
  then raise exception 'champ réservé à l''administration' using errcode = 'insufficient_privilege'; end if;
  return new;
end $$;
create trigger partners_guard before update on partners for each row execute function guard_partner();
-- Un partenaire ne met pas lui-même ses articles en avant
create or replace function guard_featured() returns trigger language plpgsql as $$
begin
  if not app_sys() and current_user = 'mh_app' then
    if tg_op = 'INSERT' then new.is_featured = false; new.is_demo = false;
    else new.is_featured = old.is_featured; new.is_demo = old.is_demo; end if;
  end if;
  return new;
end $$;
create trigger products_guard before insert or update on products for each row execute function guard_featured();
create trigger meals_guard before insert or update on meals for each row execute function guard_featured();
