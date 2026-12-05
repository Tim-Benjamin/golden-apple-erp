import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { recordItemSale } from './inventoryService';

const PAYMENT_METHODS = ['cash', 'momo', 'pos', 'bank_transfer', 'stripe'];

export default function RecordSaleModal({ items, onClose, onRecorded }) {
  const { staffProfile } = useAuth();
  const [form, setForm] = useState({ item_id: '', quantity: 1, unit_price: '', payment_method: 'cash', reference: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const selectedItem = items.find((i) => i.id === form.item_id);

  function handleItemChange(itemId) {
    const item = items.find((i) => i.id === itemId);
    setForm({ ...form, item_id: itemId, unit_price: item?.selling_price ?? '' });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.item_id || !form.unit_price) {
      setError('Please select an item and confirm the price.');
      return;
    }
    if (selectedItem && Number(form.quantity) > Number(selectedItem.quantity_on_hand)) {
      setError(`Only ${selectedItem.quantity_on_hand} ${selectedItem.unit}(s) in stock.`);
      return;
    }
    setSaving(true);
    setError('');
    try {
      await recordItemSale({
        item_id: form.item_id,
        quantity: parseFloat(form.quantity),
        unit_price: parseFloat(form.unit_price),
        payment_method: form.payment_method,
        reference: form.reference,
        sold_by: staffProfile.id,
      });
      onRecorded();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const totalPreview = form.quantity && form.unit_price ? (Number(form.quantity) * Number(form.unit_price)).toFixed(2) : '0.00';

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Record Item Sale</h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          <label>
            Item
            <select required value={form.item_id} onChange={(e) => handleItemChange(e.target.value)}>
              <option value="">Select an item...</option>
              {items.map((i) => (
                <option key={i.id} value={i.id} disabled={i.quantity_on_hand <= 0}>
                  {i.name} ({i.quantity_on_hand} {i.unit} in stock)
                </option>
              ))}
            </select>
          </label>

          <div className="form-grid">
            <label>
              Quantity
              <input type="number" min="0.01" step="0.01" required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
            </label>
            <label>
              Unit Price (GH₵)
              <input type="number" min="0" step="0.01" required value={form.unit_price} onChange={(e) => setForm({ ...form, unit_price: e.target.value })} />
            </label>
          </div>

          <p style={{ fontSize: '0.85rem', color: 'var(--color-gold)', fontWeight: 600 }}>
            Total: GH₵{totalPreview}
          </p>

          <label>
            Payment Method
            <select value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })}>
              {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m.replace('_', ' ')}</option>)}
            </select>
          </label>

          <label>
            Reference / Notes (optional)
            <input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder="e.g. Room R4 guest" />
          </label>

          {error && <p className="modal-error">{error}</p>}

          <div className="modal-actions">
            <button type="button" className="modal-btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="modal-btn-primary" disabled={saving}>
              {saving ? 'Recording...' : 'Record Sale'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}