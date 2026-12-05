-- ============================================
-- TRANSACTION INTEGRITY: once a charge or payment is recorded, it becomes
-- permanent. Front desk (and other operational roles) can still INSERT new
-- charges/payments — that's core to their job — but only Super Admin and
-- General Manager can UPDATE or DELETE an existing one. Refunds are removed
-- from front desk entirely: only Super Admin / General Manager can issue one.
-- ============================================

-- CHARGES
drop policy if exists "charges_write_front_desk_and_up" on charges;

create policy "charges_insert_reservation_roles"
  on charges for insert
  with check (current_user_role() in ('super_admin', 'general_manager', 'assistant_manager', 'front_desk'));

create policy "charges_update_admin_only"
  on charges for update
  using (current_user_role() in ('super_admin', 'general_manager'))
  with check (current_user_role() in ('super_admin', 'general_manager'));

create policy "charges_delete_admin_only"
  on charges for delete
  using (current_user_role() in ('super_admin', 'general_manager'));

-- PAYMENTS
drop policy if exists "payments_write_front_desk_and_up" on payments;

create policy "payments_insert_reservation_roles"
  on payments for insert
  with check (current_user_role() in ('super_admin', 'general_manager', 'assistant_manager', 'front_desk', 'accountant'));

create policy "payments_update_admin_only"
  on payments for update
  using (current_user_role() in ('super_admin', 'general_manager'))
  with check (current_user_role() in ('super_admin', 'general_manager'));

create policy "payments_delete_admin_only"
  on payments for delete
  using (current_user_role() in ('super_admin', 'general_manager'));

-- REFUNDS: removed from front desk entirely — manager/admin only, full stop
drop policy if exists "refunds_write_front_desk_and_up" on refunds;

create policy "refunds_write_admin_only"
  on refunds for all
  using (current_user_role() in ('super_admin', 'general_manager'))
  with check (current_user_role() in ('super_admin', 'general_manager'));