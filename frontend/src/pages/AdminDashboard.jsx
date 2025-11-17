import React, { useEffect, useMemo, useState } from 'react';
import LogoutButton from '../components/LogoutButton';
import VendorApplicationsList from '../components/VendorApplicationsList';
import AllEventsView from '../components/AllEventsView';
import AttendanceReport from '../components/AttendanceReport';
import SalesReport from '../components/SalesReport';
import LoyaltyPartners from '../components/LoyaltyPartners'; 

const API_ROOT = (import.meta?.env?.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '');

const AdminDashboard = () => {
  const userData = JSON.parse(localStorage.getItem('userData') || '{}');
  const sessionId = localStorage.getItem('sessionId') || '';
  console.log('🧩 Session ID used by AdminDashboard:', sessionId);

  const headers = useMemo(() => {
  const h = {
      'Content-Type': 'application/json',
    };
    if (sessionId) {
      h.Authorization = `Session ${sessionId}`;
      h['x-session-id'] = sessionId;
      h['session-id'] = sessionId;
    }
    return h;
  }, [sessionId]);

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
  const [userFilter, setUserFilter] = useState('');

  // create admin/event_office
  const [createForm, setCreateForm] = useState({ firstName: '', lastName: '', email: '', password: '', role: 'admin' });

  // registration requests
  const [registrationRequests, setRegistrationRequests] = useState([]);
  const [requestsLoading, setRequestsLoading] = useState(false);

  // ====== Search state for events ======
  const [q, setQ] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [prof, setProf] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);

  const groupByKind = (arr = []) => arr.reduce((acc, it) => {
    const k = it.kind || 'unknown';
    (acc[k] ||= []).push(it);
    return acc;
  }, {});

  const [searchTrigger, setSearchTrigger] = useState(0); // new state to trigger refresh

  const runSearch = (e) => {
    if (e) e.preventDefault();
    // bump the trigger value to refresh AllEventsView
    setSearchTrigger(prev => prev + 1);
  };

  const clearSearch = () => {
    setQ('');
    setTypeFilter('');
    setProf('');
    setSearchTrigger(prev => prev + 1);
  };

  // Load events summary/lists
  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(`${API_ROOT}/api/secure/events/admin`, { headers, credentials: 'include' });
        const txt = await res.text();
        let json; try { json = JSON.parse(txt); } catch {}
        if (!res.ok) throw new Error(json?.message || txt || `HTTP ${res.status}`);

        const incomingCounts = json?.counts || {};
        const incomingLists = json?.results || {};
        const incomingSource = json?.source || '';
        setSource(incomingSource);

        setLists(incomingLists);
        setCounts(incomingCounts);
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

  // Load actual registered users from database when tab is active
  useEffect(() => {
    if (tab !== 'users') return;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const url = `${API_ROOT}/api/admin/users${userFilter ? `?status=${encodeURIComponent(userFilter)}` : ''}`;
        const res = await fetch(url, { headers, credentials: 'include' });
        
        if (!res.ok) {
          throw new Error(`Failed to load users: ${res.status}`);
        }
        
        const data = await res.json();
        setUsers(data.users || []);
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

  // Block/Unblock users
  const blockUser = async (id) => {
    const userToBlock = users.find(u => u._id === id);
    if (!userToBlock) return;

    // Show confirmation dialog, especially for admin users
    const confirmMessage = userToBlock.role === 'admin' 
      ? `Are you sure you want to block the admin user "${userToBlock.email}"? This will prevent them from accessing the system.`
      : `Are you sure you want to block the user "${userToBlock.email}"?`;
    
    if (!window.confirm(confirmMessage)) {
      return;
    }

    try {
      const res = await fetch(`${API_ROOT}/api/admin/users/${id}/block`, {
        method: 'PUT', headers, credentials: 'include'
      });
      
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.message || 'Failed to block user');
      }
      
      setUsers(prev => prev.map(u => u._id === id ? { ...u, status: 'blocked' } : u));
      setError(`User ${userToBlock.email} has been blocked successfully.`);
      setTimeout(() => setError(''), 5000);
    } catch (e) {
      setError(e?.message || 'Failed to block user');
    }
  };

  const unblockUser = async (id) => {
    const userToUnblock = users.find(u => u._id === id);
    if (!userToUnblock) return;

    try {
      const res = await fetch(`${API_ROOT}/api/admin/users/${id}/unblock`, {
        method: 'PUT', headers, credentials: 'include'
      });
      
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.message || 'Failed to unblock user');
      }
      
      setUsers(prev => prev.map(u => u._id === id ? { ...u, status: 'active' } : u));
      setError(`User ${userToUnblock.email} has been unblocked successfully.`);
      setTimeout(() => setError(''), 5000);
    } catch (e) {
      setError(e?.message || 'Failed to unblock user');
    }
  };

  // Delete admin/event_office account
  const deleteUser = async (id, userEmail, userRole) => {
    // Check if it's a hardcoded account
    const hardcodedEmails = ['admin@guc.edu.eg', 'events@guc.edu.eg'];
    if (hardcodedEmails.includes(userEmail)) {
      setError('Cannot delete hardcoded admin accounts');
      return;
    }

    // Check if trying to delete self
    if (userEmail === userData.email) {
      setError('Cannot delete your own account');
      return;
    }

    // Check if it's admin or event_office
    if (!['admin', 'event_office'].includes(userRole)) {
      setError('Can only delete admin or event_office accounts');
      return;
    }

    if (!window.confirm(`Are you sure you want to delete this ${userRole} account? This action cannot be undone.`)) {
      return;
    }

    try {
      setLoading(true);
      setError('');
      const res = await fetch(`${API_ROOT}/api/admin/users/${id}`, {
        method: 'DELETE', headers, credentials: 'include'
      });
      
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.message || 'Failed to delete user');
      }
      
      const result = await res.json();
      setUsers(prev => prev.filter(u => u._id !== id));
      setError(`Account deleted successfully! ${result.message}`);
      setTimeout(() => setError(''), 5000);
    } catch (e) {
      setError(e?.message || 'Failed to delete user');
    } finally {
      setLoading(false);
    }
  };

  // Create admin/event_office account
  const handleCreateAccount = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_ROOT}/api/admin/users`, {
        method: 'POST', 
        headers, 
        body: JSON.stringify(createForm), 
        credentials: 'include'
      });
      
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.message || 'Failed to create account');
      }
      
      const result = await res.json();
      setCreateForm({ firstName: '', lastName: '', email: '', password: '', role: 'admin' });
      setError(`Account created successfully! ${result.message}`);
      setTimeout(() => setError(''), 5000);
      
      // Refresh users list
      changeTab('users');
    } catch (e) {
      setError(e?.message || 'Failed to create account');
    } finally {
      setLoading(false);
    }
  };

  // ... rest of your existing event-related functions (handleDelete, handleUndo, renderList) remain the same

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
        <button onClick={() => changeTab('attendance-report')} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #ddd', background: tab==='attendance-report'?'#111':'#fff', color: tab==='attendance-report'?'#fff':'#111' }}>Attendance Report</button>
        <button onClick={() => changeTab('sales-report')} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #ddd', background: tab==='sales-report'?'#111':'#fff', color: tab==='sales-report'?'#fff':'#111' }}>Sales Report</button>
        <button onClick={() => changeTab('users')} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #ddd', background: tab==='users'?'#111':'#fff', color: tab==='users'?'#fff':'#111' }}>Users ({users.length})</button>
        <button onClick={() => changeTab('requests')} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #ddd', background: tab==='requests'?'#111':'#fff', color: tab==='requests'?'#fff':'#111' }}>Registration Requests ({registrationRequests.length})</button>
        <button onClick={() => changeTab('vendor-applications')} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #ddd', background: tab==='vendor-applications'?'#111':'#fff', color: tab==='vendor-applications'?'#fff':'#111' }}>Vendor Applications</button>
        <button onClick={() => changeTab('create')} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid #ddd', background: tab==='create'?'#111':'#fff', color: tab==='create'?'#fff':'#111' }}>Create Accounts</button>
        <button
    onClick={() => changeTab('loyalty-partners')}
    style={{
      padding: '6px 10px',
      borderRadius: 8,
      border: '1px solid #ddd',
      background: tab === 'loyalty-partners' ? '#111' : '#fff',
      color: tab === 'loyalty-partners' ? '#fff' : '#111'
    }}
  >
    Loyalty Partners
  </button>
      </div>

      {error && (
        <div style={{
          color: error.includes('approved') || error.includes('created successfully') ? '#2d6' : '#b00020',
          padding: '12px',
          borderRadius: '8px',
          background: error.includes('approved') || error.includes('created successfully') ? '#f0fff0' : '#fff0f0',
          border: `1px solid ${error.includes('approved') || error.includes('created successfully') ? '#2d6' : '#b00020'}`
        }}>
          {error}
        </div>
      )}
      {loading && <div>Loading…</div>}

      {/* Events tab content remains the same */}
     {tab === 'events' && (
        <div>
          <AllEventsView headers={headers} API_ROOT={API_ROOT} />
        </div>
      )}

      {tab === 'attendance-report' && (
        <AttendanceReport role="admin" />
      )}

      {tab === 'sales-report' && (
        <SalesReport role="admin" />
      )}

      {/* Updated Users tab */}
      {tab === 'users' && (
        <div style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <div style={{ fontWeight: 700 }}>Registered Users ({users.length})</div>
            <select value={userFilter} onChange={(e) => setUserFilter(e.target.value)} style={{ padding: 8, borderRadius: 8, border: '1px solid #ddd' }}>
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="blocked">Blocked</option>
              <option value="pending">Pending</option>
            </select>
          </div>

          <div style={{ border: '1px solid #eee', borderRadius: 12, overflow: 'hidden' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 2fr 2fr 1fr 1fr 1fr', gap: 0, background: '#fafafa', padding: '8px 12px', fontWeight: 700 }}>
              <div>Name</div>
              <div>Email</div>
              <div>Role</div>
              <div>Status</div>
              <div>Block/Unblock</div>
              <div>Delete</div>
            </div>
            {users.map(u => {
              const isBlocked = u.status === 'blocked';
              const isPending = u.status === 'pending';
              const isHardcoded = ['admin@guc.edu.eg', 'events@guc.edu.eg'].includes(u.email);
              const isCurrentUser = u.email === userData.email;
              const canDelete = ['admin', 'event_office'].includes(u.role) && !isHardcoded && !isCurrentUser;
              
              return (
                <div key={u._id} style={{ display: 'grid', gridTemplateColumns: '2fr 2fr 2fr 1fr 1fr 1fr', gap: 0, padding: '10px 12px', borderTop: '1px solid #f0f0f0', alignItems: 'center', opacity: isBlocked ? 0.5 : 1 }}>
                  <div>
                    {u.firstName} {u.lastName}
                    {isBlocked && <span style={{ marginLeft: 6, fontSize: 12, color: '#a00' }}>(blocked)</span>}
                    {isPending && <span style={{ marginLeft: 6, fontSize: 12, color: '#ff9800' }}>(pending)</span>}
                    {isHardcoded && <span style={{ marginLeft: 6, fontSize: 12, color: '#666' }}>(hardcoded)</span>}
                    {isCurrentUser && <span style={{ marginLeft: 6, fontSize: 12, color: '#2196f3' }}>(you)</span>}
                  </div>
                  <div>{u.email}</div>
                  <div style={{ textTransform: 'capitalize' }}>{u.role}</div>
                  <div style={{ fontWeight: 700, color: u.status === 'blocked' ? '#b00020' : u.status === 'pending' ? '#ff9800' : '#2d6' }}>
                    {u.status}
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {!isBlocked ? (
                      <button 
                        onClick={() => blockUser(u._id)} 
                        disabled={isHardcoded || isCurrentUser}
                        style={{ 
                          padding: '4px 8px', 
                          borderRadius: 6, 
                          border: '1px solid #b00020', 
                          background: '#fff', 
                          color: (isHardcoded || isCurrentUser) ? '#aaa' : '#b00020', 
                          cursor: (isHardcoded || isCurrentUser) ? 'default' : 'pointer',
                          fontWeight: u.role === 'admin' ? 'bold' : 'normal'
                        }}
                        title={isHardcoded ? 'Cannot block system accounts' : isCurrentUser ? 'Cannot block your own account' : u.role === 'admin' ? 'Block admin user' : 'Block user'}
                      >
                        {(isHardcoded || isCurrentUser) ? 'Cannot Block' : 'Block'}
                      </button>
                    ) : (
                      <button 
                        onClick={() => unblockUser(u._id)} 
                        style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #2d6', background: '#fff', color: '#2d6', cursor: 'pointer' }}
                      >
                        Unblock
                      </button>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {canDelete ? (
                      <button 
                        onClick={() => deleteUser(u._id, u.email, u.role)} 
                        style={{ 
                          padding: '4px 8px', 
                          borderRadius: 6, 
                          border: '1px solid #d32f2f', 
                          background: '#fff', 
                          color: '#d32f2f', 
                          cursor: 'pointer' 
                        }}
                      >
                        Delete
                      </button>
                    ) : (
                      <span style={{ 
                        padding: '4px 8px', 
                        fontSize: '12px', 
                        color: '#aaa',
                        textAlign: 'center'
                      }}>
                        {isHardcoded ? 'Protected' : isCurrentUser ? 'Self' : 'N/A'}
                      </span>
                    )}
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

      {/* Registration Requests tab remains the same */}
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
                {/* Vendor-specific documents display */}
                {request.requestedRole === 'vendor' && (request.taxCard || request.logo) && (
                  <div style={{ marginTop: 16, padding: 16, background: '#fff', borderRadius: 8, border: '1px solid #e0e0e0' }}>
                    <div style={{ fontWeight: 600, marginBottom: 12, fontSize: '14px', color: '#333' }}>
                      Company Validity Documents:
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                      {request.taxCard && (
                        <div>
                          <div style={{ fontWeight: 600, marginBottom: 8, fontSize: '13px' }}>Tax Card:</div>
                          <img 
                            src={request.taxCard} 
                            alt="Tax Card" 
                            style={{ 
                              maxWidth: '100%', 
                              maxHeight: '200px', 
                              border: '1px solid #ddd', 
                              borderRadius: '4px',
                              objectFit: 'contain',
                              background: '#f5f5f5'
                            }}
                          />
                        </div>
                      )}
                      {request.logo && (
                        <div>
                          <div style={{ fontWeight: 600, marginBottom: 8, fontSize: '13px' }}>Company Logo:</div>
                          <img 
                            src={request.logo} 
                            alt="Company Logo" 
                            style={{ 
                              maxWidth: '100%', 
                              maxHeight: '200px', 
                              border: '1px solid #ddd', 
                              borderRadius: '4px',
                              objectFit: 'contain',
                              background: '#f5f5f5'
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}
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
      {tab === 'loyalty-partners' && (
  <div
    style={{
      minHeight: '60vh',
      padding: '20px 0'
    }}
  >
    <div
      style={{
        maxWidth: 1400,
        margin: '0 auto',
        padding: '0 20px'
      }}
    >
      {/* Header card – adapted from your LoyaltyPartnersPage */}
      <div
        style={{
          background: 'rgba(255,255,255,0.95)',
          borderRadius: 20,
          padding: 32,
          marginBottom: 24,
          boxShadow: '0 20px 60px rgba(0,0,0,0.05)',
          border: '1px solid #e5e7eb'
        }}
      >
        {/* "Back" just goes to Events tab */}
        <button
          onClick={() => changeTab('events')}
          style={{
            padding: '10px 20px',
            borderRadius: '12px',
            border: '1px solid #E5E7EB',
            background: '#fff',
            cursor: 'pointer',
            fontSize: '14px',
            fontWeight: '600',
            color: '#374151',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            marginBottom: 24,
            transition: 'all 0.2s'
          }}
        >
          ← Back to Events
        </button>

        <div style={{ textAlign: 'center' }}>
          <h2
            style={{
              margin: '0 0 12px 0',
              fontSize: '36px',
              fontWeight: '800',
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent'
            }}
          >
            🎁 GUC Loyalty Partners
          </h2>
          <p
            style={{
              margin: 0,
              fontSize: '18px',
              color: '#6B7280',
              fontWeight: '500'
            }}
          >
            Exclusive discounts and offers for GUC community
          </p>
        </div>
      </div>

      {/* Actual list */}
      <LoyaltyPartners compact={false} />
    </div>
  </div>
)}

      {/* Updated Create Accounts tab */}
      {tab === 'create' && (
        <div style={{ display: 'grid', gap: 12, maxWidth: 560 }}>
          <div style={{ fontWeight: 700 }}>Create Admin/Event Office Account</div>
          <div style={{ display: 'grid', gap: 10 }}>
            <input 
              placeholder="First name" 
              value={createForm.firstName} 
              onChange={(e)=>setCreateForm(f=>({...f, firstName: e.target.value}))} 
              style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd' }} 
            />
            <input 
              placeholder="Last name" 
              value={createForm.lastName} 
              onChange={(e)=>setCreateForm(f=>({...f, lastName: e.target.value}))} 
              style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd' }} 
            />
            <input 
              placeholder="Email" 
              type="email" 
              value={createForm.email} 
              onChange={(e)=>setCreateForm(f=>({...f, email: e.target.value}))} 
              style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd' }} 
            />
            <input 
              placeholder="Password" 
              type="password" 
              value={createForm.password} 
              onChange={(e)=>setCreateForm(f=>({...f, password: e.target.value}))} 
              style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd' }} 
            />
            <select 
              value={createForm.role} 
              onChange={(e)=>setCreateForm(f=>({...f, role: e.target.value}))} 
              style={{ padding: 10, borderRadius: 8, border: '1px solid #ddd' }}
            >
              <option value="admin">Admin</option>
              <option value="event_office">Event Office</option>
            </select>
            <div>
              <button
                onClick={handleCreateAccount}
                disabled={loading}
                style={{ 
                  padding: '10px 14px', 
                  borderRadius: 8, 
                  border: '1px solid #111', 
                  background: '#111', 
                  color: '#fff',
                  cursor: loading ? 'not-allowed' : 'pointer',
                  opacity: loading ? 0.6 : 1
                }}
              >
                {loading ? 'Creating...' : 'Create Account'}
              </button>
            </div>
          </div>
          
        </div>
        
      )}
      
    </div>
  );
};

export default AdminDashboard;