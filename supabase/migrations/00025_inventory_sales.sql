-- ============================================
-- INVENTORY ITEM SALES (guest purchases of stock items — drinks, snacks, etc.)
-- Deliberately a SEPARATE table from `payments`/`charges` so this revenue never
-- gets mixed into room income figures on the Dashboard or Reports.
-- ============================================

alter table inventory_items add column if not exists selling_price numeric(10,2);

create table inventory_sales (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references inventory_items(id),
  quantity numeric(10,2) not null,
  unit_price numeric(10,2) not null,
  total_amount numeric(10,2) not null,
  payment_method payment_method not null,
  reference text,
  sold_by uuid references staff(id),
  sold_at timestamptz default now()
);

alter table inventory_sales enable row level security;

-- Same roles who manage inventory day-to-day can see and record sales
-- (they need to, since they're the ones physically selling the item and
-- must know the price) — but front desk, housekeeping, security, etc. never
-- see this table at all, matching the "money stays with the people who need it
-- to do their job, hidden from everyone else" approach used across the app.
create policy "inventory_sales_select_relevant_roles"
  on inventory_sales for select
  using (current_user_role() in ('super_admin', 'general_manager', 'store_manager', 'kitchen_staff', 'accountant', 'auditor'));

create policy "inventory_sales_insert_relevant_roles"
  on inventory_sales for insert
  with check (current_user_role() in ('super_admin', 'general_manager', 'store_manager', 'kitchen_staff'));

-- Deliberately no update/delete policy — a recorded sale is permanent, matching
-- the same immutability principle used for room payments.

-- Auto-decrement stock when a sale is recorded
create or replace function apply_inventory_sale()
returns trigger as $$
begin
  update inventory_items
  set quantity_on_hand = greatest(0, quantity_on_hand - new.quantity)
  where id = new.item_id;
  return new;
end;
$$ language plpgsql security definer set search_path = public;

create trigger trg_apply_inventory_sale
  after insert on inventory_sales
  for each row execute function apply_inventory_sale();