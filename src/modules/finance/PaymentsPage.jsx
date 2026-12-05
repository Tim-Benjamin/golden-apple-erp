import { useState } from 'react';
import { useAsyncData } from '../../hooks/useAsyncData';
import { fetchAllPayments } from './paymentsService';
import { TableRowSkeleton } from '../../components/shared/Skeleton';
import { exportToCSV } from '../../lib/csvExport';
import './PaymentsPage.css';

const PAYMENT_METHODS = ['cash', 'momo', 'pos', 'bank_transfer', 'stripe'];

export default function PaymentsPage() {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [method, setMethod] = useState('all');
  const [search, setSearch] = useState('');

  const { data: payments, loading } = useAsyncData(
    () => fetchAllPayments({ fromDate, toDate, method, search }),
    [fromDate, toDate, method, search]
  );

  const total = payments?.reduce((sum, p) => sum + Number(p.amount), 0) ?? 0;
  const byMethod = {};
  payments?.forEach((p) => { byMethod[p.method] = (byMethod[p.method] || 0) + Number(p.amount); });

  function handleExport() {
    if (!payments || payments.length === 0) return;
    const rows = payments.map((p) => ({
      Date: new Date(p.created_at).toLocaleString(),
      Guest: p.reservation?.guest?.full_name ?? '',
      Room: p.reservation?.room?.room_number ?? '',
      Method: p.method,
      Reference: p.reference ?? '',
      ReceivedBy: p.received_by_staff?.full_name ?? '',
      Amount: Number(p.amount).toFixed(2),
    }));
    exportToCSV(`golden-apple-payments-${new Date().toISOString().slice(0, 10)}.csv`, rows);
  }

  const hasFilters = fromDate || toDate || method !== 'all' || search;

  return (
    <div>
      <div className="page-header-row">
        <div>
          <h1 className="page-title">Payments</h1>
          <p className="page-subtitle">
            {!loading && `${payments.length} payment${payments.length !== 1 ? 's' : ''} · GH₵${total.toLocaleString()} total`}
          </p>
        </div>
        <button className="modal-btn-secondary" onClick={handleExport}>Export CSV</button>
      </div>

      {!loading && payments.length > 0 && (
        <div className="payments-method-summary">
          {PAYMENT_METHODS.map((m) => (
            <div key={m} className="payments-method-chip">
              <span className="table-capitalize">{m.replace('_', ' ')}</span>
              <strong>GH₵{(byMethod[m] ?? 0).toLocaleString()}</strong>
            </div>
          ))}
        </div>
      )}

      <div className="res-filter-bar">
        <input
          type="text"
          className="res-filter-search"
          placeholder="Search guest, room, or reference..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="res-filter-select" value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="all">All Methods</option>
          {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m.replace('_', ' ')}</option>)}
        </select>
        <label className="res-filter-date-label">
          From
          <input type="date" className="res-filter-date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
        </label>
        <label className="res-filter-date-label">
          To
          <input type="date" className="res-filter-date" min={fromDate} value={toDate} onChange={(e) => setToDate(e.target.value)} />
        </label>
        {hasFilters && (
          <button className="res-filter-clear" onClick={() => { setFromDate(''); setToDate(''); setMethod('all'); setSearch(''); }}>
            Clear Filters
          </button>
        )}
      </div>

      <div className="table-wrapper">
        <table className="data-table">
          <thead>
            <tr>
              <th>Date &amp; Time</th>
              <th>Guest</th>
              <th>Room</th>
              <th>Method</th>
              <th>Reference</th>
              <th>Received By</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 8 }).map((_, i) => <TableRowSkeleton key={i} columns={7} />)
            ) : payments?.length === 0 ? (
              <tr><td colSpan={7} className="table-empty">No payments match these filters.</td></tr>
            ) : (
              payments?.map((p) => (
                <tr key={p.id}>
                  <td>{new Date(p.created_at).toLocaleString()}</td>
                  <td>{p.reservation?.guest?.full_name ?? '—'}</td>
                  <td>{p.reservation?.room?.room_number ?? '—'}</td>
                  <td className="table-capitalize">{p.method.replace('_', ' ')}</td>
                  <td>{p.reference || '—'}</td>
                  <td>{p.received_by_staff?.full_name ?? '—'}</td>
                  <td style={{ color: 'var(--color-gold)', fontWeight: 500 }}>GH₵{Number(p.amount).toFixed(2)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}