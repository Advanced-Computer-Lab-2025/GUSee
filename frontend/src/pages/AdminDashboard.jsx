import React, { useEffect, useMemo, useState } from 'react';
import LogoutButton from '../components/LogoutButton';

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
  const [counts, setCounts] = useState({ bazaar: 0, trip: 0, conference: 0, workshop: 0 });
  const [lists, setLists] = useState({ bazaar: [], trip: [], conference: [], workshop: [] });
  const [source, setSource] = useState('');
  const [tab, setTab] = useState('events');
  const [users, setUsers] = useState([]);
  const [usersSource, setUsersSource] = useState('');
  const [userFilter, setUserFilter] = useState('');

  // Persist dummy deletions across refresh
  const LS_KEY = 'adminDummyDeleted';
  const loadDeletedMap = () => {
    try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}'); } catch { return {}; }
  };
  const saveDeletedMap = (m) => {
    try { localStorage.setItem(LS_KEY, JSON.stringify(m || {})); } catch { /* ignore */ }
  };
  const markDeleted = (type, id, on) => {
    const m = loadDeletedMap();
    const set = new Set(m[type] || []);
    if (on) set.add(String(id)); else set.delete(String(id));
    m[type] = Array.from(set);
    saveDeletedMap(m);
    return m;
  };

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        // ask backend for dummy if DB empty or explicitly requested
        const res = await fetch(`${API_ROOT}/api/secure/events/admin?dummy=1`, { headers, credentials: 'include' });
        const txt = await res.text();
        let json; try { json = JSON.parse(txt); } catch { /* ignore */ }
        if (!res.ok) throw new Error(json?.message || txt || `HTTP ${res.status}`);
        const incomingCounts = json?.counts || {};
        const incomingLists = json?.results || {};
        const incomingSource = json?.source || '';
        setSource(incomingSource);

        // Apply dummy persisted deletions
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

  useEffect(() => {
    if (tab !== 'users') return;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const url = `${API_ROOT}/api/secure/events/admin-users${userFilter ? `?status=${encodeURIComponent(userFilter)}` : '?dummy=1'}`;
        const res = await fetch(url, { headers, credentials: 'include' });
        const txt = await res.text();
        let json; try { json = JSON.parse(txt); } catch { /* ignore */ }
        if (!res.ok) throw new Error(json?.message || txt || `HTTP ${res.status}`);
        setUsersSource(json?.source || '');
        setUsers(Array.isArray(json?.results) ? json.results : []);
      } catch (e) {
        setError(e?.message || 'Failed to load users');
        setUsers([]);
      } finally {
        setLoading(false);
      }
    })();
  }, [tab, userFilter, headers]);

  const handleDelete = async (type, id) => {
    try {
      // If using dummy, simulate client-side removal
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
        method: 'DELETE',
        headers,
        credentials: 'include'
      });
      const txt = await res.text();
      let json; try { json = JSON.parse(txt); } catch { /* ignore */ }
      if (!res.ok) throw new Error(json?.message || txt || `HTTP ${res.status}`);
      // Mark as deleted locally but keep visible for Undo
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
        method: 'PUT',
        headers,
        credentials: 'include'
      });
      const txt = await res.text();
      let json; try { json = JSON.parse(txt); } catch { /* ignore */ }
      if (!res.ok) throw new Error(json?.message || txt || `HTTP ${res.status}`);
      // After restore, unmark deleted locally
      setLists(prev => ({
        ...prev,
        [type]: (prev[type] || []).map(it => String(it._id) === String(item._id) ? { ...it, _deletedLocal: false } : it)
      }));
      setCounts(prev => ({ ...prev, [type]: (prev[type] || 0) + 1 }));
    } catch (e) {
      setError(e?.message || 'Undo failed');
    }
  };

  const blockUser = async (id) => {
    try {
      if (usersSource === 'dummy') {
        setUsers(prev => prev.map(u => u._id === id ? { ...u, status: 'blocked' } : u));
        return;
      }
      const res = await fetch(`${API_ROOT}/api/secure/events/admin-users/${id}/block`, { method: 'PUT', headers, credentials: 'include' });
      if (!res.ok) throw new Error('Block failed');
      setUsers(prev => prev.map(u => u._id === id ? { ...u, status: 'blocked' } : u));
    } catch (e) { setError(e?.message || 'Block failed'); }
  };

  const unblockUser = async (id) => {
    try {
      if (usersSource === 'dummy') {
        setUsers(prev => prev.map(u => u._id === id ? { ...u, status: 'active' } : u));
        return;
      }
      const res = await fetch(`${API_ROOT}/api/secure/events/admin-users/${id}/unblock`, { method: 'PUT', headers, credentials: 'include' });
      if (!res.ok) throw new Error('Unblock failed');
      setUsers(prev => prev.map(u => u._id === id ? { ...u, status: 'active' } : u));
    } catch (e) { setError(e?.message || 'Unblock failed'); }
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
        <h1>Admin's Dashboard</h1>
        <p>Welcome, {userData.firstName} {userData.lastName}!</p>
        <LogoutButton />
      </div>

      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={() => setTab('events')} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #ddd', background: tab==='events'?'#111':'#fff', color: tab==='events'?'#fff':'#111' }}>Events</button>
        <button onClick={() => setTab('users')} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #ddd', background: tab==='users'?'#111':'#fff', color: tab==='users'?'#fff':'#111' }}>Users</button>
      </div>

      {error && <div style={{ color: '#b00020' }}>{error}</div>}
      {loading && <div>Loading…</div>}

      {tab === 'events' && (
        <>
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
            {users.map(u => (
              <div key={u._id} style={{ display: 'grid', gridTemplateColumns: '2fr 2fr 2fr 1fr 1fr', gap: 0, padding: '10px 12px', borderTop: '1px solid #f0f0f0', alignItems: 'center' }}>
                <div>{u.firstName} {u.lastName}</div>
                <div>{u.email}</div>
                <div>{u.role}</div>
                <div style={{ fontWeight: 700, color: u.status === 'blocked' ? '#b00020' : '#2d6' }}>{u.status}</div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {u.status === 'blocked' ? (
                    <button onClick={() => unblockUser(u._id)} style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #2d6', background: '#fff', color: '#2d6' }}>Unblock</button>
                  ) : (
                    <button onClick={() => blockUser(u._id)} style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #b00020', background: '#fff', color: '#b00020' }}>Block</button>
                  )}
                </div>
              </div>
            ))}
            {users.length === 0 && (
              <div style={{ padding: 16, color: '#666' }}>No users found.</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;