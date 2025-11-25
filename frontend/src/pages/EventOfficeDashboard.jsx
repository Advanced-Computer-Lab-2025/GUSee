import React, { useState, useEffect } from 'react';
import DashboardLayout from '../components/layout/DashboardLayout';
import { Card, Button, Input, Modal } from '../components/ui';
import { eventAPI, vendorAPI, registrationAPI, notificationAPI } from '../services/api';
import './StudentDashboard.css';
import './EventOfficeDashboard.css';

// Icons
const HomeIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
);
const CalendarIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
);
const StoreIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>
);
const MapIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>
);
const BookIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
);
const UsersIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
);
const ChartIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
);
const GymIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6.5 6.5L17.5 17.5M6.5 17.5L17.5 6.5M2 12h4M18 12h4M12 2v4M12 18v4"/></svg>
);
const VoteIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
);
const PlusIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
);
const BellIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
);

const EventOfficeDashboard = () => {
  const [activeTab, setActiveTab] = useState('home');
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [bazaars, setBazaars] = useState([]);
  const [trips, setTrips] = useState([]);
  const [workshops, setWorkshops] = useState([]);
  const [conferences, setConferences] = useState([]);
  const [gymSessions, setGymSessions] = useState([]);
  const [vendorApplications, setVendorApplications] = useState([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createType, setCreateType] = useState('');
  const [formData, setFormData] = useState({});
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem('userData');
    if (stored) {
      setUserData(JSON.parse(stored));
    }
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [bazaarsRes, tripsRes, workshopsRes, conferencesRes, gymRes] = await Promise.all([
        eventAPI.getBazaars().catch(() => ({ bazaars: [] })),
        eventAPI.getTrips().catch(() => ({ trips: [] })),
        eventAPI.getWorkshops().catch(() => ({ workshops: [] })),
        eventAPI.getConferences().catch(() => ({ conferences: [] })),
        eventAPI.getGymSessions().catch(() => ({ sessions: [] }))
      ]);
      
      setBazaars(bazaarsRes?.bazaars || []);
      setTrips(tripsRes?.trips || []);
      setWorkshops(workshopsRes?.workshops || []);
      setConferences(conferencesRes?.conferences || []);
      setGymSessions(gymRes?.sessions || []);
      
      // TODO: Add vendor applications endpoint when available
      setVendorApplications([]);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = (type) => {
    setCreateType(type);
    setFormData({});
    setShowCreateModal(true);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const payload = {
        ...formData,
        capacity: formData.capacity ? parseInt(formData.capacity) : undefined,
        price: formData.price ? parseFloat(formData.price) : 0
      };
      
      switch (createType) {
        case 'bazaar':
          await eventAPI.createBazaar(payload);
          break;
        case 'trip':
          await eventAPI.createTrip(payload);
          break;
        case 'conference':
          await eventAPI.createConference(payload);
          break;
        case 'gym':
          await eventAPI.createGymSession(payload);
          break;
      }
      setShowCreateModal(false);
      setFormData({});
      loadData();
    } catch (error) {
      console.error('Error creating:', error);
      alert(error.message || 'Failed to create. Please try again.');
    } finally {
      setCreating(false);
    }
  };

  const handleApprove = async (type, id) => {
    try {
      if (type === 'workshop') {
        await eventAPI.acceptWorkshop(id);
      }
      // TODO: Add vendor approval when endpoint available
      loadData();
    } catch (error) {
      console.error('Error approving:', error);
      alert(error.message || 'Failed to approve.');
    }
  };

  const handleReject = async (type, id) => {
    try {
      if (type === 'workshop') {
        await eventAPI.rejectWorkshop(id, 'Rejected by Event Office');
      }
      // TODO: Add vendor rejection when endpoint available
      loadData();
    } catch (error) {
      console.error('Error rejecting:', error);
      alert(error.message || 'Failed to reject.');
    }
  };

  const menuItems = [
    { id: 'home', label: 'Dashboard', icon: <HomeIcon />, onClick: () => setActiveTab('home') },
    { divider: true, label: 'Events' },
    { id: 'bazaars', label: 'Bazaars', icon: <StoreIcon />, onClick: () => setActiveTab('bazaars'), badge: bazaars.length || null },
    { id: 'trips', label: 'Trips', icon: <MapIcon />, onClick: () => setActiveTab('trips'), badge: trips.length || null },
    { id: 'workshops', label: 'Workshops', icon: <BookIcon />, onClick: () => setActiveTab('workshops'), badge: workshops.filter(w => w.status === 'pending').length || null },
    { id: 'conferences', label: 'Conferences', icon: <CalendarIcon />, onClick: () => setActiveTab('conferences') },
    { id: 'gym', label: 'Gym Sessions', icon: <GymIcon />, onClick: () => setActiveTab('gym') },
    { divider: true, label: 'Management' },
    { id: 'vendors', label: 'Vendor Apps', icon: <UsersIcon />, onClick: () => setActiveTab('vendors'), badge: vendorApplications.filter(v => v.status === 'pending').length || null },
    { id: 'reports', label: 'Reports', icon: <ChartIcon />, onClick: () => setActiveTab('reports') },
    { id: 'polls', label: 'Vendor Polls', icon: <VoteIcon />, onClick: () => setActiveTab('polls') },
  ];

  const formatDate = (date) => new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  const getStatusColor = (status) => {
    const colors = { pending: '#F59E0B', approved: '#10B981', rejected: '#EF4444', draft: '#6B7280', active: '#10B981' };
    return colors[status] || '#6B7280';
  };

  const totalEvents = bazaars.length + trips.length + workshops.length + conferences.length + gymSessions.length;
  const pendingApprovals = workshops.filter(w => w.status === 'pending').length + vendorApplications.filter(v => v.status === 'pending').length;

  return (
    <DashboardLayout 
      menuItems={menuItems}
      title={activeTab === 'home' ? 'Event Office Dashboard' : undefined}
      subtitle={activeTab === 'home' ? 'Manage all GUC events and activities' : undefined}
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
            <div className="eo-home">
              <div className="quick-stats">
                <Card className="stat-card stat-events">
                  <div className="stat-icon"><CalendarIcon /></div>
                  <div className="stat-content">
                    <span className="stat-value">{totalEvents}</span>
                    <span className="stat-label">Total Events</span>
                  </div>
                </Card>
                <Card className="stat-card stat-registrations">
                  <div className="stat-icon"><UsersIcon /></div>
                  <div className="stat-content">
                    <span className="stat-value">{vendorApplications.length}</span>
                    <span className="stat-label">Vendor Applications</span>
                  </div>
                </Card>
                <Card className="stat-card stat-wallet">
                  <div className="stat-icon"><BellIcon /></div>
                  <div className="stat-content">
                    <span className="stat-value">{pendingApprovals}</span>
                    <span className="stat-label">Pending Approvals</span>
                  </div>
                </Card>
              </div>

              <div className="quick-actions">
                <h3>Quick Actions</h3>
                <div className="actions-grid">
                  <Button variant="primary" icon={<PlusIcon />} onClick={() => openCreateModal('bazaar')}>New Bazaar</Button>
                  <Button variant="primary" icon={<PlusIcon />} onClick={() => openCreateModal('trip')}>New Trip</Button>
                  <Button variant="primary" icon={<PlusIcon />} onClick={() => openCreateModal('conference')}>New Conference</Button>
                  <Button variant="primary" icon={<PlusIcon />} onClick={() => openCreateModal('gym')}>New Gym Session</Button>
                </div>
              </div>

              {workshops.filter(w => w.status === 'pending').length > 0 && (
                <section className="dashboard-section">
                  <div className="section-header">
                    <h2>Pending Workshop Approvals</h2>
                  </div>
                  <div className="pending-list">
                    {workshops.filter(w => w.status === 'pending').slice(0, 3).map((workshop, i) => (
                      <Card key={workshop._id} className={`pending-item stagger-${i + 1}`}>
                        <div className="pending-info">
                          <h4>{workshop.name}</h4>
                          <span>{workshop.professors?.[0]?.name || 'Unknown Professor'}</span>
                        </div>
                        <div className="pending-actions">
                          <Button variant="success" size="sm" onClick={() => handleApprove('workshop', workshop._id)}>Approve</Button>
                          <Button variant="danger" size="sm" onClick={() => handleReject('workshop', workshop._id)}>Reject</Button>
                        </div>
                      </Card>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* BAZAARS */}
          {activeTab === 'bazaars' && (
            <div className="events-page">
              <div className="section-header">
                <h2 className="page-title">Bazaars</h2>
                <Button variant="primary" icon={<PlusIcon />} onClick={() => openCreateModal('bazaar')}>Create Bazaar</Button>
              </div>
              <div className="events-grid large">
                {bazaars.map((bazaar, i) => (
                  <Card key={bazaar._id} className={`event-card stagger-${(i % 6) + 1}`} hover>
                    <div className="event-type-badge" style={{ backgroundColor: getStatusColor(bazaar.status) }}>{bazaar.status}</div>
                    <h3 className="event-title">{bazaar.name}</h3>
                    <p className="event-description">{bazaar.description}</p>
                    <div className="event-meta">
                      <span>{formatDate(bazaar.startDate)}</span>
                      <span>📍 {bazaar.location}</span>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* TRIPS */}
          {activeTab === 'trips' && (
            <div className="events-page">
              <div className="section-header">
                <h2 className="page-title">Trips</h2>
                <Button variant="primary" icon={<PlusIcon />} onClick={() => openCreateModal('trip')}>Create Trip</Button>
              </div>
              <div className="events-grid large">
                {trips.map((trip, i) => (
                  <Card key={trip._id} className={`event-card stagger-${(i % 6) + 1}`} hover>
                    <div className="event-type-badge" style={{ backgroundColor: getStatusColor(trip.status) }}>{trip.status}</div>
                    <h3 className="event-title">{trip.name}</h3>
                    <p className="event-description">{trip.description}</p>
                    <div className="event-meta">
                      <span>{formatDate(trip.startDate)}</span>
                      <span>📍 {trip.location}</span>
                    </div>
                    <div className="event-footer">
                      <div className="event-price">EGP {trip.price}</div>
                      <span>{trip.participants?.length || 0}/{trip.capacity} registered</span>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* WORKSHOPS */}
          {activeTab === 'workshops' && (
            <div className="events-page">
              <div className="section-header">
                <h2 className="page-title">Workshops</h2>
              </div>
              <div className="workshops-tabs">
                <span className="tab active">All ({workshops.length})</span>
                <span className="tab">Pending ({workshops.filter(w => w.status === 'pending').length})</span>
              </div>
              <div className="events-grid large">
                {workshops.map((workshop, i) => (
                  <Card key={workshop._id} className={`event-card stagger-${(i % 6) + 1}`} hover>
                    <div className="event-type-badge" style={{ backgroundColor: getStatusColor(workshop.status) }}>{workshop.status}</div>
                    <h3 className="event-title">{workshop.name}</h3>
                    <p className="event-description">{workshop.description}</p>
                    <div className="event-meta">
                      <span>{formatDate(workshop.startDate)}</span>
                      <span>{workshop.registeredUsers?.length || 0}/{workshop.capacity}</span>
                    </div>
                    {workshop.status === 'pending' && (
                      <div className="event-footer">
                        <Button variant="success" size="sm" onClick={() => handleApprove('workshop', workshop._id)}>Approve</Button>
                        <Button variant="danger" size="sm" onClick={() => handleReject('workshop', workshop._id)}>Reject</Button>
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* CONFERENCES */}
          {activeTab === 'conferences' && (
            <div className="events-page">
              <div className="section-header">
                <h2 className="page-title">Conferences</h2>
                <Button variant="primary" icon={<PlusIcon />} onClick={() => openCreateModal('conference')}>Create Conference</Button>
              </div>
              {conferences.length > 0 ? (
                <div className="events-grid large">
                  {conferences.map((conf, i) => (
                    <Card key={conf._id} className={`event-card stagger-${(i % 6) + 1}`} hover>
                      <h3 className="event-title">{conf.name}</h3>
                      <p className="event-description">{conf.description}</p>
                      <div className="event-meta">
                        <span>{formatDate(conf.startDate)}</span>
                      </div>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="empty-state-large">
                  <CalendarIcon />
                  <h3>No Conferences</h3>
                  <p>Create your first conference</p>
                </div>
              )}
            </div>
          )}

          {/* GYM */}
          {activeTab === 'gym' && (
            <div className="events-page">
              <div className="section-header">
                <h2 className="page-title">Gym Sessions</h2>
                <Button variant="primary" icon={<PlusIcon />} onClick={() => openCreateModal('gym')}>Create Session</Button>
              </div>
              <div className="events-grid large">
                {gymSessions.map((session, i) => (
                  <Card key={session._id} className={`event-card stagger-${(i % 6) + 1}`} hover>
                    <h3 className="event-title">{session.name}</h3>
                    <div className="event-meta">
                      <span>{session.type}</span>
                      <span>{formatDate(session.date)}</span>
                      <span>{session.startTime} - {session.endTime}</span>
                    </div>
                    <div className="event-footer">
                      <span>{session.registeredUsers?.length || 0}/{session.maxParticipants}</span>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* VENDORS */}
          {activeTab === 'vendors' && (
            <div className="vendors-page">
              <h2 className="page-title">Vendor Applications</h2>
              {vendorApplications.length > 0 ? (
                <div className="vendors-list">
                  {vendorApplications.map((app, i) => (
                    <Card key={app._id} className={`vendor-card stagger-${(i % 6) + 1}`}>
                      <div className="vendor-info">
                        <h3>{app.companyName || 'Vendor'}</h3>
                        <span className="vendor-email">{app.email}</span>
                        <span className="vendor-bazaar">Applied to: {app.bazaarName}</span>
                      </div>
                      <div className="vendor-status" style={{ backgroundColor: getStatusColor(app.status) }}>
                        {app.status}
                      </div>
                      {app.status === 'pending' && (
                        <div className="vendor-actions">
                          <Button variant="success" size="sm" onClick={() => handleApprove('vendor', app._id)}>Approve</Button>
                          <Button variant="danger" size="sm" onClick={() => handleReject('vendor', app._id)}>Reject</Button>
                        </div>
                      )}
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="empty-state-large">
                  <UsersIcon />
                  <h3>No Applications</h3>
                </div>
              )}
            </div>
          )}

          {/* REPORTS */}
          {activeTab === 'reports' && (
            <div className="reports-page">
              <h2 className="page-title">Reports</h2>
              <div className="reports-grid">
                <Card className="report-card" hover onClick={() => {}}>
                  <ChartIcon />
                  <h3>Attendance Report</h3>
                  <p>View attendance statistics</p>
                </Card>
                <Card className="report-card" hover onClick={() => {}}>
                  <ChartIcon />
                  <h3>Sales Report</h3>
                  <p>View revenue and payments</p>
                </Card>
                <Card className="report-card" hover onClick={() => {}}>
                  <ChartIcon />
                  <h3>Registration Report</h3>
                  <p>View registration trends</p>
                </Card>
              </div>
            </div>
          )}

          {/* POLLS */}
          {activeTab === 'polls' && (
            <div className="polls-page">
              <div className="section-header">
                <h2 className="page-title">Vendor Polls</h2>
                <Button variant="primary" icon={<PlusIcon />}>Create Poll</Button>
              </div>
              <div className="coming-soon">
                <VoteIcon />
                <h3>Vendor Polls</h3>
                <p>Create polls to let users vote for vendors</p>
              </div>
            </div>
          )}
        </>
      )}

      {/* Create Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title={`Create ${createType.charAt(0).toUpperCase() + createType.slice(1)}`}
      >
        <form onSubmit={handleCreate} className="create-form">
          <Input
            label="Name"
            value={formData.name || ''}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder={`Enter ${createType} name`}
            required
          />
          <div className="form-row">
            <Input
              label="Start Date"
              type="datetime-local"
              value={formData.startDate || ''}
              onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
              required
            />
            <Input
              label="End Date"
              type="datetime-local"
              value={formData.endDate || ''}
              onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
              required
            />
          </div>
          <Input
            label="Location"
            value={formData.location || ''}
            onChange={(e) => setFormData({ ...formData, location: e.target.value })}
            placeholder="Enter location"
            required
          />
          {(createType === 'trip' || createType === 'conference') && (
            <div className="form-row">
              <Input
                label="Capacity"
                type="number"
                value={formData.capacity || ''}
                onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
              />
              <Input
                label="Price (EGP)"
                type="number"
                value={formData.price || ''}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
              />
            </div>
          )}
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea
              className="form-textarea"
              value={formData.description || ''}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={4}
            />
          </div>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowCreateModal(false)}>Cancel</Button>
            <Button type="submit" variant="primary" loading={creating}>Create</Button>
          </Modal.Footer>
        </form>
      </Modal>
    </DashboardLayout>
  );
};

export default EventOfficeDashboard;
