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
  const [tab, setTab] = useState(() => {
    // Restore tab from localStorage, default to 'events'
    return localStorage.getItem('adminDashboardTab') || 'events';
  });

  // Wrapper function to save tab changes to localStorage
  const changeTab = (newTab) => {
    setTab(newTab);
    localStorage.setItem('adminDashboardTab', newTab);
  };
  const [users, setUsers] = useState([]);
  const [usersSource, setUsersSource] = useState('');
  const [userFilter, setUserFilter] = useState('');
  const [createForm, setCreateForm] = useState({ firstName: '', lastName: '', email: '', password: '', role: 'admin' });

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
        const url = `${API_ROOT}/api/secure/events/admin-users${userFilter ? `?status=${encodeURIComponent(userFilter)}` : ''}`;
        const res = await fetch(url, { headers, credentials: 'include' });
        const txt = await res.text();
        let json; try { json = JSON.parse(txt); } catch { /* ignore */ }
        if (!res.ok) {
          // If auth error, try dummy data as fallback
          if (res.status === 401 || res.status === 403) {
            const dummyRes = await fetch(`${API_ROOT}/api/secure/events/admin-users?dummy=1`, { headers, credentials: 'include' });
            const dummyTxt = await dummyRes.text();
            let dummyJson; try { dummyJson = JSON.parse(dummyTxt); } catch { /* ignore */ }
            if (dummyRes.ok) {
              setUsersSource(dummyJson?.source || '');
              // Preserve visual deletion state for blocked users in dummy data too
              const dummyUsersWithVisualState = Array.isArray(dummyJson?.results) ? dummyJson.results.map(user => ({
                ...user,
                _deletedLocal: user.status === 'blocked' // Mark blocked users as visually deleted
              })) : [];
              setUsers(dummyUsersWithVisualState);
              return;
            }
          }
          throw new Error(json?.message || txt || `HTTP ${res.status}`);
        }
        setUsersSource(json?.source || '');
        // Preserve visual deletion state for blocked users
        const usersWithVisualState = Array.isArray(json?.results) ? json.results.map(user => ({
          ...user,
          _deletedLocal: user.status === 'blocked' // Mark blocked users as visually deleted
        })) : [];
        setUsers(usersWithVisualState);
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

  const deleteUser = async (id) => {
    try {
      // Always call the backend to block the user (persists to database)
      const res = await fetch(`${API_ROOT}/api/secure/events/admin-users/${id}/block?dummy=1`, { method: 'PUT', headers, credentials: 'include' });
      if (!res.ok) throw new Error('Delete failed');
      // Update UI immediately to show visual deletion (like Events tab)
      setUsers(prev => prev.map(u => u._id === id ? { ...u, status: 'blocked', _deletedLocal: true } : u));
    } catch (e) { 
      // If backend fails, do client-side for dummy users
      setUsers(prev => prev.map(u => u._id === id ? { ...u, _deletedLocal: true } : u));
    }
  };

  const undoUser = async (id) => {
    try {
      // Always call the backend to unblock the user (persists to database)
      const res = await fetch(`${API_ROOT}/api/secure/events/admin-users/${id}/unblock?dummy=1`, { method: 'PUT', headers, credentials: 'include' });
      if (!res.ok) throw new Error('Undo failed');
      // Update UI immediately to show visual restoration (like Events tab)
      setUsers(prev => prev.map(u => u._id === id ? { ...u, status: 'active', _deletedLocal: false } : u));
    } catch (e) { 
      // If backend fails, do client-side for dummy users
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
        <h1>Admin's Dashboard</h1>
        <p>Welcome, {userData.firstName} {userData.lastName}!</p>
        <LogoutButton />
      </div>

      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={() => changeTab('events')} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #ddd', background: tab==='events'?'#111':'#fff', color: tab==='events'?'#fff':'#111' }}>Events</button>
        <button onClick={() => changeTab('users')} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #ddd', background: tab==='users'?'#111':'#fff', color: tab==='users'?'#fff':'#111' }}>Users</button>
        <button onClick={() => changeTab('create')} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #ddd', background: tab==='create'?'#111':'#fff', color: tab==='create'?'#fff':'#111' }}>Create Accounts</button>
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
            {users.map(u => {
              const isDel = !!u._deletedLocal || u.status === 'blocked';
              return (
                <div key={u._id} style={{ display: 'grid', gridTemplateColumns: '2fr 2fr 2fr 1fr 1fr', gap: 0, padding: '10px 12px', borderTop: '1px solid #f0f0f0', alignItems: 'center', opacity: isDel ? 0.5 : 1 }}>
                  <div>
                    {u.firstName} {u.lastName}
                    {isDel && <span style={{ marginLeft: 6, fontSize: 12, color: '#a00' }}>(deleted)</span>}
                  </div>
                  <div>{u.email}</div>
                  <div>{u.role}</div>
                  <div style={{ fontWeight: 700, color: u.status === 'blocked' ? '#b00020' : '#2d6' }}>{u.status}</div>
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
              <button onClick={async ()=>{
                setLoading(true); setError('');
                try{
                  const res = await fetch(`${API_ROOT}/api/secure/events/admin-users?dummy=1`, {
                    method: 'POST',
                    headers,
                    body: JSON.stringify(createForm),
                    credentials: 'include'
                  });
                  const txt = await res.text();
                  let json; try{ json = JSON.parse(txt);} catch { /* ignore */ }
                  if(!res.ok) throw new Error(json?.message || txt || `HTTP ${res.status}`);
                  // Success: clear form and refresh users list
                  setCreateForm({ firstName: '', lastName: '', email: '', password: '', role: 'admin' });
                  // Show in Users dashboard immediately
                  changeTab('users');
                  setUserFilter('');
                  // Refresh the users list to show the new account
                  const refreshRes = await fetch(`${API_ROOT}/api/secure/events/admin-users`, { headers, credentials: 'include' });
                  const refreshTxt = await refreshRes.text();
                  let refreshJson; try { refreshJson = JSON.parse(refreshTxt); } catch { /* ignore */ }
                  if (refreshRes.ok) {
                    setUsersSource(refreshJson?.source || '');
                    // Preserve visual deletion state for blocked users
                    const refreshUsersWithVisualState = Array.isArray(refreshJson?.results) ? refreshJson.results.map(user => ({
                      ...user,
                      _deletedLocal: user.status === 'blocked' // Mark blocked users as visually deleted
                    })) : [];
                    setUsers(refreshUsersWithVisualState);
                  }
                }catch(e){ setError(e?.message || 'Create failed'); }
                finally{ setLoading(false); }
              }} style={{ padding: '10px 14px', borderRadius: 8, border: '1px solid #111', background: '#111', color: '#fff' }}>Create</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;