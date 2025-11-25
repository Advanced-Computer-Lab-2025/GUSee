import React, { useState, useEffect } from 'react';
import DashboardLayout from '../components/layout/DashboardLayout';
import { Card, Button } from '../components/ui';
import { eventAPI, registrationAPI, notificationAPI } from '../services/api';
import './StudentDashboard.css'; // Reuse student dashboard styles

// Icons as SVG components
const HomeIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <polyline points="9 22 9 12 15 12 15 22" />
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

const GymIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6.5 6.5L17.5 17.5M6.5 17.5L17.5 6.5M2 12h4M18 12h4M12 2v4M12 18v4" />
  </svg>
);

const CourtIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

const WalletIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
    <line x1="1" y1="10" x2="23" y2="10" />
  </svg>
);

const StarIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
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

const VoteIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
    <polyline points="22 4 12 14.01 9 11.01" />
  </svg>
);

const StaffDashboard = () => {
  const [activeTab, setActiveTab] = useState('home');
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [wallet, setWallet] = useState(0);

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
      
      const [bazaarsRes, tripsRes, workshopsRes, gymSessionsRes] = await Promise.all([
        eventAPI.getBazaars().catch(() => ({ bazaars: [] })),
        eventAPI.getTrips().catch(() => ({ trips: [] })),
        eventAPI.getWorkshops().catch(() => ({ workshops: [] })),
        eventAPI.getGymSessions().catch(() => ({ sessions: [] }))
      ]);
      
      const bazaars = bazaarsRes?.bazaars || bazaarsRes || [];
      const trips = tripsRes?.trips || tripsRes || [];
      const workshops = workshopsRes?.workshops || workshopsRes || [];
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

  const menuItems = [
    { id: 'home', label: 'Home', icon: <HomeIcon />, onClick: () => setActiveTab('home') },
    { divider: true, label: 'Events' },
    { id: 'events', label: 'Browse Events', icon: <CalendarIcon />, onClick: () => setActiveTab('events') },
    { id: 'registrations', label: 'My Registrations', icon: <TicketIcon />, onClick: () => setActiveTab('registrations') },
    { divider: true, label: 'Sports' },
    { id: 'gym', label: 'Gym Sessions', icon: <GymIcon />, onClick: () => setActiveTab('gym') },
    { id: 'courts', label: 'Court Booking', icon: <CourtIcon />, onClick: () => setActiveTab('courts') },
    { divider: true, label: 'More' },
    { id: 'wallet', label: 'Wallet', icon: <WalletIcon />, onClick: () => setActiveTab('wallet') },
    { id: 'loyalty', label: 'Loyalty Rewards', icon: <StarIcon />, onClick: () => setActiveTab('loyalty') },
    { id: 'polls', label: 'Vendor Polls', icon: <VoteIcon />, onClick: () => setActiveTab('polls') },
    { id: 'notifications', label: 'Notifications', icon: <BellIcon />, onClick: () => setActiveTab('notifications'), badge: unreadCount || null },
  ];

  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const getEventTypeColor = (type) => {
    const colors = {
      bazaar: '#F59E0B',
      trip: '#10B981',
      workshop: '#3B82F6',
      gym: '#9333EA'
    };
    return colors[type] || '#6B7280';
  };

  return (
    <DashboardLayout 
      menuItems={menuItems}
      title={activeTab === 'home' ? `Welcome, ${userData?.firstName || 'Staff'}!` : undefined}
      subtitle={activeTab === 'home' ? "Your GUC staff portal" : undefined}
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
                  <div className="stat-icon"><CalendarIcon /></div>
                  <div className="stat-content">
                    <span className="stat-value">{events.length}</span>
                    <span className="stat-label">Available Events</span>
                  </div>
                </Card>
                <Card className="stat-card stat-registrations">
                  <div className="stat-icon"><TicketIcon /></div>
                  <div className="stat-content">
                    <span className="stat-value">{registrations.length}</span>
                    <span className="stat-label">My Registrations</span>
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
                  <h2>Upcoming Events</h2>
                  <Button variant="ghost" size="sm" onClick={() => setActiveTab('events')}>
                    View All
                  </Button>
                </div>
                <div className="events-grid">
                  {events.slice(0, 6).map((event, index) => (
                    <Card key={event._id} className={`event-card stagger-${index + 1}`} hover>
                      <div className="event-type-badge" style={{ backgroundColor: getEventTypeColor(event.type) }}>
                        {event.type}
                      </div>
                      <h3 className="event-title">{event.name}</h3>
                      <div className="event-meta">
                        <span className="event-date">
                          <CalendarIcon />
                          {formatDate(event.startDate || event.date)}
                        </span>
                      </div>
                    </Card>
                  ))}
                </div>
              </section>
            </div>
          )}

          {activeTab === 'events' && (
            <div className="events-page">
              <h2 className="page-title">Browse Events</h2>
              <div className="events-grid large">
                {events.map((event, index) => (
                  <Card key={event._id} className={`event-card stagger-${(index % 6) + 1}`} hover>
                    <div className="event-type-badge" style={{ backgroundColor: getEventTypeColor(event.type) }}>
                      {event.type}
                    </div>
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
                  <p>Browse events and register!</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'gym' && (
            <div className="gym-page">
              <h2 className="page-title">Gym Sessions</h2>
              <div className="events-grid">
                {events.filter(e => e.type === 'gym').map((session, index) => (
                  <Card key={session._id} className={`event-card stagger-${(index % 6) + 1}`} hover>
                    <h3 className="event-title">{session.name}</h3>
                    <div className="event-meta">
                      <span>{formatDate(session.date)}</span>
                    </div>
                    <Button variant="primary" size="sm">Book</Button>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {(activeTab === 'courts' || activeTab === 'wallet' || activeTab === 'loyalty' || activeTab === 'polls') && (
            <div className="coming-soon">
              <h3>{activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}</h3>
              <p>Feature coming soon</p>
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
    </DashboardLayout>
  );
};

export default StaffDashboard;
