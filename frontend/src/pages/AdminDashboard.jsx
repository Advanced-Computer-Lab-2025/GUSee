import React, { useEffect, useMemo, useState } from 'react';
import LogoutButton from '../components/LogoutButton';
import VendorApplicationsList from '../components/VendorApplicationsList';
import AllEventsView from '../components/AllEventsView';
import AttendanceReport from '../components/AttendanceReport';
import SalesReport from '../components/SalesReport';
import LoyaltyPartners from '../components/LoyaltyPartners';
import NotificationBell from '../components/NotificationBell';

const API_ROOT = (import.meta?.env?.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '');

const AdminDashboard = () => {
  const userData = JSON.parse(localStorage.getItem('userData') || '{}');
  const sessionId = localStorage.getItem('sessionId') || '';
  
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
  const [counts, setCounts] = useState({ bazaar: 0, trip: 0, conference: 0, workshop: 0 });
  const [lists, setLists] = useState({ bazaar: [], trip: [], conference: [], workshop: [] });
  const [source, setSource] = useState('');
  const [tab, setTab] = useState(() => localStorage.getItem('adminDashboardTab') || 'events');
  const [users, setUsers] = useState([]);
  const [userFilter, setUserFilter] = useState('');
  const [createForm, setCreateForm] = useState({ firstName: '', lastName: '', email: '', password: '', role: 'admin' });
  const [registrationRequests, setRegistrationRequests] = useState([]);
  const [requestsLoading, setRequestsLoading] = useState(false);

  const changeTab = (t) => {
    setTab(t);
    localStorage.setItem('adminDashboardTab', t);
  };

  // Load events summary/lists
  useEffect(() => {
    const loadEvents = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(`${API_ROOT}/api/secure/events/admin`, { 
          headers, 
          credentials: 'include' 
        });
        const text = await res.text();
        let data;
        try { 
          data = JSON.parse(text); 
        } catch {
          throw new Error('Invalid JSON response');
        }
        
        if (!res.ok) {
          throw new Error(data?.message || text || `HTTP ${res.status}`);
        }

        setCounts(data?.counts || {});
        setLists(data?.results || {});
        setSource(data?.source || '');
      } catch (err) {
        setError(err?.message || 'Failed to load admin data');
      } finally {
        setLoading(false);
      }
    };
    loadEvents();
  }, [headers]);

  // Load registration requests
  useEffect(() => {
    if (tab !== 'requests') return;
    
    const loadRegistrationRequests = async () => {
      setRequestsLoading(true);
      setError('');
      try {
        const res = await fetch(`${API_ROOT}/api/admin/registration-requests`, { 
          headers, 
          credentials: 'include' 
        });
        if (!res.ok) throw new Error('Failed to load registration requests');
        const data = await res.json();
        setRegistrationRequests(data.requests || []);
      } catch (err) {
        setError(err?.message || 'Failed to load registration requests');
        setRegistrationRequests([]);
      } finally {
        setRequestsLoading(false);
      }
    };
    loadRegistrationRequests();
  }, [tab, headers]);

  // Load users
  useEffect(() => {
    if (tab !== 'users') return;
    
    const loadUsers = async () => {
      setLoading(true);
      setError('');
      try {
        const url = `${API_ROOT}/api/admin/users${userFilter ? `?status=${encodeURIComponent(userFilter)}` : ''}`;
        const res = await fetch(url, { 
          headers, 
          credentials: 'include' 
        });
        
        if (!res.ok) {
          throw new Error(`Failed to load users: ${res.status}`);
        }
        
        const data = await res.json();
        setUsers(data.users || []);
      } catch (err) {
        setError(err?.message || 'Failed to load users');
        setUsers([]);
      } finally {
        setLoading(false);
      }
    };
    loadUsers();
  }, [tab, userFilter, headers]);

  // Registration request handlers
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
    } catch (err) {
      setError(err?.message || 'Failed to approve request');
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
    } catch (err) {
      setError(err?.message || 'Failed to reject request');
    }
  };

  // User management handlers
  const blockUser = async (id) => {
    const userToBlock = users.find(u => u._id === id);
    if (!userToBlock) return;

    const confirmMessage = userToBlock.role === 'admin' 
      ? `Are you sure you want to block the admin user "${userToBlock.email}"? This will prevent them from accessing the system.`
      : `Are you sure you want to block the user "${userToBlock.email}"?`;
    
    if (!window.confirm(confirmMessage)) return;

    try {
      const res = await fetch(`${API_ROOT}/api/admin/users/${id}/block`, {
        method: 'PUT', 
        headers, 
        credentials: 'include'
      });
      
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.message || 'Failed to block user');
      }
      
      setUsers(prev => prev.map(u => u._id === id ? { ...u, status: 'blocked' } : u));
      setError(`User ${userToBlock.email} has been blocked successfully.`);
      setTimeout(() => setError(''), 5000);
    } catch (err) {
      setError(err?.message || 'Failed to block user');
    }
  };

  const unblockUser = async (id) => {
    const userToUnblock = users.find(u => u._id === id);
    if (!userToUnblock) return;

    try {
      const res = await fetch(`${API_ROOT}/api/admin/users/${id}/unblock`, {
        method: 'PUT', 
        headers, 
        credentials: 'include'
      });
      
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.message || 'Failed to unblock user');
      }
      
      setUsers(prev => prev.map(u => u._id === id ? { ...u, status: 'active' } : u));
      setError(`User ${userToUnblock.email} has been unblocked successfully.`);
      setTimeout(() => setError(''), 5000);
    } catch (err) {
      setError(err?.message || 'Failed to unblock user');
    }
  };

  const deleteUser = async (id, userEmail, userRole) => {
    const hardcodedEmails = ['admin@guc.edu.eg', 'events@guc.edu.eg'];
    if (hardcodedEmails.includes(userEmail)) {
      setError('Cannot delete hardcoded admin accounts');
      return;
    }

    if (userEmail === userData.email) {
      setError('Cannot delete your own account');
      return;
    }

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
        method: 'DELETE', 
        headers, 
        credentials: 'include'
      });
      
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.message || 'Failed to delete user');
      }
      
      const result = await res.json();
      setUsers(prev => prev.filter(u => u._id !== id));
      setError(`Account deleted successfully! ${result.message}`);
      setTimeout(() => setError(''), 5000);
    } catch (err) {
      setError(err?.message || 'Failed to delete user');
    } finally {
      setLoading(false);
    }
  };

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
      changeTab('users');
    } catch (err) {
      setError(err?.message || 'Failed to create account');
    } finally {
      setLoading(false);
    }
  };

  const TabButton = ({ tabName, label, count }) => (
    <button 
      onClick={() => changeTab(tabName)}
      style={{
        padding: '8px 16px',
        borderRadius: '8px',
        border: '1px solid #ddd',
        background: tab === tabName ? '#111' : '#fff',
        color: tab === tabName ? '#fff' : '#111',
        cursor: 'pointer',
        fontWeight: '500',
        transition: 'all 0.2s ease'
      }}
    >
      {label} {count !== undefined && `(${count})`}
    </button>
  );

  return (
    <div style={{ padding: '20px', maxWidth: '1400px', margin: '0 auto' }}>
      {/* Header with NotificationBell prominently displayed */}
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'flex-start', 
        marginBottom: '24px',
        flexWrap: 'wrap',
        gap: '16px'
      }}>
        <div>
          <h1 style={{ margin: '0 0 8px 0', fontSize: '32px', fontWeight: '700' }}>
            Admin Dashboard
          </h1>
          <p style={{ margin: 0, color: '#666', fontSize: '16px' }}>
            Welcome, {userData.firstName} {userData.lastName}!
          </p>
        </div>
        
        {/* NotificationBell and LogoutButton - Make sure they're visible */}
        <div style={{ 
          display: 'flex', 
          gap: '16px', 
          alignItems: 'center',
          background: '#fff9fa',
          padding: '12px 16px',
          borderRadius: '12px',
          border: '1px solid #e9ecef'
        }}>
          <div style={{ fontWeight: '600', color: '#495057' }}>Notifications 
          </div>
          <NotificationBell />
          <div style={{ width: '1px', height: '24px', background: '#dee2e6' }}></div>
          <LogoutButton />
        </div>
      </div>

      {/* Tab Navigation */}
      <div style={{ 
        display: 'flex', 
        gap: '8px', 
        flexWrap: 'wrap',
        marginBottom: '24px',
        paddingBottom: '16px',
        borderBottom: '1px solid #eee'
      }}>
        <TabButton tabName="events" label="Events" />
        <TabButton tabName="attendance-report" label="Attendance Report" />
        <TabButton tabName="sales-report" label="Sales Report" />
        <TabButton tabName="users" label="Users" count={users.length} />
        <TabButton tabName="requests" label="Registration Requests" count={registrationRequests.length} />
        <TabButton tabName="vendor-applications" label="Vendor Applications" />
        <TabButton tabName="create" label="Create Accounts" />
        <TabButton tabName="loyalty-partners" label="Loyalty Partners" />
      </div>

      {/* Error Display */}
      {error && (
        <div style={{
          padding: '12px 16px',
          borderRadius: '8px',
          marginBottom: '20px',
          backgroundColor: error.includes('approved') || error.includes('created successfully') || error.includes('successfully') 
            ? '#f0fff4' 
            : '#fff0f0',
          border: `1px solid ${
            error.includes('approved') || error.includes('created successfully') || error.includes('successfully') 
              ? '#2d6' 
              : '#b00020'
          }`,
          color: error.includes('approved') || error.includes('created successfully') || error.includes('successfully') 
            ? '#2d6' 
            : '#b00020'
        }}>
          {error}
        </div>
      )}

      {loading && (
        <div style={{ 
          textAlign: 'center', 
          padding: '40px', 
          color: '#666',
          fontSize: '18px'
        }}>
          Loading...
        </div>
      )}

      {/* Tab Content */}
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

      {tab === 'users' && (
        <div style={{ display: 'grid', gap: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ margin: 0 }}>Registered Users ({users.length})</h2>
            <select 
              value={userFilter} 
              onChange={(e) => setUserFilter(e.target.value)}
              style={{ 
                padding: '8px 12px', 
                borderRadius: '6px', 
                border: '1px solid #ddd',
                fontSize: '14px'
              }}
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="blocked">Blocked</option>
              <option value="pending">Pending</option>
            </select>
          </div>

          <div style={{ 
            border: '1px solid #eee', 
            borderRadius: '12px', 
            overflow: 'hidden',
            backgroundColor: '#fff'
          }}>
            <div style={{ 
              display: 'grid', 
              gridTemplateColumns: '2fr 2fr 1fr 1fr 1fr 1fr', 
              gap: '16px',
              padding: '16px 20px',
              backgroundColor: '#fafafa',
              fontWeight: '600',
              borderBottom: '1px solid #eee'
            }}>
              <div>Name</div>
              <div>Email</div>
              <div>Role</div>
              <div>Status</div>
              <div>Block/Unblock</div>
              <div>Delete</div>
            </div>
            
            {users.map(user => {
              const isBlocked = user.status === 'blocked';
              const isPending = user.status === 'pending';
              const isHardcoded = ['admin@guc.edu.eg', 'events@guc.edu.eg'].includes(user.email);
              const isCurrentUser = user.email === userData.email;
              const canDelete = ['admin', 'event_office'].includes(user.role) && !isHardcoded && !isCurrentUser;
              
              return (
                <div 
                  key={user._id}
                  style={{ 
                    display: 'grid', 
                    gridTemplateColumns: '2fr 2fr 1fr 1fr 1fr 1fr', 
                    gap: '16px',
                    padding: '16px 20px',
                    borderBottom: '1px solid #f5f5f5',
                    alignItems: 'center',
                    opacity: isBlocked ? 0.6 : 1
                  }}
                >
                  <div>
                    {user.firstName} {user.lastName}
                    {isBlocked && <span style={{ marginLeft: '8px', fontSize: '12px', color: '#b00020' }}>(blocked)</span>}
                    {isPending && <span style={{ marginLeft: '8px', fontSize: '12px', color: '#ff9800' }}>(pending)</span>}
                  </div>
                  <div>{user.email}</div>
                  <div style={{ textTransform: 'capitalize' }}>{user.role}</div>
                  <div>
                    <span style={{
                      padding: '4px 8px',
                      borderRadius: '4px',
                      fontSize: '12px',
                      fontWeight: '600',
                      backgroundColor: 
                        user.status === 'active' ? '#e8f5e8' :
                        user.status === 'blocked' ? '#ffe8e8' : '#fff3e0',
                      color:
                        user.status === 'active' ? '#2d6' :
                        user.status === 'blocked' ? '#b00020' : '#ff9800'
                    }}>
                      {user.status}
                    </span>
                  </div>
                  <div>
                    {!isBlocked ? (
                      <button
                        onClick={() => blockUser(user._id)}
                        disabled={isHardcoded || isCurrentUser}
                        style={{
                          padding: '6px 12px',
                          borderRadius: '6px',
                          border: '1px solid #b00020',
                          background: '#fff',
                          color: (isHardcoded || isCurrentUser) ? '#ccc' : '#b00020',
                          cursor: (isHardcoded || isCurrentUser) ? 'not-allowed' : 'pointer',
                          fontSize: '12px'
                        }}
                      >
                        Block
                      </button>
                    ) : (
                      <button
                        onClick={() => unblockUser(user._id)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: '6px',
                          border: '1px solid #2d6',
                          background: '#fff',
                          color: '#2d6',
                          cursor: 'pointer',
                          fontSize: '12px'
                        }}
                      >
                        Unblock
                      </button>
                    )}
                  </div>
                  <div>
                    {canDelete ? (
                      <button
                        onClick={() => deleteUser(user._id, user.email, user.role)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: '6px',
                          border: '1px solid #d32f2f',
                          background: '#fff',
                          color: '#d32f2f',
                          cursor: 'pointer',
                          fontSize: '12px'
                        }}
                      >
                        Delete
                      </button>
                    ) : (
                      <span style={{ color: '#999', fontSize: '12px' }}>
                        {isHardcoded ? 'Protected' : isCurrentUser ? 'Self' : 'N/A'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
            
            {users.length === 0 && (
              <div style={{ 
                padding: '40px', 
                textAlign: 'center', 
                color: '#666',
                fontSize: '16px'
              }}>
                No users found.
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'requests' && (
        <div style={{ display: 'grid', gap: '20px' }}>
          <h2 style={{ margin: 0 }}>Pending Registration Requests ({registrationRequests.length})</h2>
          
          {requestsLoading && (
            <div style={{ textAlign: 'center', padding: '40px', color: '#666' }}>
              Loading requests...
            </div>
          )}
          
          {registrationRequests.length === 0 && !requestsLoading && (
            <div style={{ 
              textAlign: 'center', 
              padding: '60px 40px', 
              color: '#666',
              border: '2px dashed #ddd',
              borderRadius: '12px',
              backgroundColor: '#fafafa'
            }}>
              No pending registration requests.
            </div>
          )}
          
          <div style={{ display: 'grid', gap: '16px' }}>
            {registrationRequests.map(request => (
              <div 
                key={request._id}
                style={{
                  border: '1px solid #e0e0e0',
                  borderRadius: '12px',
                  padding: '24px',
                  backgroundColor: '#fafafa'
                }}
              >
                <div style={{ 
                  display: 'grid', 
                  gridTemplateColumns: '1fr 1fr 1fr auto', 
                  gap: '20px', 
                  alignItems: 'center',
                  marginBottom: '16px'
                }}>
                  <div>
                    <div style={{ fontWeight: '600', fontSize: '16px', marginBottom: '4px' }}>
                      {request.requestedRole === 'vendor' ? request.companyName : `${request.firstName} ${request.lastName}`}
                    </div>
                    <div style={{ fontSize: '14px', color: '#666' }}>{request.email}</div>
                    {request.idNumber && (
                      <div style={{ fontSize: '12px', color: '#666' }}>ID: {request.idNumber}</div>
                    )}
                  </div>
                  
                  <div>
                    <div style={{ fontSize: '14px', color: '#666', marginBottom: '4px' }}>Requested Role</div>
                    <div style={{ fontWeight: '600', textTransform: 'capitalize' }}>{request.requestedRole}</div>
                  </div>
                  
                  <div>
                    <div style={{ fontSize: '14px', color: '#666', marginBottom: '6px' }}>Assign Role</div>
                    <select
                      id={`role-select-${request._id}`}
                      defaultValue={request.requestedRole}
                      style={{ 
                        padding: '8px 12px', 
                        borderRadius: '6px', 
                        border: '1px solid #ccc', 
                        width: '100%',
                        fontSize: '14px'
                      }}
                    >
                      <option value="student">Student</option>
                      <option value="staff">Staff</option>
                      <option value="ta">TA</option>
                      <option value="professor">Professor</option>
                      <option value="vendor">Vendor</option>
                    </select>
                  </div>
                  
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button
                      onClick={() => {
                        const select = document.getElementById(`role-select-${request._id}`);
                        handleApproveRequest(request._id, select.value);
                      }}
                      style={{
                        padding: '10px 16px',
                        borderRadius: '6px',
                        border: '1px solid #2d6',
                        background: '#2d6',
                        color: '#fff',
                        cursor: 'pointer',
                        fontWeight: '600'
                      }}
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleRejectRequest(request._id)}
                      style={{
                        padding: '10px 16px',
                        borderRadius: '6px',
                        border: '1px solid #b00020',
                        background: '#fff',
                        color: '#b00020',
                        cursor: 'pointer',
                        fontWeight: '600'
                      }}
                    >
                      Reject
                    </button>
                  </div>
                </div>

                {/* Vendor documents */}
                {request.requestedRole === 'vendor' && (request.taxCard || request.logo) && (
                  <div style={{ 
                    marginTop: '16px', 
                    padding: '16px', 
                    background: '#fff', 
                    borderRadius: '8px', 
                    border: '1px solid #e0e0e0' 
                  }}>
                    <div style={{ fontWeight: '600', marginBottom: '12px', fontSize: '14px' }}>
                      Company Documents:
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                      {request.taxCard && (
                        <div>
                          <div style={{ fontWeight: '600', marginBottom: '8px', fontSize: '13px' }}>Tax Card:</div>
                          <img 
                            src={request.taxCard} 
                            alt="Tax Card" 
                            style={{ 
                              maxWidth: '100%', 
                              maxHeight: '200px', 
                              border: '1px solid #ddd', 
                              borderRadius: '4px',
                              objectFit: 'contain'
                            }}
                          />
                        </div>
                      )}
                      {request.logo && (
                        <div>
                          <div style={{ fontWeight: '600', marginBottom: '8px', fontSize: '13px' }}>Company Logo:</div>
                          <img 
                            src={request.logo} 
                            alt="Company Logo" 
                            style={{ 
                              maxWidth: '100%', 
                              maxHeight: '200px', 
                              border: '1px solid #ddd', 
                              borderRadius: '4px',
                              objectFit: 'contain'
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}
                
                <div style={{ marginTop: '12px', fontSize: '12px', color: '#666' }}>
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
        <div style={{ minHeight: '60vh', padding: '20px 0' }}>
          <LoyaltyPartners compact={false} />
        </div>
      )}

      {tab === 'create' && (
        <div style={{ maxWidth: '500px' }}>
          <h2 style={{ marginBottom: '20px' }}>Create Admin/Event Office Account</h2>
          
          <div style={{ display: 'grid', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500' }}>
                First Name
              </label>
              <input
                type="text"
                placeholder="First name"
                value={createForm.firstName}
                onChange={(e) => setCreateForm(f => ({ ...f, firstName: e.target.value }))}
                style={{ 
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: '6px',
                  border: '1px solid #ddd',
                  fontSize: '14px'
                }}
              />
            </div>
            
            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500' }}>
                Last Name
              </label>
              <input
                type="text"
                placeholder="Last name"
                value={createForm.lastName}
                onChange={(e) => setCreateForm(f => ({ ...f, lastName: e.target.value }))}
                style={{ 
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: '6px',
                  border: '1px solid #ddd',
                  fontSize: '14px'
                }}
              />
            </div>
            
            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500' }}>
                Email
              </label>
              <input
                type="email"
                placeholder="Email"
                value={createForm.email}
                onChange={(e) => setCreateForm(f => ({ ...f, email: e.target.value }))}
                style={{ 
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: '6px',
                  border: '1px solid #ddd',
                  fontSize: '14px'
                }}
              />
            </div>
            
            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500' }}>
                Password
              </label>
              <input
                type="password"
                placeholder="Password"
                value={createForm.password}
                onChange={(e) => setCreateForm(f => ({ ...f, password: e.target.value }))}
                style={{ 
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: '6px',
                  border: '1px solid #ddd',
                  fontSize: '14px'
                }}
              />
            </div>
            
            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500' }}>
                Role
              </label>
              <select
                value={createForm.role}
                onChange={(e) => setCreateForm(f => ({ ...f, role: e.target.value }))}
                style={{ 
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: '6px',
                  border: '1px solid #ddd',
                  fontSize: '14px'
                }}
              >
                <option value="admin">Admin</option>
                <option value="event_office">Event Office</option>
              </select>
            </div>
            
            <button
              onClick={handleCreateAccount}
              disabled={loading}
              style={{
                width: '100%',
                padding: '12px 16px',
                borderRadius: '6px',
                border: '1px solid #111',
                background: '#111',
                color: '#fff',
                cursor: loading ? 'not-allowed' : 'pointer',
                opacity: loading ? 0.6 : 1,
                fontWeight: '600',
                fontSize: '14px',
                marginTop: '10px'
              }}
            >
              {loading ? 'Creating Account...' : 'Create Account'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;