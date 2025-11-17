import React, { useEffect, useState } from 'react';

const API_ROOT = (import.meta?.env?.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '');

// 👇 REAL session id from login – no fake default
const sessionId = localStorage.getItem('sessionId') || '';

const authHeaders = sessionId
  ? {
      'Content-Type': 'application/json',
      Authorization: `Session ${sessionId}`,
      'x-session-id': sessionId,
      'session-id': sessionId,
    }
  : { 'Content-Type': 'application/json' };


export default function VendorPollsAdminPanel() {
  const [polls, setPolls] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [vendors, setVendors] = useState([]);
  const [selectedVendorIds, setSelectedVendorIds] = useState([]);
  const [durationLabel, setDurationLabel] = useState('');

  // form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState('');
  const [allowMultipleVotes, setAllowMultipleVotes] = useState(false);
  const [maxVotesPerUser, setMaxVotesPerUser] = useState(1);
  const getDurationWeeksFromDates = (startDate, endDate) => {
    if (!startDate || !endDate) return null;
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (isNaN(start) || isNaN(end) || end <= start) return null;
  
    const diffMs = end - start;
    const diffDays = diffMs / (1000 * 60 * 60 * 24);
    // Round to nearest whole week
    const weeks = Math.round(diffDays / 7);
    return weeks > 0 ? weeks : 1;
  };
  const handleAuthError = (msg) => {
    if (!msg) return false;

    if (
      msg === 'Invalid or expired session' ||
      msg === 'Missing Authorization token or session id'
    ) {
      // Show a friendly message
      setError('Your session expired. Please log in again.');

      // 🔑 Clear the broken session from localStorage
      localStorage.removeItem('sessionId');
      localStorage.removeItem('userData');

      // Small delay so the message can flash, then reload.
      setTimeout(() => {
        window.location.reload();
      }, 1500);

      return true; // we handled it
    }

    return false; // not an auth error
  };

  useEffect(() => {
    loadPolls();
  }, []);
  
  // Reload vendors whenever the poll duration changes
  useEffect(() => {
    loadVendors();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDate, endDate]);
  
  const loadPolls = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await fetch(`${API_ROOT}/api/polls/active`, {
        headers: authHeaders,
        credentials: 'include',
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        const msg = data?.message || `Failed to load polls: HTTP ${res.status}`;
        if (handleAuthError(msg)) return;
        throw new Error(msg);
      }

      setPolls((data && data.polls) || []);
    } catch (err) {
      console.error('Load polls error:', err);
      setError(err.message || 'Failed to load polls');
    } finally {
      setLoading(false);
    }
  };

  const loadVendors = async () => {
    try {
      const durationWeeks = getDurationWeeksFromDates(startDate, endDate);
      if (!durationWeeks) {
        setVendors([]);
        setSelectedVendorIds([]);
        return;
      }

      const res = await fetch(`${API_ROOT}/api/events/vendor-applications`, {
        headers: {
          ...authHeaders,
          'session-id': sessionId,
        },
        credentials: 'include',
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        const msg = data?.message || `Failed to load vendor applications: ${res.status}`;
        if (handleAuthError(msg)) return;
        console.error('Failed to load vendor applications:', res.status);
        setVendors([]);
        setSelectedVendorIds([]);
        return;
      }

      const payload = data.data || data;
      const boothApps =
        payload.boothApplications?.applications ||
        payload.boothApplications ||
        [];

      const matchingApps = boothApps.filter((app) => {
        if (!app) return false;
        if (app.status === 'rejected' || app.cancelled) return false;
        return (app.durationWeeks || 1) === durationWeeks;
      });

      const vendorMap = {};
      matchingApps.forEach((app) => {
        const v = app.vendorId;
        if (!v) return;
        if (!vendorMap[v._id]) {
          vendorMap[v._id] = {
            _id: v._id,
            companyName: v.companyName,
            email: v.email,
          };
        }
      });

      const uniqueVendors = Object.values(vendorMap);
      setVendors(uniqueVendors);
      setSelectedVendorIds((prev) =>
        prev.filter((id) => uniqueVendors.some((v) => v._id === id))
      );
    } catch (err) {
      console.error('Load vendors (from applications) error:', err);
      setVendors([]);
      setSelectedVendorIds([]);
    }
  };

  

  const toggleVendorSelection = (vendorId) => {
    setSelectedVendorIds((prev) =>
      prev.includes(vendorId) ? prev.filter((id) => id !== vendorId) : [...prev, vendorId]
    );
  };

  const handleCreatePoll = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!title || !description || !endDate || selectedVendorIds.length === 0) {
      setError('Title, description, end date and at least one vendor are required.');
      return;
    }

    const vendorsPayload = selectedVendorIds.map((id) => ({
      vendorId: id,
      description: '',
    }));

    try {
      setSaving(true);
      const res = await fetch(`${API_ROOT}/api/polls`, {
        method: 'POST',
        headers: authHeaders,
        credentials: 'include',
        body: JSON.stringify({
          title,
          description,
          vendors: vendorsPayload,
          startDate,
          endDate,
          allowMultipleVotes,
          maxVotesPerUser: Number(maxVotesPerUser) || 1,
          durationLabel,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        // 👇 handle "Invalid or expired session" here
        if (handleAuthError(data.message)) return;
        throw new Error(data.message || 'Failed to create poll');
      }

      setSuccess('Vendor poll created successfully ✔️');
      setTitle('');
      setDescription('');
      setSelectedVendorIds([]);
      setAllowMultipleVotes(false);
      setMaxVotesPerUser(1);
      loadPolls();
    } catch (err) {
      console.error('Create poll error:', err);
      setError(err.message || 'Failed to create poll');
    } finally {
      setSaving(false);
      setTimeout(() => {
        setSuccess('');
      }, 4000);
    }
  };


  const closePoll = async (pollId) => {
    if (!window.confirm('Close this poll? Users will no longer be able to vote.')) return;

    try {
      const res = await fetch(`${API_ROOT}/api/polls/${pollId}/close`, {
        method: 'PATCH',
        headers: authHeaders,
        credentials: 'include',
      });
      const data = await res.json();

      if (!res.ok) {
        if (handleAuthError(data.message)) return;
        throw new Error(data.message || 'Failed to close poll');
      }
      loadPolls();
    } catch (err) {
      alert(err.message || 'Failed to close poll');
    }
  };


  return (
    <div style={{ display: 'grid', gap: 24 }}>
      <header>
        <h2 style={{ marginBottom: 8 }}>🗳️ Vendor Polls (Event Office)</h2>
        <p style={{ margin: 0, color: '#6B7280' }}>
          Create polls so students & staff can vote which vendors should get booths for a given duration.
        </p>
      </header>

      {/* Status messages */}
      {error && (
        <div
          style={{
            background: '#FEF2F2',
            border: '1px solid #FECACA',
            color: '#B91C1C',
            padding: 12,
            borderRadius: 10,
          }}
        >
          {error}
        </div>
      )}
      {success && (
        <div
          style={{
            background: '#ECFDF3',
            border: '1px solid #BBF7D0',
            color: '#166534',
            padding: 12,
            borderRadius: 10,
          }}
        >
          {success}
        </div>
      )}

      {/* Create Poll Form */}
      <section
        style={{
          background: '#fff',
          borderRadius: 16,
          border: '1px solid #E5E7EB',
          padding: 20,
        }}
      >
        <h3 style={{ marginTop: 0, marginBottom: 12 }}>Create Vendor Poll</h3>
        <form onSubmit={handleCreatePoll} style={{ display: 'grid', gap: 12 }}>
          <div>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
              Title
            </label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Vendors for Spring Bazaar Week"
              style={{
                width: '100%',
                padding: 10,
                borderRadius: 8,
                border: '1px solid #D1D5DB',
                fontSize: 14,
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="Explain the duration, context, and what voting means for vendors."
              style={{
                width: '100%',
                padding: 10,
                borderRadius: 8,
                border: '1px solid #D1D5DB',
                fontSize: 14,
                resize: 'vertical',
              }}
            />
          </div>

          {/* Duration (for booths) */}
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 160 }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                style={{
                  width: '100%',
                  padding: 10,
                  borderRadius: 8,
                  border: '1px solid #D1D5DB',
                  fontSize: 14,
                }}
              />
            </div>
            <div style={{ flex: 1, minWidth: 160 }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                End Date
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                style={{
                  width: '100%',
                  padding: 10,
                  borderRadius: 8,
                  border: '1px solid #D1D5DB',
                  fontSize: 14,
                }}
              />
            </div>
            <div>
  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
    Booth Duration (label shown to voters)
  </label>
  <input
    value={durationLabel}
    onChange={(e) => setDurationLabel(e.target.value)}
    placeholder="e.g., 4-week booth: 10–Apr to 7–May"
    style={{
      width: '100%',
      padding: 10,
      borderRadius: 8,
      border: '1px solid #D1D5DB',
      fontSize: 14,
    }}
  />
</div>

          </div>

          {/* Voting Rules */}
          <div
            style={{
              display: 'flex',
              gap: 16,
              alignItems: 'center',
              flexWrap: 'wrap',
              marginTop: 8,
            }}
          >
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14 }}>
              <input
                type="checkbox"
                checked={allowMultipleVotes}
                onChange={(e) => setAllowMultipleVotes(e.target.checked)}
              />
              Allow multiple vendors per user
            </label>
            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: 13,
                  fontWeight: 600,
                  marginBottom: 4,
                }}
              >
                Max votes per user
              </label>
              <input
                type="number"
                min={1}
                value={maxVotesPerUser}
                onChange={(e) => setMaxVotesPerUser(e.target.value)}
                style={{
                  width: 80,
                  padding: 8,
                  borderRadius: 8,
                  border: '1px solid #D1D5DB',
                  fontSize: 14,
                }}
              />
            </div>
          </div>

          {/* Vendors list */}
          <div>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
              Vendors (select those requesting booths for this duration)
            </label>
            {vendors.length === 0 ? (
              <div style={{ fontSize: 13, color: '#6B7280' }}>
                No vendors found. Make sure vendor accounts / companies are created first.
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gap: 8,
                  maxHeight: 220,
                  overflowY: 'auto',
                  padding: 8,
                  borderRadius: 8,
                  border: '1px solid #E5E7EB',
                  background: '#F9FAFB',
                }}
              >
                {vendors.map((v) => {
                  const checked = selectedVendorIds.includes(v._id);
                  return (
                    <label
                      key={v._id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: 6,
                        borderRadius: 6,
                        background: checked ? '#EEF2FF' : 'transparent',
                        cursor: 'pointer',
                        fontSize: 14,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleVendorSelection(v._id)}
                      />
                      <span style={{ fontWeight: 600 }}>{v.companyName || v.name}</span>
                      {v.email && (
                        <span style={{ fontSize: 12, color: '#6B7280' }}>({v.email})</span>
                      )}
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <button
              type="submit"
              disabled={saving}
              style={{
                padding: '10px 16px',
                borderRadius: 10,
                border: 'none',
                background: '#111827',
                color: '#fff',
                fontWeight: 600,
                cursor: saving ? 'not-allowed' : 'pointer',
                opacity: saving ? 0.7 : 1,
              }}
            >
              {saving ? 'Creating poll...' : 'Create Poll'}
            </button>
          </div>
        </form>
      </section>

      {/* Existing Polls */}
      <section
        style={{
          background: '#fff',
          borderRadius: 16,
          border: '1px solid #E5E7EB',
          padding: 20,
        }}
      >
        <h3 style={{ marginTop: 0, marginBottom: 12 }}>Existing Polls</h3>
        {loading ? (
          <div>Loading polls…</div>
        ) : polls.length === 0 ? (
          <div style={{ color: '#6B7280' }}>No polls created yet.</div>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            {polls.map((p) => {
              const expired = new Date(p.endDate) < new Date();
              return (
                <div
                  key={p._id}
                  style={{
                    border: '1px solid #E5E7EB',
                    borderRadius: 10,
                    padding: 12,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{p.title}</div>
                    <div style={{ fontSize: 12, color: '#6B7280' }}>
                      {p.totalVotes} votes • {p.status}{' '}
                      {expired && <span style={{ color: '#B91C1C' }}>(expired)</span>}
                    </div>
                  </div>
                  <button
                    onClick={() => closePoll(p._id)}
                    disabled={p.status === 'closed'}
                    style={{
                      padding: '6px 12px',
                      borderRadius: 8,
                      border: '1px solid #DC2626',
                      background: p.status === 'closed' ? '#F9FAFB' : '#fff',
                      color: '#DC2626',
                      cursor: p.status === 'closed' ? 'default' : 'pointer',
                      fontSize: 13,
                      fontWeight: 600,
                    }}
                  >
                    {p.status === 'closed' ? 'Closed' : 'Close Poll'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
