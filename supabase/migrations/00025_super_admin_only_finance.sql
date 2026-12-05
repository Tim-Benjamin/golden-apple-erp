-- ============================================
-- Super Admin is now the only role that can see the full financial picture.
-- Expenses (pure business costs, no operational front-desk need) and Refunds
-- (already sensitive) are restricted entirely. Charges/Payments keep broad
-- SELECT/INSERT so front desk can still handle an individual guest's
-- checkout — but editing/deleting an existing transaction is now Super
-- Admin only (tightened from Super Admin + General Manager).
-- ============================================

-- EXPENSES: Super Admin only, full stop
drop policy if exists "expenses_select_finance_roles" on expenses;
drop policy if exists "expenses_write_finance_roles" on expenses;

create policy "expenses_all_super_admin_only"
  on expenses for all
  using (current_user_role() = 'super_admin')
  with check (current_user_role() = 'super_admin');

-- REFUNDS: Super Admin only, full stop
drop policy if exists "refunds_select_finance_roles" on refunds;
drop policy if exists "refunds_write_admin_only" on refunds;

create policy "refunds_all_super_admin_only"
  on refunds for all
  using (current_user_role() = 'super_admin')
  with check (current_user_role() = 'super_admin');

-- CHARGES: tighten update/delete to Super Admin only
drop policy if exists "charges_update_admin_only" on charges;
drop policy if exists "charges_delete_admin_only" on charges;

create policy "charges_update_super_admin_only"
  on charges for update
  using (current_user_role() = 'super_admin')
  with check (current_user_role() = 'super_admin');

create policy "charges_delete_super_admin_only"
  on charges for delete
  using (current_user_role() = 'super_admin');

-- PAYMENTS: tighten update/delete to Super Admin only
drop policy if exists "payments_update_admin_only" on payments;
drop policy if exists "payments_delete_admin_only" on payments;

create policy "payments_update_super_admin_only"
  on payments for update
  using (current_user_role() = 'super_admin')
  with check (current_user_role() = 'super_admin');

create policy "payments_delete_super_admin_only"
  on payments for delete
  using (current_user_role() = 'super_admin');