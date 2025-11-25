import React, { useState, useEffect } from 'react';
import DashboardLayout from '../components/layout/DashboardLayout';
import { Card, Button, Input, Modal } from '../components/ui';
import { eventAPI, registrationAPI, notificationAPI } from '../services/api';
import './StudentDashboard.css';
import './ProfessorDashboard.css';

// Icons
const HomeIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <polyline points="9 22 9 12 15 12 15 22" />
  </svg>
);

const BookIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
  </svg>
);

const PlusIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);

const CalendarIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);

const TicketIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
  </svg>
);

const BellIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
  </svg>
);

const ProfessorDashboard = () => {
  const [activeTab, setActiveTab] = useState('home');
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [myWorkshops, setMyWorkshops] = useState([]);
  const [events, setEvents] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  // Add these to your formData state:
const [formData, setFormData] = useState({
  name: '',
  description: '',
  location: '',
  startDate: '',
  endDate: '',
  capacity: '',
  price: '',
  // ADD THESE REQUIRED FIELDS:
  registrationDeadline: '',
  faculty: '',
  agenda: '',
  requiredBudget: '',
  fundingSource: ''
});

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
      
      // Get all workshops and filter for user's workshops
      const workshopsRes = await eventAPI.getWorkshops().catch(() => ({ workshops: [] }));
      const workshops = workshopsRes?.workshops || workshopsRes || [];
      const userEmail = JSON.parse(localStorage.getItem('userData') || '{}').email;
      const userId = JSON.parse(localStorage.getItem('userData') || '{}')._id;
      
      const mine = (Array.isArray(workshops) ? workshops : []).filter(w => 
        w.professors?.some(p => p.email === userEmail || p === userEmail || p._id === userId || p === userId)
      );
      setMyWorkshops(mine);

      const [bazaarsRes, tripsRes, gymSessionsRes] = await Promise.all([
        eventAPI.getBazaars().catch(() => ({ bazaars: [] })),
        eventAPI.getTrips().catch(() => ({ trips: [] })),
        eventAPI.getGymSessions().catch(() => ({ sessions: [] }))
      ]);
      
      const bazaars = bazaarsRes?.bazaars || bazaarsRes || [];
      const trips = tripsRes?.trips || tripsRes || [];
      const gymSessions = gymSessionsRes?.sessions || gymSessionsRes || [];
      
      const allEvents = [
        ...(Array.isArray(bazaars) ? bazaars : []).map(e => ({ ...e, type: 'bazaar' })),
        ...(Array.isArray(trips) ? trips : []).map(e => ({ ...e, type: 'trip' })),
        ...(Array.isArray(workshops) ? workshops : []).filter(w => w.status === 'approved').map(e => ({ ...e, type: 'workshop' })),
        ...(Array.isArray(gymSessions) ? gymSessions : []).map(e => ({ ...e, type: 'gym' }))
      ];
      setEvents(allEvents);

      const regsRes = await registrationAPI.mine().catch(() => ({ registrations: [] }));
      setRegistrations(regsRes?.registrations || []);

      const notifsRes = await notificationAPI.getNotifications().catch(() => ({ notifications: [], unreadCount: 0 }));
      setNotifications(notifsRes?.notifications || []);
      setUnreadCount(notifsRes?.unreadCount || 0);

    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateWorkshop = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      await eventAPI.createWorkshop({
        ...formData,
        capacity: parseInt(formData.capacity),
        price: parseFloat(formData.price) || 0,
        status: 'pending'
      });
      setShowCreateModal(false);
      setFormData({
        name: '',
        description: '',
        location: '',
        startDate: '',
        endDate: '',
        capacity: '',
        price: ''
      });
      loadData();
    } catch (error) {
      console.error('Error creating workshop:', error);
    } finally {
      setCreating(false);
    }
  };

  const menuItems = [
    { id: 'home', label: 'Home', icon: <HomeIcon />, onClick: () => setActiveTab('home') },
    { divider: true, label: 'Workshops' },
    { id: 'my-workshops', label: 'My Workshops', icon: <BookIcon />, onClick: () => setActiveTab('my-workshops'), badge: myWorkshops.length || null },
    { id: 'create', label: 'Create Workshop', icon: <PlusIcon />, onClick: () => setShowCreateModal(true) },
    { divider: true, label: 'Events' },
    { id: 'events', label: 'Browse Events', icon: <CalendarIcon />, onClick: () => setActiveTab('events') },
    { id: 'registrations', label: 'My Registrations', icon: <TicketIcon />, onClick: () => setActiveTab('registrations') },
    { divider: true, label: 'More' },
    { id: 'notifications', label: 'Notifications', icon: <BellIcon />, onClick: () => setActiveTab('notifications'), badge: unreadCount || null },
  ];

  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const getStatusColor = (status) => {
    const colors = {
      draft: '#6B7280',
      pending: '#F59E0B',
      approved: '#10B981',
      rejected: '#EF4444',
      needs_revision: '#F97316'
    };
    return colors[status] || '#6B7280';
  };

  return (
    <DashboardLayout 
      menuItems={menuItems}
      title={activeTab === 'home' ? `Welcome, Prof. ${userData?.lastName || 'Professor'}!` : undefined}
      subtitle={activeTab === 'home' ? "Manage your workshops and events" : undefined}
    >
      {loading ? (
        <div className="dashboard-loading">
          <div className="loading-spinner"></div>
          <p>Loading...</p>
        </div>
      ) : (
        <>
          {activeTab === 'home' && (
            <div className="student-home">
              <div className="quick-stats">
                <Card className="stat-card stat-events">
                  <div className="stat-icon"><BookIcon /></div>
                  <div className="stat-content">
                    <span className="stat-value">{myWorkshops.length}</span>
                    <span className="stat-label">My Workshops</span>
                  </div>
                </Card>
                <Card className="stat-card stat-registrations">
                  <div className="stat-icon"><TicketIcon /></div>
                  <div className="stat-content">
                    <span className="stat-value">{registrations.length}</span>
                    <span className="stat-label">Registrations</span>
                  </div>
                </Card>
                <Card className="stat-card stat-notifications">
                  <div className="stat-icon"><BellIcon /></div>
                  <div className="stat-content">
                    <span className="stat-value">{unreadCount}</span>
                    <span className="stat-label">Notifications</span>
                  </div>
                </Card>
              </div>

              <section className="dashboard-section">
                <div className="section-header">
                  <h2>My Workshops</h2>
                  <Button variant="primary" size="sm" icon={<PlusIcon />} onClick={() => setShowCreateModal(true)}>
                    Create New
                  </Button>
                </div>
                {myWorkshops.length > 0 ? (
                  <div className="workshops-grid">
                    {myWorkshops.map((workshop, index) => (
                      <Card key={workshop._id} className={`workshop-card stagger-${index + 1}`} hover>
                        <div className="workshop-status" style={{ backgroundColor: getStatusColor(workshop.status) }}>
                          {workshop.status}
                        </div>
                        <h3 className="event-title">{workshop.name}</h3>
                        <p className="event-description">{workshop.description}</p>
                        <div className="event-meta">
                          <span>{formatDate(workshop.startDate)}</span>
                          <span>{workshop.registeredUsers?.length || 0}/{workshop.capacity} enrolled</span>
                        </div>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <Card className="empty-card">
                    <div className="empty-state">
                      <BookIcon />
                      <p>No workshops yet. Create your first one!</p>
                      <Button variant="primary" onClick={() => setShowCreateModal(true)}>
                        Create Workshop
                      </Button>
                    </div>
                  </Card>
                )}
              </section>
            </div>
          )}

          {activeTab === 'my-workshops' && (
            <div className="workshops-page">
              <div className="section-header">
                <h2 className="page-title">My Workshops</h2>
                <Button variant="primary" icon={<PlusIcon />} onClick={() => setShowCreateModal(true)}>
                  Create New
                </Button>
              </div>
              {myWorkshops.length > 0 ? (
                <div className="workshops-grid">
                  {myWorkshops.map((workshop, index) => (
                    <Card key={workshop._id} className={`workshop-card stagger-${(index % 6) + 1}`} hover>
                      <div className="workshop-status" style={{ backgroundColor: getStatusColor(workshop.status) }}>
                        {workshop.status}
                      </div>
                      <h3 className="event-title">{workshop.name}</h3>
                      <p className="event-description">{workshop.description}</p>
                      <div className="workshop-details">
                        <div className="detail-row">
                          <span className="label">Date:</span>
                          <span>{formatDate(workshop.startDate)}</span>
                        </div>
                        <div className="detail-row">
                          <span className="label">Location:</span>
                          <span>{workshop.location}</span>
                        </div>
                        <div className="detail-row">
                          <span className="label">Enrolled:</span>
                          <span>{workshop.registeredUsers?.length || 0}/{workshop.capacity}</span>
                        </div>
                        {workshop.price > 0 && (
                          <div className="detail-row">
                            <span className="label">Price:</span>
                            <span>EGP {workshop.price}</span>
                          </div>
                        )}
                      </div>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="empty-state-large">
                  <BookIcon />
                  <h3>No Workshops Yet</h3>
                  <p>Create your first workshop to get started!</p>
                  <Button variant="primary" onClick={() => setShowCreateModal(true)}>
                    Create Workshop
                  </Button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'events' && (
            <div className="events-page">
              <h2 className="page-title">Browse Events</h2>
              <div className="events-grid large">
                {events.map((event, index) => (
                  <Card key={event._id} className={`event-card stagger-${(index % 6) + 1}`} hover>
                    <h3 className="event-title">{event.name}</h3>
                    <p className="event-description">{event.description}</p>
                    <div className="event-footer">
                      {event.price > 0 && <div className="event-price">EGP {event.price}</div>}
                      <Button variant="primary" size="sm">Register</Button>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'registrations' && (
            <div className="registrations-page">
              <h2 className="page-title">My Registrations</h2>
              {registrations.length > 0 ? (
                <div className="registrations-list full">
                  {registrations.map((reg, index) => (
                    <Card key={reg._id} className={`registration-card stagger-${(index % 6) + 1}`}>
                      <div className="registration-content">
                        <h3>{reg.eventName}</h3>
                        <span className="registration-type">{reg.kind}</span>
                      </div>
                      <div className={`registration-status status-${reg.paymentStatus}`}>
                        {reg.paymentStatus}
                      </div>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="empty-state-large">
                  <TicketIcon />
                  <h3>No Registrations</h3>
                </div>
              )}
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="notifications-page">
              <h2 className="page-title">Notifications</h2>
              {notifications.length > 0 ? (
                <div className="notifications-list">
                  {notifications.map((notif, index) => (
                    <Card key={notif._id} className={`notification-item ${notif.isRead ? '' : 'unread'} stagger-${(index % 6) + 1}`}>
                      <div className="notification-content">
                        <h4>{notif.title}</h4>
                        <p>{notif.message}</p>
                        <span className="notification-time">{formatDate(notif.createdAt)}</span>
                      </div>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="empty-state-large">
                  <BellIcon />
                  <h3>No Notifications</h3>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Create Workshop Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Create New Workshop"
        description="Fill in the details for your workshop"
      >
        <form onSubmit={handleCreateWorkshop} className="create-form">
          <Input
            label="Workshop Name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="Enter workshop name"
            required
          />
          <div className="form-row">
            <Input
              label="Start Date"
              type="datetime-local"
              value={formData.startDate}
              onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
              required
            />
            <Input
              label="End Date"
              type="datetime-local"
              value={formData.endDate}
              onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
              required
            />
          </div>
             <div className="form-group">
               <label className="form-label">Location *</label>
               <select 
                 value={formData.location}
                 onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                 className="form-input"
                 required
               >
                 <option value="">Select Location</option>
                 <option value="GUC Cairo">GUC Cairo</option>
                 <option value="GUC Berlin">GUC Berlin</option>
               </select>
             </div>
          <div className="form-row">
            <Input
              label="Capacity"
              type="number"
              value={formData.capacity}
              onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
              placeholder="Max participants"
              required
            />
            <Input
              label="Price (EGP)"
              type="number"
              value={formData.price}
              onChange={(e) => setFormData({ ...formData, price: e.target.value })}
              placeholder="0 for free"
            />
          </div>
           {/* === ADD THE MISSING FIELDS HERE === */}
          <Input
            label="Registration Deadline"
            type="datetime-local"
            value={formData.registrationDeadline}
            onChange={(e) => setFormData({ ...formData, registrationDeadline: e.target.value })}
            required
          />
            <div className="form-group">
            <label className="form-label">Faculty *</label>
            <select 
              value={formData.faculty}
              onChange={(e) => setFormData({ ...formData, faculty: e.target.value })}
              className="form-input"
              required
            >
              <option value="">Select Faculty</option>
              <option value="Engineering">Engineering</option>
              <option value="Business">Business</option>
              <option value="Arts">Arts</option>
              <option value="Science">Science</option>
              {/* Add other valid faculties */}
            </select>
            </div>


          <Input
            label="Agenda"
            value={formData.agenda}
            onChange={(e) => setFormData({ ...formData, agenda: e.target.value })}
            placeholder="Workshop agenda and topics"
            required
          />

          <div className="form-row">
            <Input
              label="Required Budget (EGP)"
              type="number"
              value={formData.requiredBudget}
              onChange={(e) => setFormData({ ...formData, requiredBudget: e.target.value })}
              placeholder="Budget amount"
              required
            />
             <div className="form-group">
               <label className="form-label">Funding Source *</label>
               <select 
                 value={formData.fundingSource}
                 onChange={(e) => setFormData({ ...formData, fundingSource: e.target.value })}
                 className="form-input"
                 required
               >
                 <option value="">Select Funding Source</option>
             <option value="GUC">GUC</option>
                 <option value="external">External</option>
               </select>
             </div>
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea
              className="form-textarea"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Describe your workshop..."
              rows={4}
              required
            />
          </div>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowCreateModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={creating}>
              Create Workshop
            </Button>
          </Modal.Footer>
        </form>
      </Modal>
    </DashboardLayout>
  );
};

export default ProfessorDashboard;
