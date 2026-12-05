// Real weekly occupancy — how many rooms were occupied each of the last 7 days,
// based on reservations that were actually checked in during that window.
export async function fetchRealOccupancyTrend() {
  const { data: rooms } = await supabase.from('rooms').select('id');
  const totalRooms = rooms?.length ?? 0;

  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d);
  }

  const startISO = days[0].toISOString().slice(0, 10);
  const endISO = days[days.length - 1].toISOString().slice(0, 10);

  const { data: reservations } = await supabase
    .from('reservations')
    .select('room_id, check_in_date, check_out_date, status')
    .in('status', ['checked_in', 'checked_out'])
    .lte('check_in_date', endISO)
    .gte('check_out_date', startISO);

  return days.map((d) => {
    const dateISO = d.toISOString().slice(0, 10);
    const occupiedRoomIds = new Set(
      (reservations ?? [])
        .filter((r) => dateISO >= r.check_in_date && dateISO < r.check_out_date)
        .map((r) => r.room_id)
    );
    return {
      day: d.toLocaleDateString('default', { weekday: 'short' }),
      occupied: occupiedRoomIds.size,
      vacant: totalRooms,
    };
  });
}

// Real booking source breakdown — all reservations in the last 90 days, grouped
// by how the guest booked (Direct, WhatsApp, Booking.com, etc.)
export async function fetchRealBookingSourceBreakdown() {
  const ninetyDaysAgo = new Date();
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

  const { data, error } = await supabase
    .from('reservations')
    .select('booking_source')
    .gte('created_at', ninetyDaysAgo.toISOString());

  if (error) throw error;

  const counts = {};
  (data ?? []).forEach((r) => {
    counts[r.booking_source] = (counts[r.booking_source] || 0) + 1;
  });

  return Object.entries(counts).map(([name, value]) => ({ name: name.replace('_', ' '), value }));
}