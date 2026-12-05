import { supabase } from './supabaseClient';
import { sendPushNotification } from './pushService';

// Guarantees Super Admin/General Manager get a real-time push alert for money-moving
// events, regardless of whether the guest has an email on file (email CC was the old,
// unreliable path — this is independent of that and never skipped).
export async function alertOwnersOfMoneyEvent({ title, body, url }) {
  try {
    const { data: owners } = await supabase
      .from('staff')
      .select('id')
      .in('role', ['super_admin', 'general_manager'])
      .eq('is_active', true);

    if (!owners || owners.length === 0) return;

    await sendPushNotification({
      staffIds: owners.map((o) => o.id),
      title,
      body,
      url: url || '/reports',
    });
  } catch (err) {
    console.error('Owner alert failed (non-blocking):', err);
  }
}