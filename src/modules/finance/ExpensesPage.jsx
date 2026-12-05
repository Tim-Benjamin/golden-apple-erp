// guesthouse-erp/src/modules/finance/ExpensesPage.jsx
import { useMemo, useState } from 'react';
import { useAsyncData } from '../../hooks/useAsyncData';
import { fetchExpenses } from './financeService';
import { TableRowSkeleton } from '../../components/shared/Skeleton';
import NewExpenseModal from './NewExpenseModal';
import { exportToCSV } from '../../lib/csvExport';
import './ExpensesFilterBar.css';

const CATEGORIES = [
  'electricity', 'water', 'water_purchase', 'gas', 'internet', 'wifi_prepaid',
  'staff_salaries', 'staff_uniforms', 'purchases', 'food_items_purchase',
  'repairs', 'fuel', 'generator_fuel', 'bin_collection',
  'septic_tank_collection', 'marketing', 'other',
];
const METHODS = ['cash', 'momo', 'pos', 'bank_transfer', 'stripe'];

const pretty = (s) => (s || '').replace(/_/g, ' ');
const cap = (s) => pretty(s).replace(/\b\w/g, (c) => c.toUpperCase());

export default function ExpensesPage() {
  const [refreshKey, setRefreshKey] = useState(0);
  const { data: expenses, loading } = useAsyncData(fetchExpenses, [refreshKey]);
  const [showNewModal, setShowNewModal] = useState(false);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [method, setMethod] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (expenses || []).filter((e) => {
      if (category && e.category !== category) return false;
      if (method && e.payment_method !== method) return false;
      const d = (e.expense_date || '').slice(0, 10);
      if (from && d < from) return false;
      if (to && d > to) return false;
      if (q) {
        const hay = `${e.description || ''} ${e.staff?.full_name || ''} ${pretty(e.category)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [expenses, search, category, method, from, to]);

  const hasFilters = !!(search || category || method || from || to);
  const filteredTotal = filtered.reduce((sum, e) => sum + Number(e.amount), 0);

  function clearFilters() {
    setSearch(''); setCategory(''); setMethod(''); setFrom(''); setTo('');
  }

  function handleExport() {
    if (!filtered.length) return;
    const rows = filtered.map((e) => ({
      Date: e.expense_date,
      Category: pretty(e.category),
      Description: e.description || '',
      Method: pretty(e.payment_method),
      RecordedBy: e.staff?.full_name ?? '',
      Amount: Number(e.amount).toFixed(2),
    }));
    exportToCSV(`golden-apple-expenses-${new Date().toISOString().slice(0, 10)}.csv`, rows);
  }

  return (
    <div>
      <div className="page-header-row">
        <div>
          <h1 className="page-title">Expenses</h1>
          <p className="page-subtitle">
            {hasFilters ? 'Filtered total' : 'Total recorded'}: GH₵{filteredTotal.toLocaleString()}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem' }}>
          <button className="modal-btn-secondary" onClick={handleExport}>Export CSV</button>
          <button className="primary-btn" onClick={() => setShowNewModal(true)}>+ Record Expense</button>
        </div>
      </div>

      <div className="res-filter-bar">
        <input
          className="res-filter-search"
          placeholder="Search description or recorded by…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="res-filter-select" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{cap(c)}</option>)}
        </select>
        <select className="res-filter-select" value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="">All methods</option>
          {METHODS.map((m) => <option key={m} value={m}>{cap(m)}</option>)}
        </select>
        <label className="res-filter-date-label">
          From
          <input className="res-filter-date" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="res-filter-date-label">
          To
          <input className="res-filter-date" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
        </label>
        {hasFilters && <button className="res-filter-clear" onClick={clearFilters}>Clear Filters</button>}
        <span className="res-filter-count">
          {filtered.length} of {expenses?.length ?? 0} expenses · GH₵{filteredTotal.toLocaleString()}
        </span>
      </div>

      <div className="table-wrapper">
        <table className="data-table">
          <thead>
            <tr>
              <th>Date</th><th>Category</th><th>Description</th><th>Method</th><th>Recorded By</th><th>Amount</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 6 }).map((_, i) => <TableRowSkeleton key={i} columns={6} />)
            ) : filtered.length === 0 ? (
              <tr><td colSpan={6} className="table-empty">
                {hasFilters ? 'No expenses match your filters.' : 'No expenses recorded yet.'}
              </td></tr>
            ) : (
              filtered.map((e) => (
                <tr key={e.id}>
                  <td>{e.expense_date}</td>
                  <td className="table-capitalize">{pretty(e.category)}</td>
                  <td>{e.description || '—'}</td>
                  <td className="table-capitalize">{pretty(e.payment_method)}</td>
                  <td>{e.staff?.full_name ?? '—'}</td>
                  <td style={{ color: 'var(--color-gold)', fontWeight: 500 }}>GH₵{Number(e.amount).toFixed(2)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showNewModal && (
        <NewExpenseModal onClose={() => setShowNewModal(false)} onCreated={() => setRefreshKey((k) => k + 1)} />
      )}
    </div>
  );
}