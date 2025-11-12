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

const formatNumber = (value) => {
  if (value === null || value === undefined) return '—';
  return value.toLocaleString();
};

const AttendanceReport = ({ role = 'admin' }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState(null);
  const [kindFilter, setKindFilter] = useState('all');
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const fetchReportFn = useMemo(() => {
    return role === 'event_office' ? eventAPI.attendanceReport : adminAPI.attendanceReport;
  }, [role]);

  const loadReport = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await fetchReportFn({
        kind: kindFilter === 'all' ? undefined : kindFilter,
        includeDeleted,
        search: searchTerm,
        dateFrom,
        dateTo
      });
      setReport(result);
    } catch (err) {
      console.error('Error loading attendance report:', err);
      setError(err?.message || 'Failed to load attendance report');
      setReport(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kindFilter, includeDeleted, searchTerm, dateFrom, dateTo, fetchReportFn]);

  const summaryCards = useMemo(() => {
    if (!report?.summary) return [];
    const { summary } = report;
    const cards = [
      {
        label: 'Total attendees',
        value: formatNumber(summary.overallAttendees)
      },
      {
        label: 'Events in report',
        value: formatNumber(summary.totalEvents)
      }
    ];

    if (summary.byType) {
      Object.keys(summary.byType).forEach((kindKey) => {
        const entry = summary.byType[kindKey];
        cards.push({
          label: `${entry.label || kindKey}: attendees`,
          value: formatNumber(entry.attendees)
        });
      });
    }

    return cards;
  }, [report]);

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
        <h2 style={{ margin: 0 }}>
          Attendance Report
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
            Start date from
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              style={{ padding: 8, borderRadius: 6, border: '1px solid #ccc' }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', fontSize: 12, color: '#555' }}>
            Start date to
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              style={{ padding: 8, borderRadius: 6, border: '1px solid #ccc' }}
            />
          </label>

          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#555' }}>
            <input
              type="checkbox"
              checked={includeDeleted}
              onChange={(e) => setIncludeDeleted(e.target.checked)}
            />
            Include deleted events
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

      {loading && !report && <div>Loading attendance report…</div>}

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
              gridTemplateColumns: '1.2fr 0.8fr 0.8fr 0.6fr 0.6fr 0.6fr 0.7fr',
              padding: '12px 16px',
              fontWeight: 600,
              fontSize: 13
            }}
          >
            <div>Event</div>
            <div>Kind</div>
            <div>Status</div>
            <div>Total attendees</div>
            <div>Unique registrants</div>
            <div>Capacity</div>
            <div>Last registration</div>
          </div>
          {report.events.map((event) => (
            <div
              key={`${event.kind}-${event.eventId}`}
              style={{
                display: 'grid',
                gridTemplateColumns: '1.2fr 0.8fr 0.8fr 0.6fr 0.6fr 0.6fr 0.7fr',
                padding: '12px 16px',
                borderTop: '1px solid #f0f0f0',
                fontSize: 13,
                alignItems: 'center',
                background: event.hasBeenDeleted ? '#fff9f0' : '#fff'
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
              </div>
              <div>{event.kindLabel || event.kind}</div>
              <div style={{ textTransform: 'capitalize' }}>
                {event.status || (event.hasBeenDeleted ? 'deleted' : '—')}
              </div>
              <div style={{ fontWeight: 600 }}>
                {formatNumber(event.totalRegistrations)}
              </div>
              <div>{formatNumber(event.uniqueRegistrants)}</div>
              <div>
                {event.capacity ? (
                  <>
                    {formatNumber(event.capacity)}
                    {event.capacityUtilization !== null && (
                      <span style={{ marginLeft: 6, color: '#777' }}>
                        ({event.capacityUtilization}%)
                      </span>
                    )}
                  </>
                ) : (
                  '—'
                )}
              </div>
              <div>{event.registrationWindow ? formatDateTime(event.registrationWindow.last) : '—'}</div>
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
            No events match the selected filters yet.
          </div>
        )
      )}

      {report?.missingEvents && report.missingEvents.length > 0 && (
        <div style={{ border: '1px solid #ffe0a3', borderRadius: 12, padding: 16, background: '#fff9e6' }}>
          <div style={{ fontWeight: 700, marginBottom: 8 }}>Registrations without active events</div>
          <p style={{ marginTop: 0, fontSize: 13, color: '#8a6d1d' }}>
            These registrations reference events that are no longer available (deleted or filtered out).
          </p>
          <div style={{ display: 'grid', gap: 12 }}>
            {report.missingEvents.map((missing) => (
              <div
                key={`${missing.kind}-${missing.eventId}`}
                style={{ border: '1px solid #ffd699', borderRadius: 8, padding: 12, background: '#fff' }}
              >
                <div style={{ fontWeight: 600 }}>
                  {missing.kindLabel} – {missing.eventId}
                </div>
                <div style={{ fontSize: 12, color: '#555' }}>
                  Total attendees: {formatNumber(missing.totalRegistrations)} · Unique registrants:{' '}
                  {formatNumber(missing.uniqueRegistrants)}
                </div>
                <div style={{ fontSize: 12, color: '#777' }}>
                  Last registration: {formatDateTime(missing.registrationWindow?.last)}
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

AttendanceReport.propTypes = {
  role: PropTypes.oneOf(['admin', 'event_office'])
};

export default AttendanceReport;

