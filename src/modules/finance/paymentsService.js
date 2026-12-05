import { supabase } from '../../lib/supabaseClient';

export async function fetchAllPayments({ fromDate = '', toDate = '', method = 'all', search = '' } = {}) {
  let query = supabase
    .from('payments')
    .select('*, received_by_staff:staff!payments_received_by_fkey(full_name), reservation:reservations(id, guest:guests(full_name), room:rooms(room_number))')
    .order('created_at', { ascending: false });

  if (fromDate) query = query.gte('created_at', `${fromDate}T00:00:00.000Z`);
  if (toDate) query = query.lte('created_at', `${toDate}T23:59:59.999Z`);
  if (method !== 'all') query = query.eq('method', method);

  const { data, error } = await query;
  if (error) throw error;

  if (!search) return data;

  const q = search.toLowerCase();
  return data.filter(
    (p) =>
      p.reservation?.guest?.full_name?.toLowerCase().includes(q) ||
      p.reservation?.room?.room_number?.toLowerCase().includes(q) ||
      p.reference?.toLowerCase().includes(q)
  );
}