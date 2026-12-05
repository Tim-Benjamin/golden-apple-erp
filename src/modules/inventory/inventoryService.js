import { supabase } from '../../lib/supabaseClient';
import { logActivity } from '../../lib/activityLog';

export async function fetchInventoryItems() {
  const { data, error } = await supabase
    .from('inventory_items')
    .select('*')
    .order('category')
    .order('name');

  if (error) throw error;
  return data;
}

export async function createInventoryItem(item) {
  const { data, error } = await supabase
    .from('inventory_items')
    .insert(item)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateInventoryItem(itemId, updates) {
  const { data, error } = await supabase
    .from('inventory_items')
    .update(updates)
    .eq('id', itemId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function recordStockMovement(movement) {
  const { data, error } = await supabase
    .from('stock_movements')
    .insert(movement)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function fetchItemMovementHistory(itemId) {
  const { data, error } = await supabase
    .from('stock_movements')
    .select('*, staff(full_name)')
    .eq('item_id', itemId)
    .order('created_at', { ascending: false })
    .limit(20);

  if (error) throw error;
  return data;
}

// ============================================
// ITEM SALES (guest purchases — kept separate from room income)
// ============================================

export async function recordItemSale(sale) {
  const totalAmount = Number(sale.quantity) * Number(sale.unit_price);

  const { data, error } = await supabase
    .from('inventory_sales')
    .insert({
      item_id: sale.item_id,
      quantity: sale.quantity,
      unit_price: sale.unit_price,
      total_amount: totalAmount,
      payment_method: sale.payment_method,
      reference: sale.reference || null,
      sold_by: sale.sold_by,
    })
    .select('*, item:inventory_items(name)')
    .single();

  if (error) throw error;

  logActivity({
    actorId: sale.sold_by,
    action: 'item_sold',
    entityTable: 'inventory_sales',
    entityId: data.id,
    details: { item: data.item?.name, quantity: sale.quantity, amount: totalAmount, method: sale.payment_method },
  });

  return data;
}

export async function fetchSalesLog({ fromDate = '', toDate = '', itemId = 'all', method = 'all' } = {}) {
  let query = supabase
    .from('inventory_sales')
    .select('*, item:inventory_items(name, category), seller:staff(full_name)')
    .order('sold_at', { ascending: false });

  if (fromDate) query = query.gte('sold_at', `${fromDate}T00:00:00.000Z`);
  if (toDate) query = query.lte('sold_at', `${toDate}T23:59:59.999Z`);
  if (itemId !== 'all') query = query.eq('item_id', itemId);
  if (method !== 'all') query = query.eq('payment_method', method);

  const { data, error } = await query;
  if (error) throw error;
  return data;
}

// Per-item revenue summary — total sold, total revenue, estimated profit using
// each item's current unit_cost (an approximation, since we don't snapshot
// historical cost per sale).
export async function fetchItemRevenueSummary({ fromDate = '', toDate = '' } = {}) {
  let query = supabase.from('inventory_sales').select('item_id, quantity, total_amount, item:inventory_items(name, unit_cost)');

  if (fromDate) query = query.gte('sold_at', `${fromDate}T00:00:00.000Z`);
  if (toDate) query = query.lte('sold_at', `${toDate}T23:59:59.999Z`);

  const { data, error } = await query;
  if (error) throw error;

  const grouped = {};
  (data ?? []).forEach((s) => {
    const key = s.item_id;
    if (!grouped[key]) {
      grouped[key] = { itemId: key, name: s.item?.name ?? 'Unknown', quantitySold: 0, revenue: 0, unitCost: Number(s.item?.unit_cost ?? 0) };
    }
    grouped[key].quantitySold += Number(s.quantity);
    grouped[key].revenue += Number(s.total_amount);
  });

  return Object.values(grouped)
    .map((row) => ({
      ...row,
      estimatedCost: row.quantitySold * row.unitCost,
      estimatedProfit: row.revenue - row.quantitySold * row.unitCost,
    }))
    .sort((a, b) => b.revenue - a.revenue);
}

export async function fetchSalesByPaymentMethod({ fromDate = '', toDate = '' } = {}) {
  let query = supabase.from('inventory_sales').select('payment_method, total_amount');

  if (fromDate) query = query.gte('sold_at', `${fromDate}T00:00:00.000Z`);
  if (toDate) query = query.lte('sold_at', `${toDate}T23:59:59.999Z`);

  const { data, error } = await query;
  if (error) throw error;

  const grouped = {};
  (data ?? []).forEach((s) => {
    grouped[s.payment_method] = (grouped[s.payment_method] || 0) + Number(s.total_amount);
  });

  return Object.entries(grouped).map(([name, value]) => ({ name: name.replace('_', ' '), value }));
}