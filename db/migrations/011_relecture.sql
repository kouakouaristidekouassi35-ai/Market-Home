-- Relecture équitable des paiements en attente : les plus anciennement relus d'abord.
alter table payments add column checked_at timestamptz;
alter table subscriptions add column checked_at timestamptz;
create index if not exists payments_ouverts on payments(provider, amount, created_at) where provider_ref is not null and status not in ('succeeded','refunded','partially_refunded');
