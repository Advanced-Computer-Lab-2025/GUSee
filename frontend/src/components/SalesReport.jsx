import React, { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { adminAPI, eventAPI } from '../services/api';

const KIND_OPTIONS = [
  { value: 'all', label: 'All event types' },
  { value: 'bazaar', label: 'Bazaars' },
  { value: 'trip', label: 'Trips' },
  { value: 'workshop', label: 'Workshops' },
  { value: 'conference', label: 'Conferences' }
];

const formatDateTime = (value) => {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleString();
  } catch {
    return String(value);
  }
};

const formatCurrency = (value) => {
  if (value === null || value === undefined) return '—';
  return `EGP ${Number(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const formatNumber = (value) => {
  if (value === null || value === undefined) return '—';
  return value.toLocaleString();
};

const SalesReport = ({ role = 'admin' }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState(null);
  const [kindFilter, setKindFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortByRevenue, setSortByRevenue] = useState('desc'); // 'desc' for greatest to least, 'asc' for least to greatest

  const fetchReportFn = useMemo(() => {
    return role === 'event_office' ? eventAPI.salesReport : adminAPI.salesReport;
  }, [role]);

  const loadReport = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await fetchReportFn({
        kind: kindFilter === 'all' ? undefined : kindFilter,
        search: searchTerm,
        dateFrom,
        dateTo,
        sortByRevenue
      });
      setReport(result);
    } catch (err) {
      console.error('Error loading sales report:', err);
      setError(err?.message || 'Failed to load sales report');
      setReport(null);
    } finally {
      setLoading(false);
    }

    useEffect(() => {
    loadReport();
  }, [kindFilter, searchTerm, dateFrom, dateTo, sortByRevenue, fetchReportFn]);

  };

  useEffect(() => {
    loadReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kindFilter, searchTerm, dateFrom, dateTo, sortByRevenue, fetchReportFn]);

  const summaryCards = useMemo(() => {
    if (!report?.summary) return [];
    const { summary } = report;
    const cards = [
      { label: 'Total revenue', value: formatCurrency(summary.totalRevenue || 0) },
      { label: 'Wallet revenue', value: formatCurrency(summary.walletRevenue || 0) },
      { label: 'Card revenue', value: formatCurrency(summary.cardRevenue || 0) },
      { label: 'Transactions', value: formatNumber(summary.totalTransactions || 0) }
    ];

    if (summary.byType) {
      Object.keys(summary.byType).forEach((kindKey) => {
        const entry = summary.byType[kindKey];
        cards.push({
          label: `${entry.label || kindKey}: revenue`,
          value: formatCurrency(entry.revenue || 0)
        });
      });
    }

    return cards;
  }, [report]);

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
        <h2 style={{ margin: 0 }}>
          Sales Report
          <small style={{ marginLeft: 8, fontSize: 14, color: '#666' }}>
            {role === 'event_office' ? 'Events Office view' : 'Admin view'}
          </small>
        </h2>

        <div style={{ marginLeft: 'auto', display: 'flex', gap: 10, alignItems: 'center' }}>
          <label style={{ display: 'flex', flexDirection: 'column', fontSize: 12, color: '#555' }}>
            Event type
            <select
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value)}
              style={{ padding: 8, borderRadius: 6, border: '1px solid #ccc', minWidth: 160 }}
            >
              {KIND_OPTIONS.map((option) => (
                <option value={option.value} key={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', fontSize: 12, color: '#555' }}>
            Event name
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by event name"
              style={{ padding: 8, borderRadius: 6, border: '1px solid #ccc', minWidth: 200 }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', fontSize: 12, color: '#555' }}>
            Payments from
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              style={{ padding: 8, borderRadius: 6, border: '1px solid #ccc' }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', fontSize: 12, color: '#555' }}>
            Payments to
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              style={{ padding: 8, borderRadius: 6, border: '1px solid #ccc' }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', fontSize: 12, color: '#555' }}>
            Sort by revenue
            <select
              value={sortByRevenue}
              onChange={(e) => {
                console.log('🔄 Sorting changed to:', e.target.value);
                setSortByRevenue(e.target.value);
                // The useEffect will automatically trigger loadReport
              }}
              style={{ padding: 8, borderRadius: 6, border: '1px solid #ccc', minWidth: 160 }}
            >
              <option value="desc">Greatest to least</option>
              <option value="asc">Least to greatest</option>
            </select>
          </label>

          <button
            type="button"
            onClick={loadReport}
            disabled={loading}
            style={{
              padding: '8px 14px',
              borderRadius: 6,
              border: '1px solid #111',
              background: '#111',
              color: '#fff',
              cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading ? 0.6 : 1
            }}
          >
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </div>

  {error && (
        <div
          style={{
            border: '1px solid #b00020',
            borderRadius: 8,
            padding: 12,
            color: '#b00020',
            background: '#fff5f5'
          }}
        >
          {error}
        </div>
      )}

      {loading && !report && <div>Loading sales report…</div>}

      {summaryCards.length > 0 && (
        <div
          style={{
            display: 'grid',
            gap: 12,
            gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))'
          }}
        >
          {summaryCards.map((card) => (
            <div
              key={card.label}
              style={{
                border: '1px solid #eee',
                borderRadius: 10,
                padding: 16,
                background: '#fafafa',
                display: 'flex',
                flexDirection: 'column',
                gap: 6
              }}
            >
              <span style={{ fontSize: 12, fontWeight: 600, color: '#555' }}>{card.label}</span>
              <span style={{ fontSize: 20, fontWeight: 700 }}>{card.value}</span>
            </div>
          ))}
        </div>
      )}

      {report?.events && report.events.length > 0 ? (
        <div style={{ border: '1px solid #e5e5e5', borderRadius: 12, overflow: 'hidden' }}>
          <div
            style={{
              background: '#111',
              color: '#fff',
              display: 'grid',
              gridTemplateColumns: '1.4fr 0.8fr 0.8fr 0.7fr 0.8fr 0.7fr',
              padding: '12px 16px',
              fontWeight: 600,
              fontSize: 13
            }}
          >
            <div>Event</div>
            <div>Kind</div>
            <div>Total revenue</div>
            <div>Transactions</div>
            <div>Wallet / Card</div>
            <div>Last payment</div>
          </div>
          {report.events.map((event) => (
            <div
              key={`${event.kind}-${event.eventId || event.eventName}`}
              style={{
                display: 'grid',
                gridTemplateColumns: '1.4fr 0.8fr 0.8fr 0.7fr 0.8fr 0.7fr',
                padding: '12px 16px',
                borderTop: '1px solid #f0f0f0',
                fontSize: 13,
                alignItems: 'center',
                background: event.deleted ? '#fff9f0' : '#fff'
              }}
            >
              <div>
                <div style={{ fontWeight: 600 }}>{event.eventName || 'Untitled event'}</div>
                <div style={{ fontSize: 12, color: '#777' }}>
                  {formatDateTime(event.startDate)} → {formatDateTime(event.endDate)}
                </div>
                {event.location && (
                  <div style={{ fontSize: 12, color: '#777' }}>{event.location}</div>
                )}
                {event.averageRevenuePerTransaction !== null && (
                  <div style={{ fontSize: 12, color: '#555' }}>
                    Avg. per transaction: {formatCurrency(event.averageRevenuePerTransaction)}
                  </div>
                )}
              </div>
              <div>{event.kindLabel || event.kind}</div>
              <div style={{ fontWeight: 600 }}>{formatCurrency(event.totalRevenue)}</div>
              <div>
                {formatNumber(event.transactions)}{' '}
                <span style={{ color: '#777', fontSize: 12 }}>
                  ({formatNumber(event.uniquePayers)} unique)
                </span>
              </div>
              <div>
                <div>{formatCurrency(event.walletRevenue)} wallet</div>
                <div>{formatCurrency(event.cardRevenue)} card</div>
              </div>
              <div>{formatDateTime(event.lastPayment)}</div>
            </div>
          ))}
        </div>
      ) : (
        !loading && (
          <div
            style={{
              border: '2px dashed #ccc',
              borderRadius: 12,
              padding: 32,
              textAlign: 'center',
              color: '#777'
            }}
          >
            No sales match the selected filters yet.
          </div>
        )
      )}

      {report?.missingEvents && report.missingEvents.length > 0 && (
        <div style={{ border: '1px solid #ffe0a3', borderRadius: 12, padding: 16, background: '#fff9e6' }}>
          <div style={{ fontWeight: 700, marginBottom: 8 }}>Payments without event details</div>
          <p style={{ marginTop: 0, fontSize: 13, color: '#8a6d1d' }}>
            These payments reference events that are missing or not tracked in the current models.
          </p>
          <div style={{ display: 'grid', gap: 12 }}>
            {report.missingEvents.map((missing) => (
              <div
                key={`${missing.kind}-${missing.eventId || missing.eventName}`}
                style={{ border: '1px solid #ffd699', borderRadius: 8, padding: 12, background: '#fff' }}
              >
                <div style={{ fontWeight: 600 }}>
                  {missing.eventName} ({missing.kindLabel || missing.kind})
                </div>
                <div style={{ fontSize: 12, color: '#555' }}>
                  Total revenue: {formatCurrency(missing.totalRevenue)} · Transactions:{' '}
                  {formatNumber(missing.transactions)}
                </div>
                <div style={{ fontSize: 12, color: '#777' }}>
                  Last payment: {formatDateTime(missing.lastPayment)}
                </div>
                <div style={{ fontSize: 12, color: '#777' }}>{missing.note}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

SalesReport.propTypes = {
  role: PropTypes.oneOf(['admin', 'event_office'])
};

export default SalesReport;
