import { useState } from 'react';
import { useAsyncData } from '../../hooks/useAsyncData';
import { fetchItemRevenueSummary, fetchSalesByPaymentMethod, fetchSalesLog } from './inventoryService';
import { fetchInventoryItems } from './inventoryService';
import { TableRowSkeleton, ChartCardSkeleton } from '../../components/shared/Skeleton';
import ExpenseBreakdownChart from '../../components/charts/ExpenseBreakdownChart';
import { exportToCSV } from '../../lib/csvExport';

export default function ItemRevenueTab() {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const { data: summary, loading: summaryLoading } = useAsyncData(() => fetchItemRevenueSummary({ fromDate, toDate }), [fromDate, toDate]);
  const { data: methodBreakdown, loading: methodLoading } = useAsyncData(() => fetchSalesByPaymentMethod({ fromDate, toDate }), [fromDate, toDate]);
  const { data: salesLog, loading: logLoading } = useAsyncData(() => fetchSalesLog({ fromDate, toDate }), [fromDate, toDate]);

  const totalRevenue = summary?.reduce((sum, r) => sum + r.revenue, 0) ?? 0;
  const totalProfit = summary?.reduce((sum, r) => sum + r.estimatedProfit, 0) ?? 0;

  function handleExport() {
    if (!salesLog || salesLog.length === 0) return;
    const rows = salesLog.map((s) => ({
      Date: new Date(s.sold_at).toLocaleString(),
      Item: s.item?.name ?? '',
      Quantity: s.quantity,
      UnitPrice: Number(s.unit_price).toFixed(2),
      Total: Number(s.total_amount).toFixed(2),
      Method: s.payment_method,
      SoldBy: s.seller?.full_name ?? '',
    }));
    exportToCSV(`golden-apple-item-sales-${new Date().toISOString().slice(0, 10)}.csv`, rows);
  }

  return (
    <div>
      <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginBottom: '1rem' }}>
        Revenue from item sales is tracked separately from room income and does not appear in
        the room-based Reports or Dashboard revenue figures.
      </p>

      <div className="res-filter-bar">
        <label className="res-filter-date-label">
          From
          <input type="date" className="res-filter-date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
        </label>
        <label className="res-filter-date-label">
          To
          <input type="date" className="res-filter-date" min={fromDate} value={toDate} onChange={(e) => setToDate(e.target.value)} />
        </label>
        <button className="modal-btn-secondary" onClick={handleExport}>Export CSV</button>
      </div>

      <div className="stat-grid" style={{ marginBottom: '1.5rem' }}>
        <div className="stat-card">
          <div className="stat-card-label">Total Item Revenue</div>
          <div className="stat-card-value">GH₵{totalRevenue.toLocaleString()}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-label">Estimated Profit</div>
          <div className="stat-card-value" style={{ color: 'var(--color-success)' }}>GH₵{totalProfit.toLocaleString()}</div>
        </div>
      </div>

      <div className="chart-grid" style={{ marginBottom: '1.5rem' }}>
        {methodLoading ? (
          <ChartCardSkeleton />
        ) : (
          <div className="chart-card">
            <div className="chart-card-title">Revenue by Payment Method</div>
            {methodBreakdown?.length === 0 ? (
              <p className="chart-empty-note">No sales in this period.</p>
            ) : (
              <ExpenseBreakdownChart data={methodBreakdown} />
            )}
          </div>
        )}
      </div>

      <h3 className="hk-section-title">Revenue by Item</h3>
      <div className="table-wrapper" style={{ marginBottom: '2rem' }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Item</th>
              <th>Quantity Sold</th>
              <th>Revenue</th>
              <th>Est. Cost</th>
              <th>Est. Profit</th>
            </tr>
          </thead>
          <tbody>
            {summaryLoading ? (
              Array.from({ length: 5 }).map((_, i) => <TableRowSkeleton key={i} columns={5} />)
            ) : summary?.length === 0 ? (
              <tr><td colSpan={5} className="table-empty">No item sales in this period.</td></tr>
            ) : (
              summary?.map((row) => (
                <tr key={row.itemId}>
                  <td>{row.name}</td>
                  <td>{row.quantitySold}</td>
                  <td style={{ color: 'var(--color-gold)', fontWeight: 500 }}>GH₵{row.revenue.toFixed(2)}</td>
                  <td>GH₵{row.estimatedCost.toFixed(2)}</td>
                  <td style={{ color: row.estimatedProfit >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>
                    GH₵{row.estimatedProfit.toFixed(2)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <h3 className="hk-section-title">Sales Log</h3>
      <div className="table-wrapper">
        <table className="data-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Item</th>
              <th>Qty</th>
              <th>Method</th>
              <th>Sold By</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            {logLoading ? (
              Array.from({ length: 6 }).map((_, i) => <TableRowSkeleton key={i} columns={6} />)
            ) : salesLog?.length === 0 ? (
              <tr><td colSpan={6} className="table-empty">No sales recorded.</td></tr>
            ) : (
              salesLog?.map((s) => (
                <tr key={s.id}>
                  <td>{new Date(s.sold_at).toLocaleString()}</td>
                  <td>{s.item?.name}</td>
                  <td>{s.quantity}</td>
                  <td className="table-capitalize">{s.payment_method.replace('_', ' ')}</td>
                  <td>{s.seller?.full_name}</td>
                  <td style={{ color: 'var(--color-gold)', fontWeight: 500 }}>GH₵{Number(s.total_amount).toFixed(2)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}