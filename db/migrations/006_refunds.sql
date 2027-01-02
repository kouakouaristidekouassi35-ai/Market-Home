-- Un double paiement est remboursé sans être rattaché à une commande
alter table refunds alter column order_id drop not null;
create unique index refunds_double on refunds(payment_id) where order_id is null;
