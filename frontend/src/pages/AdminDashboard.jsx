import React, { useState, useEffect } from 'react';
import DashboardLayout from '../components/layout/DashboardLayout';
import { Card, Button, Input, Modal } from '../components/ui';
import { adminAPI, eventAPI } from '../services/api';
import './StudentDashboard.css';
import './AdminDashboard.css';

// Icons
const HomeIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
);
const UsersIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
);
const FileIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
);
const ChartIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
);
const StarIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
);
const PlusIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
);
const ShieldIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
);
const SettingsIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
);

const AdminDashboard = () => {
  const [activeTab, setActiveTab] = useState('home');
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState([]);
  const [registrationRequests, setRegistrationRequests] = useState([]);
  const [vendorApplications, setVendorApplications] = useState([]);
  const [loyaltyPartners, setLoyaltyPartners] = useState([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createType, setCreateType] = useState('');
  const [formData, setFormData] = useState({ email: '', password: '', firstName: '', lastName: '' });
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [usersRes, requestsRes, vendorsRes] = await Promise.all([
        adminAPI.getUsers().catch(() => ({ users: [] })),
        adminAPI.getRegistrationRequests().catch(() => ({ requests: [] })),
        adminAPI.getVendorApplications().catch(() => ({ results: [] }))
      ]);
      
      setUsers(usersRes?.users || []);
      setRegistrationRequests(requestsRes?.requests || []);
      setVendorApplications(vendorsRes?.results || []);
      
      // TODO: Add loyalty partners when endpoint available
      setLoyaltyPartners([]);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async (action, type, id, extra) => {
    try {
      switch (action) {
        case 'approve':
          if (type === 'request') {
            // Get the request to find the role
            const req = registrationRequests.find(r => r._id === id);
            await adminAPI.approveRequest(id, req?.requestedRole || extra || 'student');
          }
          if (type === 'vendor') await adminAPI.approveVendor(id);
          break;
        case 'reject':
          if (type === 'request') await adminAPI.rejectRequest(id);
          if (type === 'vendor') await adminAPI.rejectVendor(id);
          break;
        case 'block':
          await adminAPI.blockUser(id);
          break;
        case 'unblock':
          await adminAPI.unblockUser(id);
          break;
        case 'delete':
          if (window.confirm('Are you sure you want to delete this user?')) {
            await adminAPI.deleteUser(id);
          }
          break;
      }
      loadData();
    } catch (error) {
      console.error(`Error ${action}:`, error);
      alert(error.message || `Failed to ${action}.`);
    }
  };

  const openCreateModal = (type) => {
    setCreateType(type);
    setFormData({ email: '', password: '', firstName: '', lastName: '' });
    setShowCreateModal(true);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      await adminAPI.createAccount({
        firstName: formData.firstName,
        lastName: formData.lastName,
        email: formData.email,
        password: formData.password,
        role: createType
      });
      setShowCreateModal(false);
      setFormData({ email: '', password: '', firstName: '', lastName: '' });
      loadData();
      alert(`${createType} account created successfully!`);
    } catch (error) {
      console.error('Error creating account:', error);
      alert(error.message || 'Failed to create account.');
    } finally {
      setCreating(false);
    }
  };

  const menuItems = [
    { id: 'home', label: 'Dashboard', icon: <HomeIcon />, onClick: () => setActiveTab('home') },
    { divider: true, label: 'User Management' },
    { id: 'users', label: 'All Users', icon: <UsersIcon />, onClick: () => setActiveTab('users'), badge: users.length || null },
    { id: 'requests', label: 'Registration Requests', icon: <FileIcon />, onClick: () => setActiveTab('requests'), badge: registrationRequests.filter(r => r.status === 'pending').length || null },
    { id: 'vendors', label: 'Vendor Applications', icon: <ShieldIcon />, onClick: () => setActiveTab('vendors'), badge: vendorApplications.filter(v => v.status === 'pending').length || null },
    { divider: true, label: 'Settings' },
    { id: 'create', label: 'Create Accounts', icon: <PlusIcon />, onClick: () => setActiveTab('create') },
    { id: 'loyalty', label: 'Loyalty Partners', icon: <StarIcon />, onClick: () => setActiveTab('loyalty') },
    { id: 'reports', label: 'Reports', icon: <ChartIcon />, onClick: () => setActiveTab('reports') },
  ];

  const getStatusColor = (status) => {
    const colors = { pending: '#F59E0B', approved: '#10B981', rejected: '#EF4444', active: '#10B981', blocked: '#EF4444' };
    return colors[status] || '#6B7280';
  };

  const pendingRequests = registrationRequests.filter(r => r.status === 'pending').length;
  const pendingVendors = vendorApplications.filter(v => v.status === 'pending').length;

  return (
    <DashboardLayout 
      menuItems={menuItems}
      title={activeTab === 'home' ? 'Admin Dashboard' : undefined}
      subtitle={activeTab === 'home' ? 'System administration and user management' : undefined}
    >
      {loading ? (
        <div className="dashboard-loading">
          <div className="loading-spinner"></div>
          <p>Loading...</p>
        </div>
      ) : (
        <>
          {/* HOME */}
          {activeTab === 'home' && (
            <div className="admin-home">
              <div className="quick-stats">
                <Card className="stat-card stat-events">
                  <div className="stat-icon"><UsersIcon /></div>
                  <div className="stat-content">
                    <span className="stat-value">{users.length}</span>
                    <span className="stat-label">Total Users</span>
                  </div>
                </Card>
                <Card className="stat-card stat-registrations">
                  <div className="stat-icon"><FileIcon /></div>
                  <div className="stat-content">
                    <span className="stat-value">{pendingRequests}</span>
                    <span className="stat-label">Pending Requests</span>
                  </div>
                </Card>
                <Card className="stat-card stat-wallet">
                  <div className="stat-icon"><ShieldIcon /></div>
                  <div className="stat-content">
                    <span className="stat-value">{pendingVendors}</span>
                    <span className="stat-label">Vendor Applications</span>
                  </div>
                </Card>
                <Card className="stat-card stat-notifications">
                  <div className="stat-icon"><StarIcon /></div>
                  <div className="stat-content">
                    <span className="stat-value">{loyaltyPartners.length}</span>
                    <span className="stat-label">Loyalty Partners</span>
                  </div>
                </Card>
              </div>

              {pendingRequests > 0 && (
                <section className="dashboard-section">
                  <div className="section-header">
                    <h2>Pending Registration Requests</h2>
                    <Button variant="ghost" size="sm" onClick={() => setActiveTab('requests')}>View All</Button>
                  </div>
                  <div className="requests-list">
                    {registrationRequests.filter(r => r.status === 'pending').slice(0, 3).map((req, i) => (
                      <Card key={req._id} className={`request-item stagger-${i + 1}`}>
                        <div className="request-info">
                          <h4>{req.firstName} {req.lastName}</h4>
                          <span>{req.email}</span>
                          <span className="request-role">{req.role}</span>
                        </div>
                        <div className="request-actions">
                          <Button variant="success" size="sm" onClick={() => handleAction('approve', 'request', req._id)}>Approve</Button>
                          <Button variant="danger" size="sm" onClick={() => handleAction('reject', 'request', req._id)}>Reject</Button>
                        </div>
                      </Card>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* USERS */}
          {activeTab === 'users' && (
            <div className="users-page">
              <h2 className="page-title">All Users</h2>
              <div className="users-list">
                {users.map((user, i) => (
                  <Card key={user._id} className={`user-card stagger-${(i % 6) + 1}`}>
                    <div className="user-avatar">
                      {(user.firstName?.[0] || user.email?.[0] || 'U').toUpperCase()}
                    </div>
                    <div className="user-info">
                      <h4>{user.firstName} {user.lastName}</h4>
                      <span className="user-email">{user.email}</span>
                      <span className="user-role">{user.role}</span>
                    </div>
                    <div className="user-status" style={{ backgroundColor: getStatusColor(user.status) }}>
                      {user.status || 'active'}
                    </div>
                    <div className="user-actions">
                      {user.status === 'blocked' ? (
                        <Button variant="success" size="xs" onClick={() => handleAction('unblock', 'user', user._id)}>Unblock</Button>
                      ) : (
                        <Button variant="secondary" size="xs" onClick={() => handleAction('block', 'user', user._id)}>Block</Button>
                      )}
                      <Button variant="danger" size="xs" onClick={() => handleAction('delete', 'user', user._id)}>Delete</Button>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* REQUESTS */}
          {activeTab === 'requests' && (
            <div className="requests-page">
              <h2 className="page-title">Registration Requests</h2>
              {registrationRequests.length > 0 ? (
                <div className="requests-list full">
                  {registrationRequests.map((req, i) => (
                    <Card key={req._id} className={`request-card stagger-${(i % 6) + 1}`}>
                      <div className="request-content">
                        <h3>{req.firstName} {req.lastName}</h3>
                        <span className="request-email">{req.email}</span>
                        <span className="request-role-badge">{req.role}</span>
                      </div>
                      <div className="request-status" style={{ backgroundColor: getStatusColor(req.status) }}>
                        {req.status}
                      </div>
                      {req.status === 'pending' && (
                        <div className="request-actions">
                          <Button variant="success" size="sm" onClick={() => handleAction('approve', 'request', req._id)}>Approve</Button>
                          <Button variant="danger" size="sm" onClick={() => handleAction('reject', 'request', req._id)}>Reject</Button>
                        </div>
                      )}
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="empty-state-large">
                  <FileIcon />
                  <h3>No Pending Requests</h3>
                </div>
              )}
            </div>
          )}

          {/* VENDORS */}
          {activeTab === 'vendors' && (
            <div className="vendors-page">
              <h2 className="page-title">Vendor Applications</h2>
              {vendorApplications.length > 0 ? (
                <div className="vendors-list">
                  {vendorApplications.map((vendor, i) => (
                    <Card key={vendor._id} className={`vendor-card stagger-${(i % 6) + 1}`}>
                      <div className="vendor-info">
                        <h3>{vendor.companyName}</h3>
                        <span className="vendor-email">{vendor.email}</span>
                      </div>
                      <div className="vendor-status" style={{ backgroundColor: getStatusColor(vendor.status) }}>
                        {vendor.status}
                      </div>
                      {vendor.status === 'pending' && (
                        <div className="vendor-actions">
                          <Button variant="success" size="sm" onClick={() => handleAction('approve', 'vendor', vendor._id)}>Approve</Button>
                          <Button variant="danger" size="sm" onClick={() => handleAction('reject', 'vendor', vendor._id)}>Reject</Button>
                        </div>
                      )}
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="empty-state-large">
                  <ShieldIcon />
                  <h3>No Vendor Applications</h3>
                </div>
              )}
            </div>
          )}

          {/* CREATE ACCOUNTS */}
          {activeTab === 'create' && (
            <div className="create-page">
              <h2 className="page-title">Create Accounts</h2>
              <div className="create-options">
                <Card className="create-option" hover onClick={() => openCreateModal('admin')}>
                  <ShieldIcon />
                  <h3>Admin Account</h3>
                  <p>Create a new administrator</p>
                </Card>
                <Card className="create-option" hover onClick={() => openCreateModal('event_office')}>
                  <UsersIcon />
                  <h3>Event Office Account</h3>
                  <p>Create an event office user</p>
                </Card>
              </div>
            </div>
          )}

          {/* LOYALTY */}
          {activeTab === 'loyalty' && (
            <div className="loyalty-page">
              <div className="section-header">
                <h2 className="page-title">Loyalty Partners</h2>
                <Button variant="primary" icon={<PlusIcon />}>Add Partner</Button>
              </div>
              {loyaltyPartners.length > 0 ? (
                <div className="partners-grid">
                  {loyaltyPartners.map((partner, i) => (
                    <Card key={partner._id} className={`partner-card stagger-${(i % 6) + 1}`} hover>
                      <h3>{partner.name}</h3>
                      <p>{partner.description}</p>
                      <div className="partner-discount">{partner.discount}% OFF</div>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="empty-state-large">
                  <StarIcon />
                  <h3>No Loyalty Partners</h3>
                  <p>Add partners to offer discounts</p>
                </div>
              )}
            </div>
          )}

          {/* REPORTS */}
          {activeTab === 'reports' && (
            <div className="reports-page">
              <h2 className="page-title">Reports</h2>
              <div className="reports-grid">
                <Card className="report-card" hover>
                  <ChartIcon />
                  <h3>Attendance Report</h3>
                  <p>View attendance statistics</p>
                </Card>
                <Card className="report-card" hover>
                  <ChartIcon />
                  <h3>Sales Report</h3>
                  <p>View revenue and payments</p>
                </Card>
                <Card className="report-card" hover>
                  <ChartIcon />
                  <h3>User Analytics</h3>
                  <p>View user growth trends</p>
                </Card>
              </div>
            </div>
          )}
        </>
      )}

      {/* Create Account Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title={`Create ${createType === 'admin' ? 'Admin' : 'Event Office'} Account`}
      >
        <form onSubmit={handleCreate} className="create-form">
          <div className="form-row">
            <Input
              label="First Name"
              value={formData.firstName}
              onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
              required
            />
            <Input
              label="Last Name"
              value={formData.lastName}
              onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
              required
            />
          </div>
          <Input
            label="Email"
            type="email"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            placeholder={createType === 'admin' ? 'admin@guc.edu.eg' : 'events@guc.edu.eg'}
            required
          />
          <Input
            label="Password"
            type="password"
            value={formData.password}
            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
            required
          />
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowCreateModal(false)}>Cancel</Button>
            <Button type="submit" variant="primary" loading={creating}>Create Account</Button>
          </Modal.Footer>
        </form>
      </Modal>
    </DashboardLayout>
  );
};

export default AdminDashboard;
