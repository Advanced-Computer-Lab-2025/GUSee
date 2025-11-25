import React, { useState, useEffect } from 'react';
import DashboardLayout from '../components/layout/DashboardLayout';
import { Card, Button, Modal, Input } from '../components/ui';
import { vendorAPI, boothAPI, eventAPI, vendorApplicationsAPI } from '../services/api';
import './StudentDashboard.css';
import './VendorDashboard.css';

// Icons
const HomeIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <polyline points="9 22 9 12 15 12 15 22" />
  </svg>
);

const StoreIcon = () => (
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

const GridIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="7" height="7" />
    <rect x="14" y="3" width="7" height="7" />
    <rect x="14" y="14" width="7" height="7" />
    <rect x="3" y="14" width="7" height="7" />
  </svg>
);

const FileIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
  </svg>
);

const StarIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
  </svg>
);

const BellIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
  </svg>
);

const VendorDashboard = () => {
  const [activeTab, setActiveTab] = useState('home');
  const [vendorData, setVendorData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [bazaars, setBazaars] = useState([]);
  const [myApplications, setMyApplications] = useState([]);
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [selectedBazaar, setSelectedBazaar] = useState(null);
  const [applying, setApplying] = useState(false);
  const [applicationData, setApplicationData] = useState({
    boothType: 'standard',
    productDescription: ''
  });

  useEffect(() => {
    const stored = localStorage.getItem('userData');
    if (stored) {
      setVendorData(JSON.parse(stored));
    }
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      
      // Get upcoming bazaars using vendor API
      const bazaarsRes = await vendorAPI.getUpcomingBazaars().catch(() => ({ results: [] }));
      const bazaarList = bazaarsRes?.results || [];
      setBazaars(Array.isArray(bazaarList) ? bazaarList : []);

      // Get all applications
      const applicationsRes = await vendorApplicationsAPI.getAllMyApplications().catch(() => ({ bazaarApplications: [], boothApplications: [] }));
      const allApps = [
        ...(applicationsRes?.bazaarApplications || []).map(a => ({ ...a, appType: 'bazaar' })),
        ...(applicationsRes?.boothApplications || []).map(a => ({ ...a, appType: 'booth' }))
      ];
      setMyApplications(allApps);

    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleApply = async (e) => {
    e.preventDefault();
    setApplying(true);
    try {
      await vendorAPI.applyToBazaar(selectedBazaar._id, {
        boothType: applicationData.boothType,
        productDescription: applicationData.productDescription
      });
      setShowApplyModal(false);
      setSelectedBazaar(null);
      setApplicationData({ boothType: 'standard', productDescription: '' });
      loadData();
    } catch (error) {
      console.error('Error applying:', error);
      alert(error.message || 'Failed to apply. Please try again.');
    } finally {
      setApplying(false);
    }
  };

  const openApplyModal = (bazaar) => {
    setSelectedBazaar(bazaar);
    setShowApplyModal(true);
  };

  const menuItems = [
    { id: 'home', label: 'Home', icon: <HomeIcon />, onClick: () => setActiveTab('home') },
    { divider: true, label: 'Bazaars' },
    { id: 'bazaars', label: 'Upcoming Bazaars', icon: <CalendarIcon />, onClick: () => setActiveTab('bazaars') },
    { id: 'applications', label: 'My Applications', icon: <FileIcon />, onClick: () => setActiveTab('applications'), badge: myApplications.length || null },
    { id: 'booths', label: 'My Booths', icon: <GridIcon />, onClick: () => setActiveTab('booths') },
    { divider: true, label: 'More' },
    { id: 'loyalty', label: 'Loyalty Program', icon: <StarIcon />, onClick: () => setActiveTab('loyalty') },
    { id: 'notifications', label: 'Notifications', icon: <BellIcon />, onClick: () => setActiveTab('notifications') },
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
      pending: '#F59E0B',
      approved: '#10B981',
      rejected: '#EF4444',
      accepted: '#10B981'
    };
    return colors[status] || '#6B7280';
  };

  return (
    <DashboardLayout 
      menuItems={menuItems}
      title={activeTab === 'home' ? `Welcome, ${vendorData?.companyName || 'Vendor'}!` : undefined}
      subtitle={activeTab === 'home' ? "Manage your booth applications and sales" : undefined}
    >
      {loading ? (
        <div className="dashboard-loading">
          <div className="loading-spinner"></div>
          <p>Loading...</p>
        </div>
      ) : (
        <>
          {activeTab === 'home' && (
            <div className="vendor-home">
              <div className="quick-stats">
                <Card className="stat-card stat-events">
                  <div className="stat-icon"><CalendarIcon /></div>
                  <div className="stat-content">
                    <span className="stat-value">{bazaars.length}</span>
                    <span className="stat-label">Upcoming Bazaars</span>
                  </div>
                </Card>
                <Card className="stat-card stat-registrations">
                  <div className="stat-icon"><FileIcon /></div>
                  <div className="stat-content">
                    <span className="stat-value">{myApplications.length}</span>
                    <span className="stat-label">Applications</span>
                  </div>
                </Card>
                <Card className="stat-card stat-wallet">
                  <div className="stat-icon"><GridIcon /></div>
                  <div className="stat-content">
                    <span className="stat-value">{myApplications.filter(a => a.status === 'approved').length}</span>
                    <span className="stat-label">Active Booths</span>
                  </div>
                </Card>
              </div>

              <section className="dashboard-section">
                <div className="section-header">
                  <h2>Upcoming Bazaars</h2>
                  <Button variant="ghost" size="sm" onClick={() => setActiveTab('bazaars')}>
                    View All
                  </Button>
                </div>
                <div className="bazaars-grid">
                  {bazaars.slice(0, 4).map((bazaar, index) => (
                    <Card key={bazaar._id} className={`bazaar-card stagger-${index + 1}`} hover>
                      <h3 className="event-title">{bazaar.name}</h3>
                      <p className="event-description">{bazaar.description}</p>
                      <div className="event-meta">
                        <span className="event-date">
                          <CalendarIcon />
                          {formatDate(bazaar.startDate)}
                        </span>
                        <span>📍 {bazaar.location}</span>
                      </div>
                      <div className="event-footer">
                        <span className="deadline">
                          Deadline: {formatDate(bazaar.registrationDeadline)}
                        </span>
                        <Button variant="primary" size="sm" onClick={() => openApplyModal(bazaar)}>
                          Apply
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              </section>

              {myApplications.length > 0 && (
                <section className="dashboard-section">
                  <div className="section-header">
                    <h2>Recent Applications</h2>
                    <Button variant="ghost" size="sm" onClick={() => setActiveTab('applications')}>
                      View All
                    </Button>
                  </div>
                  <div className="applications-list">
                    {myApplications.slice(0, 3).map((app, index) => (
                      <Card key={app._id} className={`application-item stagger-${index + 1}`}>
                        <div className="application-info">
                          <h4>{app.bazaarName || 'Bazaar'}</h4>
                          <span className="application-type">{app.boothType}</span>
                        </div>
                        <div className="application-status" style={{ backgroundColor: getStatusColor(app.status) }}>
                          {app.status}
                        </div>
                      </Card>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {activeTab === 'bazaars' && (
            <div className="bazaars-page">
              <h2 className="page-title">Upcoming Bazaars</h2>
              {bazaars.length > 0 ? (
                <div className="bazaars-grid large">
                  {bazaars.map((bazaar, index) => (
                    <Card key={bazaar._id} className={`bazaar-card stagger-${(index % 6) + 1}`} hover>
                      <h3 className="event-title">{bazaar.name}</h3>
                      <p className="event-description">{bazaar.description}</p>
                      <div className="bazaar-details">
                        <div className="detail-row">
                          <span className="label">Date:</span>
                          <span>{formatDate(bazaar.startDate)} - {formatDate(bazaar.endDate)}</span>
                        </div>
                        <div className="detail-row">
                          <span className="label">Location:</span>
                          <span>{bazaar.location}</span>
                        </div>
                        <div className="detail-row">
                          <span className="label">Deadline:</span>
                          <span>{formatDate(bazaar.registrationDeadline)}</span>
                        </div>
                      </div>
                      <Button variant="primary" fullWidth onClick={() => openApplyModal(bazaar)}>
                        Apply for Booth
                      </Button>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="empty-state-large">
                  <CalendarIcon />
                  <h3>No Upcoming Bazaars</h3>
                  <p>Check back later for new bazaar opportunities!</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'applications' && (
            <div className="applications-page">
              <h2 className="page-title">My Applications</h2>
              {myApplications.length > 0 ? (
                <div className="applications-list full">
                  {myApplications.map((app, index) => (
                    <Card key={app._id} className={`application-card stagger-${(index % 6) + 1}`}>
                      <div className="application-content">
                        <h3>{app.bazaarName || 'Bazaar Application'}</h3>
                        <div className="application-details">
                          <span>Booth Type: {app.boothType}</span>
                          <span>Applied: {formatDate(app.createdAt)}</span>
                        </div>
                      </div>
                      <div className="application-status-badge" style={{ backgroundColor: getStatusColor(app.status) }}>
                        {app.status}
                      </div>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="empty-state-large">
                  <FileIcon />
                  <h3>No Applications Yet</h3>
                  <p>Apply to a bazaar to get started!</p>
                  <Button variant="primary" onClick={() => setActiveTab('bazaars')}>
                    Browse Bazaars
                  </Button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'booths' && (
            <div className="booths-page">
              <h2 className="page-title">My Booths</h2>
              {myApplications.filter(a => a.status === 'approved').length > 0 ? (
                <div className="booths-grid">
                  {myApplications.filter(a => a.status === 'approved').map((booth, index) => (
                    <Card key={booth._id} className={`booth-card stagger-${(index % 6) + 1}`} hover>
                      <h3 className="event-title">{booth.bazaarName}</h3>
                      <div className="booth-info">
                        <span>Type: {booth.boothType}</span>
                        <span>Location: {booth.boothLocation || 'TBD'}</span>
                      </div>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="empty-state-large">
                  <GridIcon />
                  <h3>No Active Booths</h3>
                  <p>Your approved applications will appear here</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'loyalty' && (
            <div className="loyalty-page">
              <h2 className="page-title">Loyalty Program</h2>
              <Card className="loyalty-info-card" padding="lg">
                <div className="loyalty-header">
                  <StarIcon />
                  <h3>Join Our Loyalty Program</h3>
                </div>
                <p>Partner with GUC to offer exclusive discounts to students and staff!</p>
                <ul className="loyalty-benefits">
                  <li>✓ Increased visibility at campus events</li>
                  <li>✓ Featured in student newsletters</li>
                  <li>✓ Priority booth placement</li>
                  <li>✓ Direct marketing to 10,000+ students</li>
                </ul>
                <Button variant="primary">Apply to Loyalty Program</Button>
              </Card>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="notifications-page">
              <h2 className="page-title">Notifications</h2>
              <div className="empty-state-large">
                <BellIcon />
                <h3>No Notifications</h3>
                <p>You're all caught up!</p>
              </div>
            </div>
          )}
        </>
      )}

      {/* Apply Modal */}
      <Modal
        isOpen={showApplyModal}
        onClose={() => setShowApplyModal(false)}
        title={`Apply to ${selectedBazaar?.name}`}
        description="Submit your booth application"
      >
        <form onSubmit={handleApply} className="apply-form">
          <div className="form-group">
            <label className="form-label">Booth Type</label>
            <select
              className="form-select"
              value={applicationData.boothType}
              onChange={(e) => setApplicationData({ ...applicationData, boothType: e.target.value })}
            >
              <option value="standard">Standard Booth</option>
              <option value="premium">Premium Booth</option>
              <option value="corner">Corner Booth</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Product Description</label>
            <textarea
              className="form-textarea"
              value={applicationData.productDescription}
              onChange={(e) => setApplicationData({ ...applicationData, productDescription: e.target.value })}
              placeholder="Describe what you'll be selling..."
              rows={4}
              required
            />
          </div>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowApplyModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={applying}>
              Submit Application
            </Button>
          </Modal.Footer>
        </form>
      </Modal>
    </DashboardLayout>
  );
};

export default VendorDashboard;
