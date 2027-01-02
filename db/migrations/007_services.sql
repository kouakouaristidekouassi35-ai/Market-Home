-- Univers Service : prestations numériques et demandes de devis
create table services (
  id uuid primary key default gen_random_uuid(), slug text not null unique, name text not null,
  family text not null check (family in ('web','design','video','marketing')),
  shape text not null default 'site' check (shape in ('site','boutique','mobile','identite','visuels','video','social','recherche')),
  tagline text not null, description text, deliverables text,
  price_from int check (price_from is null or price_from > 0), delay text, image_id uuid references media(id) on delete set null,
  is_active boolean not null default true, is_featured boolean not null default false, is_demo boolean not null default false,
  sort int not null default 100, created_at timestamptz not null default now()
);
create table service_requests (
  id uuid primary key default gen_random_uuid(), number bigint generated always as identity (start with 1001) unique,
  service_id uuid references services(id) on delete set null, service_name text,
  user_id uuid references users(id) on delete set null,
  name text not null, phone text not null, email text, budget text, deadline text, message text not null,
  status text not null default 'new' check (status in ('new','contacted','quoted','accepted','done','closed')),
  quote_amount int check (quote_amount is null or quote_amount > 0), reply text, admin_note text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on service_requests(user_id, created_at desc);
create index on service_requests(status, created_at desc);
alter table services enable row level security;
alter table service_requests enable row level security;
create policy pub on services for select using (is_active and (not is_demo or setting('demo_visible') = 'oui') or app_sys());
create policy sys on services using (app_sys()) with check (app_sys());
create policy sys on service_requests using (app_sys()) with check (app_sys());
grant select, insert, update, delete on services, service_requests to mh_app;
grant usage on all sequences in schema public to mh_app;
-- Le client lit ses demandes par cette vue : la note interne n'y figure pas
create view v_my_requests as select id, number, service_name, budget, deadline, message, status, quote_amount, reply, created_at, updated_at
  from service_requests where user_id = app_uid();
grant select on v_my_requests to mh_app;

create or replace function request_changed() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at = now();
  if new.user_id is not null and (new.status, new.reply, new.quote_amount) is distinct from (old.status, old.reply, old.quote_amount) then
    insert into notifications(user_id, title, body, href) values (new.user_id, 'Demande de devis n° ' || new.number,
      case new.status when 'contacted' then 'Notre équipe a pris votre demande en charge.' when 'quoted' then 'Votre devis est disponible.' when 'accepted' then 'Votre projet est lancé.'
        when 'done' then 'Votre projet est livré.' when 'closed' then 'Votre demande est close.' else 'Votre demande a été mise à jour.' end, '/compte/demandes');
  end if;
  return new;
end $$;
create trigger requests_changed before update on service_requests for each row execute function request_changed();
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on services, service_requests, v_my_requests from anon, authenticated; end if;
end $$;
