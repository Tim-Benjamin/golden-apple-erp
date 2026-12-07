import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';

const PAYMENT_METHODS = ['cash', 'momo', 'pos', 'bank_transfer', 'stripe'];
// Must match the database: refunds are Super Admin only (migration 00025).
const REFUND_ROLES = ['super_admin'];

export default function RefundModal({ reservation, totalPaid, onClose, onConfirm }) {
  const { role } = useAuth();
  const canRefund = REFUND_ROLES.includes(role);
  const needsRefund = totalPaid > 0;

  const [issueRefund, setIssueRefund] = useState(needsRefund && canRefund);
  const [form, setForm] = useState({ amount: totalPaid, method: 'cash', reason: '' });
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    await onConfirm(issueRefund ? { amount: parseFloat(form.amount), method: form.method, reason: form.reason } : null);
    setSaving(false);
  }

  // A paid reservation being cancelled by someone who can't issue refunds —
  // block them here with a clear explanation instead of a confusing database error.
  if (needsRefund && !canRefund) {
    return (
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal-card" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <h2>Manager Approval Needed</h2>
            <button className="modal-close" onClick={onClose}>×</button>
          </div>
          <p style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)', marginBottom: '0.5rem' }}>
            This reservation has a payment of GH₵{totalPaid.toFixed(2)} recorded. Cancelling it and issuing
            a refund requires Super Admin approval.
          </p>
          <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
            Please ask the Super Admin to process this cancellation, or leave the reservation as-is.
          </p>
          <div className="modal-actions">
            <button className="modal-btn-primary" onClick={onClose}>Understood</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Cancel Reservation</h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <p style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)', marginBottom: '1rem' }}>
          {reservation.guest?.full_name} — Room {reservation.room?.room_number}
        </p>

        {totalPaid > 0 && (
          <label className="checklist-item" style={{ marginBottom: '1rem' }}>
            <input type="checkbox" checked={issueRefund} onChange={(e) => setIssueRefund(e.target.checked)} />
            Issue a refund (Total paid: GH₵{totalPaid.toFixed(2)})
          </label>
        )}

        <form onSubmit={handleSubmit} className="modal-form">
          {issueRefund && totalPaid > 0 && (
            <>
              <label>
                Refund Amount (GH₵)
                <input
                  type="number"
                  step="0.01"
                  max={totalPaid}
                  required
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                />
              </label>
              <label>
                Refund Method
                <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
                  {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m.replace('_', ' ')}</option>)}
                </select>
              </label>
            </>
          )}

          <label>
            Reason for Cancellation
            <input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Optional" />
          </label>

          <div className="modal-actions">
            <button type="button" className="modal-btn-secondary" onClick={onClose}>Back</button>
            <button type="submit" className="modal-btn-primary" disabled={saving} style={{ background: 'var(--color-danger)' }}>
              {saving ? 'Cancelling...' : 'Confirm Cancellation'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}