-- Expose uniquement « Prénom N. » pour les avis publiés
create or replace function review_author(u uuid) returns text language sql stable security definer set search_path = public as $$
  select split_part(full_name, ' ', 1) || coalesce(' ' || nullif(left(split_part(full_name, ' ', 2), 1), '') || '.', '') from profiles where user_id = u
$$;
grant execute on function review_author(uuid) to mh_app;
