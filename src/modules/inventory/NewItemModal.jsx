import { useState } from 'react';
import { createInventoryItem, updateInventoryItem } from './inventoryService';

const CATEGORIES = ['food', 'drinks', 'cleaning_supplies', 'guest_supplies', 'office_supplies', 'furniture', 'maintenance_items'];

export default function NewItemModal({ item, onClose, onCreated }) {
  const isEditing = !!item;

  const [form, setForm] = useState({
    name: item?.name ?? '',
    category: item?.category ?? 'food',
    unit: item?.unit ?? '',
    quantity_on_hand: item?.quantity_on_hand ?? 0,
    low_stock_threshold: item?.low_stock_threshold ?? 5,
    expiry_date: item?.expiry_date ?? '',
    unit_cost: item?.unit_cost ?? '',
    selling_price: item?.selling_price ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        name: form.name,
        category: form.category,
        unit: form.unit || 'unit',
        low_stock_threshold: parseFloat(form.low_stock_threshold) || 5,
        expiry_date: form.expiry_date || null,
        unit_cost: form.unit_cost ? parseFloat(form.unit_cost) : null,
        selling_price: form.selling_price ? parseFloat(form.selling_price) : null,
      };

      if (isEditing) {
        await updateInventoryItem(item.id, payload);
      } else {
        await createInventoryItem({ ...payload, quantity_on_hand: parseFloat(form.quantity_on_hand) || 0 });
      }

      onCreated();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{isEditing ? `Edit ${item.name}` : 'New Inventory Item'}</h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          <label>
            Item Name
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>

          <label>
            Category
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c.replace('_', ' ')}</option>)}
            </select>
          </label>

          <label>
            Unit (e.g. bottle, kg, pack)
            <input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="unit" />
          </label>

          {!isEditing && (
            <label>
              Starting Quantity
              <input type="number" step="0.01" value={form.quantity_on_hand} onChange={(e) => setForm({ ...form, quantity_on_hand: e.target.value })} />
            </label>
          )}

          <label>
            Low Stock Threshold
            <input type="number" step="0.01" value={form.low_stock_threshold} onChange={(e) => setForm({ ...form, low_stock_threshold: e.target.value })} />
          </label>

          <label>
            Expiry Date (optional)
            <input type="date" value={form.expiry_date} onChange={(e) => setForm({ ...form, expiry_date: e.target.value })} />
          </label>

          <div className="form-grid">
            <label>
              Unit Cost GH₵ (optional)
              <input type="number" step="0.01" value={form.unit_cost} onChange={(e) => setForm({ ...form, unit_cost: e.target.value })} />
            </label>
            <label>
              Selling Price GH₵ (optional)
              <input type="number" step="0.01" value={form.selling_price} onChange={(e) => setForm({ ...form, selling_price: e.target.value })} />
            </label>
          </div>

          {error && <p className="modal-error">{error}</p>}

          <div className="modal-actions">
            <button type="button" className="modal-btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="modal-btn-primary" disabled={saving}>
              {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}