import React, { useState } from 'react';
import WorkshopApprovalDashboard from './WorkshopApprovalDashboard';
import ConferenceManagement from './ConferenceManagement';
import GymSessionManagement from './GymSessionManagement';
import VendorApplicationsList from './VendorApplicationsList';
import RoleSelectionModal from './RoleSelectionModal';
import VendorPollsPage from './VendorPollsPage';
import LoyaltyPartnersPage from './LoyaltyPartnersPage';
import NotificationBell from './NotificationBell';
import RatingsCommentsModal from './RatingsCommentsModal';
import BazaarManagement from './BazaarManagement';
import TripManagement from './TripManagement';

const EventsOfficeDashboard = () => {
  const [activeTab, setActiveTab] = useState('bazaars');
  const [refreshKey, setRefreshKey] = useState(0);
  const [ratingsModalOpen, setRatingsModalOpen] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState(null);
  const [selectedEventType, setSelectedEventType] = useState('');

  const tabs = [
    {
      id: 'bazaars',
      name: '🛍️ Bazaar Management',
      component: <BazaarManagement refreshTrigger={refreshKey} onRefresh={handleRefresh} onViewRatings={openRatingsCommentsModal} />
    },
    {
      id: 'trips',
      name: '✈️ Trip Management',
      component: <TripManagement refreshTrigger={refreshKey} onRefresh={handleRefresh} onViewRatings={openRatingsCommentsModal} />
    },
    { id: 'workshops', name: '📋 Workshop Approval', component: <WorkshopApprovalDashboard /> },
    { id: 'conferences', name: '🎪 Conference Management', component: <ConferenceManagement /> },
    { id: 'vendor-applications', name: '🏢 Vendor Applications', component: <VendorApplicationsList /> },
    { id: 'gym-sessions', name: '🏋️ Gym Sessions', component: <GymSessionManagement refreshTrigger={refreshKey} onRefresh={handleRefresh} /> },
  ];

  function handleRefresh() {
    setRefreshKey(prev => prev + 1);
  }

  const openRatingsCommentsModal = (eventType, eventId) => {
    setSelectedEventType(eventType);
    setSelectedEventId(eventId);
    setRatingsModalOpen(true);
  };

  const closeRatingsCommentsModal = () => {
    setRatingsModalOpen(false);
    setSelectedEventId(null);
    setSelectedEventType('');
  };

  return (
    <div className="events-office-dashboard">
      <header className="dashboard-header">
        <h1>🎯 Events Office Dashboard</h1>
        <p>Manage all university events and approvals</p>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <NotificationBell />
          <button onClick={handleRefresh} className="refresh-btn">
            🔄 Refresh All Data
          </button>
        </div>
      </header>

      <nav className="dashboard-tabs">
        {tabs.map(tab => (
          <button
            key={tab.id}
            className={`tab-button ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.name}
          </button>
        ))}
      </nav>

      <main className="dashboard-content">
        {tabs.find(tab => tab.id === activeTab)?.component}
      </main>

      {ratingsModalOpen && selectedEventId && selectedEventType && (
        <RatingsCommentsModal
          eventType={selectedEventType}
          eventId={selectedEventId}
          isOpen={ratingsModalOpen}
          onClose={closeRatingsCommentsModal}
        />
      )}

      <section className="requirements-status">
        <h3>✅ Implemented Requirements</h3>
        <div className="requirements-grid">
          <div className="requirement-item"><strong>Req 31-34:</strong> Bazaar & Trip Management (Create/Edit/View)</div>
          <div className="requirement-item"><strong>Req 40:</strong> Events Office can accept and publish workshops</div>
          <div className="requirement-item"><strong>Req 41:</strong> Events Office can reject workshops</div>
          <div className="requirement-item"><strong>Req 42:</strong> Events Office can request workshop edits</div>
          <div className="requirement-item"><strong>Req 45:</strong> Events Office can create conferences</div>
          <div className="requirement-item"><strong>Req 46:</strong> Events Office can edit conference details</div>
          <div className="requirement-item"><strong>Req 75:</strong> View vendor participation requests in bazaars and booths</div>
          <div className="requirement-item"><strong>Req 84:</strong> Events Office can create gym sessions</div>
        </div>
      </section>
    </div>
  );
};

export default EventsOfficeDashboard;
