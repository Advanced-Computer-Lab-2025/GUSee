import React, { useEffect, useMemo, useState } from 'react';
import LogoutButton from '../components/LogoutButton';
import VendorApplicationsList from '../components/VendorApplicationsList';

const API_ROOT = (import.meta?.env?.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '');

const AdminDashboard = () => {
  const userData = JSON.parse(localStorage.getItem('userData') || '{}');
  const sessionId = localStorage.getItem('sessionId') || '';

  const headers = useMemo(() => ({
    'Content-Type': 'application/json',
    Authorization: sessionId ? `Session ${sessionId}` : undefined,
    'x-session-id': sessionId || undefined,
    'session-id': sessionId || undefined,
  }), [sessionId]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // events summary & lists
  const [counts, setCounts] = useState({ bazaar: 0, trip: 0, conference: 0, workshop: 0 });
  const [lists, setLists] = useState({ bazaar: [], trip: [], conference: [], workshop: [] });
  const [source, setSource] = useState('');

  // tabs
  const [tab, setTab] = useState(() => localStorage.getItem('adminDashboardTab') || 'events');
  const changeTab = (t) => { setTab(t); localStorage.setItem('adminDashboardTab', t); };

  // users
  const [users, setUsers] = useState([]);
  const [usersSource, setUsersSource] = useState('');
  const [userFilter, setUserFilter] = useState('');

  // create admin/event_office
  const [createForm, setCreateForm] = useState({ firstName: '', lastName: '', email: '', password: '', role: 'admin' });

  // registration requests
  const [registrationRequests, setRegistrationRequests] = useState([]);
  const [requestsLoading, setRequestsLoading] = useState(false);

  // local “soft delete” for dummy datasets
  const LS_KEY = 'adminDummyDeleted';
  const loadDeletedMap = () => { try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}'); } catch { return {}; } };
  const saveDeletedMap = (m) => { try { localStorage.setItem(LS_KEY, JSON.stringify(m || {})); } catch { /* ignore */ } };
  const markDeleted = (type, id, on) => {
    const m = loadDeletedMap();
    const set = new Set(m[type] || []);
    if (on) set.add(String(id)); else set.delete(String(id));
    m[type] = Array.from(set);
    saveDeletedMap(m);
    return m;
  };

  // ====== NEW: Search state for events ======
  const [q, setQ] = useState('');                  // event name (regex on name)
  const [typeFilter, setTypeFilter] = useState(''); // bazaar | trip | conference | workshop | ''
  const [prof, setProf] = useState('');            // professor name (workshops)
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]); // flat, normalized {id, kind, ...}

  const groupByKind = (arr = []) => arr.reduce((acc, it) => {
    const k = it.kind || 'unknown';
    (acc[k] ||= []).push(it);
    return acc;
  }, {});

  const runSearch = async (e) => {
    if (e) e.preventDefault();
    setSearching(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (typeFilter) params.set('type', typeFilter);
      if (prof.trim()) params.set('prof', prof.trim());
      const url = `${API_ROOT}/api/events/search?${params.toString()}`;
      const res = await fetch(url, { headers, credentials: 'include' });
      const txt = await res.text();
      let json; try { json = JSON.parse(txt); } catch {}
      if (!res.ok) throw new Error(json?.message || txt || `HTTP ${res.status}`);
      setSearchResults(Array.isArray(json?.results) ? json.results : []);
    } catch (e2) {
      setError(e2?.message || 'Search failed');
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const clearSearch = () => {
    setQ(''); setTypeFilter(''); setProf('');
    setSearchResults([]);
  };
  // ====== /Search ======

  // Load events summary/lists (admin endpoint; will fallback to dummy)
  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(`${API_ROOT}/api/secure/events/admin?dummy=1`, { headers, credentials: 'include' });
        const txt = await res.text();
        let json; try { json = JSON.parse(txt); } catch {}
        if (!res.ok) throw new Error(json?.message || txt || `HTTP ${res.status}`);

        const incomingCounts = json?.counts || {};
        const incomingLists = json?.results || {};
        const incomingSource = json?.source || '';
        setSource(incomingSource);

        if (incomingSource === 'dummy') {
          const deletedMap = loadDeletedMap();
          const keys = ['bazaar','trip','conference','workshop'];
          const adjusted = { bazaar: [], trip: [], conference: [], workshop: [] };
          const adjustedCounts = { ...incomingCounts };
          keys.forEach((k) => {
            const delIds = new Set(deletedMap[k] || []);
            const arr = Array.isArray(incomingLists[k]) ? incomingLists[k] : [];
            adjusted[k] = arr.map(it => delIds.has(String(it._id)) ? { ...it, _deletedLocal: true } : it);
            if (adjustedCounts[k] != null) adjustedCounts[k] = Math.max(0, adjusted[k].filter(x => !x._deletedLocal).length);
          });
          setLists(adjusted);
          setCounts(adjustedCounts);
        } else {
          setLists(incomingLists);
          setCounts(incomingCounts);
        }
      } catch (e) {
        setError(e?.message || 'Failed to load admin data');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [headers]);

  // Load registration requests when tab is active
  useEffect(() => {
    if (tab !== 'requests') return;
    const loadRegistrationRequests = async () => {
      setRequestsLoading(true);
      setError('');
      try {
        const res = await fetch(`${API_ROOT}/api/admin/registration-requests`, { headers, credentials: 'include' });
        if (!res.ok) throw new Error('Failed to load registration requests');
        const data = await res.json();
        setRegistrationRequests(data.requests || []);
      } catch (e) {
        setError(e?.message || 'Failed to load registration requests');
        setRegistrationRequests([]);
      } finally {
        setRequestsLoading(false);
      }
    };
    loadRegistrationRequests();
  }, [tab, headers]);

  // Load users when tab is active
  useEffect(() => {
    if (tab !== 'users') return;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const url = `${API_ROOT}/api/secure/events/admin-users${userFilter ? `?status=${encodeURIComponent(userFilter)}` : ''}`;
        const res = await fetch(url, { headers, credentials: 'include' });
        const txt = await res.text();
        let json; try { json = JSON.parse(txt); } catch {}
        if (!res.ok) {
          if (res.status === 401 || res.status === 403) {
            const dummyRes = await fetch(`${API_ROOT}/api/secure/events/admin-users?dummy=1`, { headers, credentials: 'include' });
            const dummyTxt = await dummyRes.text();
            let dummyJson; try { dummyJson = JSON.parse(dummyTxt); } catch {}
            if (dummyRes.ok) {
              setUsersSource(dummyJson?.source || '');
              const mapped = Array.isArray(dummyJson?.results)
                ? dummyJson.results.map(user => ({ ...user, _deletedLocal: user.status === 'blocked' }))
                : [];
              setUsers(mapped);
              return;
            }
          }
          throw new Error(json?.message || txt || `HTTP ${res.status}`);
        }
        setUsersSource(json?.source || '');
        const usersWithState = Array.isArray(json?.results)
          ? json.results.map(user => ({ ...user, _deletedLocal: user.status === 'blocked' }))
          : [];
        setUsers(usersWithState);
      } catch (e) {
        setError(e?.message || 'Failed to load users');
        setUsers([]);
      } finally {
        setLoading(false);
      }
    })();
  }, [tab, userFilter, headers]);

  // Approve/Reject registration requests
  const handleApproveRequest = async (requestId, assignedRole) => {
    try {
      setError('');
      const res = await fetch(`${API_ROOT}/api/admin/registration-requests/${requestId}/approve`, {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify({ role: assignedRole })
      });
      if (!res.ok) throw new Error('Failed to approve request');
      const result = await res.json();
      setRegistrationRequests(prev => prev.filter(req => req._id !== requestId));
      setError(`Request approved! ${result.message}`);
      setTimeout(() => setError(''), 5000);
    } catch (e) {
      setError(e?.message || 'Failed to approve request');
    }
  };

  const handleRejectRequest = async (requestId) => {
    try {
      setError('');
      const res = await fetch(`${API_ROOT}/api/admin/registration-requests/${requestId}/reject`, {
        method: 'POST',
        headers,
        credentials: 'include'
      });
      if (!res.ok) throw new Error('Failed to reject request');
      setRegistrationRequests(prev => prev.filter(req => req._id !== requestId));
      setError('Request rejected successfully!');
      setTimeout(() => setError(''), 3000);
    } catch (e) {
      setError(e?.message || 'Failed to reject request');
    }
  };

  // Delete/Restore events (soft for dummy or soft-delete + restore for DB)
  const handleDelete = async (type, id) => {
    try {
      if (source === 'dummy') {
        setLists(prev => ({
          ...prev,
          [type]: (prev[type] || []).map(it => String(it._id) === String(id) ? { ...it, _deletedLocal: true } : it)
        }));
        markDeleted(type, id, true);
        setCounts(prev => ({ ...prev, [type]: Math.max(0, (prev[type] || 1) - 1) }));
        return;
      }
      const res = await fetch(`${API_ROOT}/api/secure/events/admin/${type}/${id}`, {
        method: 'DELETE', headers, credentials: 'include'
      });
      const txt = await res.text(); let json; try { json = JSON.parse(txt); } catch {}
      if (!res.ok) throw new Error(json?.message || txt || `HTTP ${res.status}`);
      setLists(prev => ({
        ...prev,
        [type]: (prev[type] || []).map(it => String(it._id) === String(id) ? { ...it, _deletedLocal: true } : it)
      }));
      setCounts(prev => ({ ...prev, [type]: Math.max(0, (prev[type] || 1) - 1) }));
    } catch (e) {
      setError(e?.message || 'Delete failed');
    }
  };

  const handleUndo = async (type, item) => {
    try {
      if (source === 'dummy') {
        setLists(prev => ({
          ...prev,
          [type]: (prev[type] || []).map(it => String(it._id) === String(item._id) ? { ...it, _deletedLocal: false } : it)
        }));
        markDeleted(type, item._id, false);
        setCounts(prev => ({ ...prev, [type]: (prev[type] || 0) + 1 }));
        return;
      }
      const res = await fetch(`${API_ROOT}/api/secure/events/admin/${type}/${item._id}/restore`, {
        method: 'PUT', headers, credentials: 'include'
      });
      const txt = await res.text(); let json; try { json = JSON.parse(txt); } catch {}
      if (!res.ok) throw new Error(json?.message || txt || `HTTP ${res.status}`);
      setLists(prev => ({
        ...prev,
        [type]: (prev[type] || []).map(it => String(it._id) === String(item._id) ? { ...it, _deletedLocal: false } : it)
      }));
      setCounts(prev => ({ ...prev, [type]: (prev[type] || 0) + 1 }));
    } catch (e) {
      setError(e?.message || 'Undo failed');
    }
  };

  // Block/Unblock users (uses dummy=1 for your current backend)
  const deleteUser = async (id) => {
    try {
      const res = await fetch(`${API_ROOT}/api/secure/events/admin-users/${id}/block?dummy=1`, {
        method: 'PUT', headers, credentials: 'include'
      });
      if (!res.ok) throw new Error('Delete failed');
      setUsers(prev => prev.map(u => u._id === id ? { ...u, status: 'blocked', _deletedLocal: true } : u));
    } catch {
      setUsers(prev => prev.map(u => u._id === id ? { ...u, _deletedLocal: true } : u));
    }
  };

  const undoUser = async (id) => {
    try {
      const res = await fetch(`${API_ROOT}/api/secure/events/admin-users/${id}/unblock?dummy=1`, {
        method: 'PUT', headers, credentials: 'include'
      });
      if (!res.ok) throw new Error('Undo failed');
      setUsers(prev => prev.map(u => u._id === id ? { ...u, status: 'active', _deletedLocal: false } : u));
    } catch {
      setUsers(prev => prev.map(u => u._id === id ? { ...u, _deletedLocal: false } : u));
    }
  };

  const renderList = (typeLabel, typeKey, arr) => (
    <div style={{ border: '1px solid #eee', borderRadius: 12, padding: 12 }}>
      <div style={{ fontWeight: 700, marginBottom: 8 }}>{typeLabel} ({arr?.length || 0})</div>
      {(arr && arr.length > 0) ? (
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          {arr.slice(0, 10).map((it) => {
            const isDel = !!it._deletedLocal;
            return (
              <li key={it._id} style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'space-between', opacity: isDel ? 0.5 : 1 }}>
                <span style={{ fontWeight: 600 }}>
                  {it.name || it._id}
                  {isDel && <span style={{ marginLeft: 6, fontSize: 12, color: '#a00' }}>(deleted)</span>}
                </span>
                <span>
                  {it.startDate && <span> · {new Date(it.startDate).toLocaleDateString()}</span>}
                  {it.status && <span> · {it.status}</span>}
                </span>
                <span style={{ display: 'flex', gap: 6 }}>
                  <button
                    onClick={() => handleDelete(typeKey, it._id)}
                    disabled={isDel}
                    style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #e33', background: isDel ? '#f7f7f7' : '#fff', color: isDel ? '#aaa' : '#e33', cursor: isDel ? 'default' : 'pointer' }}
                  >
                    Delete
                  </button>
                  <button
                    onClick={() => handleUndo(typeKey, it)}
                    style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #2d6', background: '#fff', color: '#2d6', cursor: 'pointer' }}
                  >
                    Undo
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <div style={{ color: '#666' }}>No items.</div>
      )}
    </div>
  );

  return (
    <div className="dashboard" style={{ display: 'grid', gap: 16 }}>
      <div>
        <h1>Admin&apos;s Dashboard</h1>
        <p>Welcome, {userData.firstName} {userData.lastName}!</p>
        <LogoutButton />
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button onClick={() => changeTab('events')} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #ddd', background: tab==='events'?'#111':'#fff', color: tab==='events'?'#fff':'#111' }}>Events</button>
        <button onClick={() => changeTab('users')} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #ddd', background: tab==='users'?'#111':'#fff', color: tab==='users'?'#fff':'#111' }}>Users</button>
        <button onClick={() => changeTab('requests')} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #ddd', background: tab==='requests'?'#111':'#fff', color: tab==='requests'?'#fff':'#111' }}>Registration Requests ({registrationRequests.length})</button>
        <button onClick={() => changeTab('vendor-applications')} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #ddd', background: tab==='vendor-applications'?'#111':'#fff', color: tab==='vendor-applications'?'#fff':'#111' }}>Vendor Applications</button>
        <button onClick={() => changeTab('create')} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #ddd', background: tab==='create'?'#111':'#fff', color: tab==='create'?'#fff':'#111' }}>Create Accounts</button>
      </div>

      {error && (
        <div style={{
          color: error.includes('approved') ? '#2d6' : '#b00020',
          padding: '12px',
          borderRadius: '8px',
          background: error.includes('approved') ? '#f0fff0' : '#fff0f0',
          border: `1px solid ${error.includes('approved') ? '#2d6' : '#b00020'}`
        }}>
          {error}
        </div>
      )}
      {loading && <div>Loading…</div>}

      {tab === 'events' && (
        <>
          {/* ====== Search Box ====== */}
          <form onSubmit={runSearch} style={{ display: 'grid', gap: 8, padding: 12, border: '1px solid #eee', borderRadius: 12 }}>
            <div style={{ fontWeight: 700 }}>Search Events</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr 1fr auto auto', gap: 8 }}>
              <input
                placeholder="Event name…"
                value={q}
                onChange={(e)=>setQ(e.target.value)}
                style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd' }}
              />
              <select
                value={typeFilter}
                onChange={(e)=>setTypeFilter(e.target.value)}
                style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd' }}
              >
                <option value="">All types</option>
                <option value="bazaar">Bazaar</option>
                <option value="trip">Trip</option>
                <option value="conference">Conference</option>
                <option value="workshop">Workshop</option>
              </select>
              <input
                placeholder="Professor name (for workshops)…"
                value={prof}
                onChange={(e)=>setProf(e.target.value)}
                style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd' }}
              />
              <button
                type="submit"
                disabled={searching}
                style={{ padding: '10px 14px', borderRadius: 8, border: '1px solid #111', background: '#111', color: '#fff' }}
              >
                {searching ? 'Searching…' : 'Search'}
              </button>
              <button
                type="button"
                onClick={clearSearch}
                style={{ padding: '10px 14px', borderRadius: 8, border: '1px solid #ddd', background: '#fff' }}
              >
                Clear
              </button>
            </div>
            {searchResults.length > 0 && (
              <div style={{ fontSize: 12, color: '#666' }}>
                Found {searchResults.length} result{searchResults.length === 1 ? '' : 's'}
              </div>
            )}
          </form>

          {/* ====== Search Results (if any) ====== */}
          {searchResults.length > 0 && (
            <div style={{ display: 'grid', gap: 12 }}>
              {(() => {
                const grouped = groupByKind(searchResults);
                const mapToListItem = (x) => ({ _id: x.id, ...x }); // adapt to renderList shape
                return (
                  <>
                    {grouped.bazaar && renderList('Bazaars (search)', 'bazaar', grouped.bazaar.map(mapToListItem))}
                    {grouped.trip && renderList('Trips (search)', 'trip', grouped.trip.map(mapToListItem))}
                    {grouped.conference && renderList('Conferences (search)', 'conference', grouped.conference.map(mapToListItem))}
                    {grouped.workshop && renderList('Workshops (search)', 'workshop', grouped.workshop.map(mapToListItem))}
                  </>
                );
              })()}
            </div>
          )}

          {/* ====== Summary cards ====== */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px,1fr))', gap: 12 }}>
            <div style={{ background: '#f7f7f7', borderRadius: 12, padding: 12 }}>
              <div style={{ fontSize: 12, color: '#666' }}>Bazaars</div>
              <div style={{ fontSize: 28, fontWeight: 800 }}>{counts.bazaar ?? 0}</div>
            </div>
            <div style={{ background: '#f7f7f7', borderRadius: 12, padding: 12 }}>
              <div style={{ fontSize: 12, color: '#666' }}>Trips</div>
              <div style={{ fontSize: 28, fontWeight: 800 }}>{counts.trip ?? 0}</div>
            </div>
            <div style={{ background: '#f7f7f7', borderRadius: 12, padding: 12 }}>
              <div style={{ fontSize: 12, color: '#666' }}>Conferences</div>
              <div style={{ fontSize: 28, fontWeight: 800 }}>{counts.conference ?? 0}</div>
            </div>
            <div style={{ background: '#f7f7f7', borderRadius: 12, padding: 12 }}>
              <div style={{ fontSize: 12, color: '#666' }}>Workshops</div>
              <div style={{ fontSize: 28, fontWeight: 800 }}>{counts.workshop ?? 0}</div>
            </div>
          </div>

          {/* ====== Default lists (always shown below) ====== */}
          <div style={{ display: 'grid', gap: 12 }}>
            {renderList('Bazaars', 'bazaar', lists.bazaar)}
            {renderList('Trips', 'trip', lists.trip)}
            {renderList('Conferences', 'conference', lists.conference)}
            {renderList('Workshops', 'workshop', lists.workshop)}
          </div>
        </>
      )}

      {tab === 'users' && (
        <div style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <div style={{ fontWeight: 700 }}>Users</div>
            <select value={userFilter} onChange={(e) => setUserFilter(e.target.value)} style={{ padding: 8, borderRadius: 8, border: '1px solid #ddd' }}>
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="blocked">Blocked</option>
              <option value="pending">Pending</option>
            </select>
          </div>

          <div style={{ border: '1px solid #eee', borderRadius: 12, overflow: 'hidden' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 2fr 2fr 1fr 1fr', gap: 0, background: '#fafafa', padding: '8px 12px', fontWeight: 700 }}>
              <div>Name</div>
              <div>Email</div>
              <div>Role</div>
              <div>Status</div>
              <div>Actions</div>
            </div>
            {users.map(u => {
              const isDel = !!u._deletedLocal || u.status === 'blocked';
              const isPending = u.status === 'pending';
              return (
                <div key={u._id} style={{ display: 'grid', gridTemplateColumns: '2fr 2fr 2fr 1fr 1fr', gap: 0, padding: '10px 12px', borderTop: '1px solid #f0f0f0', alignItems: 'center', opacity: isDel ? 0.5 : 1 }}>
                  <div>
                    {u.firstName} {u.lastName}
                    {isDel && <span style={{ marginLeft: 6, fontSize: 12, color: '#a00' }}>(deleted)</span>}
                    {isPending && <span style={{ marginLeft: 6, fontSize: 12, color: '#ff9800' }}>(pending)</span>}
                  </div>
                  <div>{u.email}</div>
                  <div style={{ textTransform: 'capitalize' }}>{u.role}</div>
                  <div style={{ fontWeight: 700, color: u.status === 'blocked' ? '#b00020' : u.status === 'pending' ? '#ff9800' : '#2d6' }}>
                    {u.status}
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button onClick={() => deleteUser(u._id)} disabled={isDel} style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #b00020', background: isDel ? '#f7f7f7' : '#fff', color: isDel ? '#aaa' : '#b00020', cursor: isDel ? 'default' : 'pointer' }}>Delete</button>
                    <button onClick={() => undoUser(u._id)} style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #2d6', background: '#fff', color: '#2d6', cursor: 'pointer' }}>Undo</button>
                  </div>
                </div>
              );
            })}
            {users.length === 0 && (
              <div style={{ padding: 16, color: '#666' }}>No users found.</div>
            )}
          </div>
        </div>
      )}

      {tab === 'requests' && (
        <div style={{ display: 'grid', gap: 12 }}>
          <div style={{ fontWeight: 700, fontSize: '18px' }}>Pending Registration Requests ({registrationRequests.length})</div>
          {requestsLoading && <div>Loading requests...</div>}
          {registrationRequests.length === 0 && !requestsLoading && (
            <div style={{ color: '#666', padding: 40, textAlign: 'center', border: '2px dashed #ddd', borderRadius: '12px' }}>
              No pending registration requests.
            </div>
          )}
          <div style={{ display: 'grid', gap: 16 }}>
            {registrationRequests.map(request => (
              <div key={request._id} style={{ border: '1px solid #e0e0e0', borderRadius: 12, padding: 20, background: '#fafafa' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr auto', gap: 20, alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '16px', marginBottom: '4px' }}>
                      {request.requestedRole === 'vendor' ? request.companyName : `${request.firstName} ${request.lastName}`}
                    </div>
                    <div style={{ fontSize: 14, color: '#666' }}>{request.email}</div>
                    {request.idNumber && <div style={{ fontSize: 12, color: '#666' }}>ID: {request.idNumber}</div>}
                  </div>
                  <div>
                    <div style={{ fontSize: 14, color: '#666' }}>Requested Role</div>
                    <div style={{ fontWeight: 600, textTransform: 'capitalize' }}>{request.requestedRole}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: 14, color: '#666', marginBottom: '6px' }}>Assign Role</div>
                    <select
                      id={`role-select-${request._id}`}
                      defaultValue={request.requestedRole}
                      style={{ padding: '8px 12px', borderRadius: 6, border: '1px solid #ccc', width: '100%' }}
                    >
                      <option value="student">Student</option>
                      <option value="staff">Staff</option>
                      <option value="ta">TA</option>
                      <option value="professor">Professor</option>
                      <option value="vendor">Vendor</option>
                    </select>
                  </div>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button
                      onClick={() => {
                        const select = document.getElementById(`role-select-${request._id}`);
                        handleApproveRequest(request._id, select.value);
                      }}
                      style={{ padding: '10px 16px', borderRadius: 6, border: '1px solid #2d6', background: '#2d6', color: '#fff', cursor: 'pointer' }}
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleRejectRequest(request._id)}
                      style={{ padding: '10px 16px', borderRadius: 6, border: '1px solid #b00020', background: '#fff', color: '#b00020', cursor: 'pointer' }}
                    >
                      Reject
                    </button>
                  </div>
                </div>
                <div style={{ marginTop: 12, fontSize: 12, color: '#666' }}>
                  Requested on: {new Date(request.createdAt).toLocaleDateString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'vendor-applications' && (
        <div>
          <VendorApplicationsList />
        </div>
      )}

      {tab === 'create' && (
        <div style={{ display: 'grid', gap: 12, maxWidth: 560 }}>
          <div style={{ fontWeight: 700 }}>Create Admin/Event Office Account</div>
          <div style={{ display: 'grid', gap: 10 }}>
            <input placeholder="First name" value={createForm.firstName} onChange={(e)=>setCreateForm(f=>({...f, firstName: e.target.value}))} style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd' }} />
            <input placeholder="Last name" value={createForm.lastName} onChange={(e)=>setCreateForm(f=>({...f, lastName: e.target.value}))} style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd' }} />
            <input placeholder="Email" type="email" value={createForm.email} onChange={(e)=>setCreateForm(f=>({...f, email: e.target.value}))} style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd' }} />
            <input placeholder="Password" type="password" value={createForm.password} onChange={(e)=>setCreateForm(f=>({...f, password: e.target.value}))} style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd' }} />
            <select value={createForm.role} onChange={(e)=>setCreateForm(f=>({...f, role: e.target.value}))} style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd' }}>
              <option value="admin">Admin</option>
              <option value="event_office">Event Office</option>
            </select>
            <div>
              <button
                onClick={async ()=>{
                  setLoading(true); setError('');
                  try{
                    const res = await fetch(`${API_ROOT}/api/secure/events/admin-users?dummy=1`, {
                      method: 'POST', headers, body: JSON.stringify(createForm), credentials: 'include'
                    });
                    const txt = await res.text(); let json; try{ json = JSON.parse(txt);} catch {}
                    if(!res.ok) throw new Error(json?.message || txt || `HTTP ${res.status}`);
                    setCreateForm({ firstName: '', lastName: '', email: '', password: '', role: 'admin' });
                    changeTab('users'); setUserFilter('');
                  }catch(e){ setError(e?.message || 'Create failed'); }
                  finally{ setLoading(false); }
                }}
                style={{ padding: '10px 14px', borderRadius: 8, border: '1px solid #111', background: '#111', color: '#fff' }}
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
