import React, { useState, useEffect } from 'react';
import { eventAPI } from '../services/api';
import RatingsCommentsModal from './RatingsCommentsModal';
import BazaarVendorList from './BazaarVendorList';

const BazaarManagement = ({ refreshTrigger, onRefresh, onViewRatings }) => {
  const [bazaars, setBazaars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sortOrder, setSortOrder] = useState('asc'); // 'asc' or 'desc'
  const [showCreateForm, setShowCreateForm] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState(null);

  const loadBazaars = async () => {
    try {
      setLoading(true);
      const response = await eventAPI.filterEvents({
        type: 'bazaar',
        sortBy: 'startDate',
        sortOrder
      });
      setBazaars(response.events || []);
    } catch (error) {
      console.error('Error loading bazaars:', error);
      setBazaars([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBazaars();
  }, [refreshTrigger, sortOrder]);

  const handleSortChange = (e) => {
    setSortOrder(e.target.value);
  };

  const openRatingsCommentsModal = (eventId) => {
    setSelectedEventId(eventId);
    setModalOpen(true);
  };

  const closeRatingsCommentsModal = () => {
    setModalOpen(false);
    setSelectedEventId(null);
  };

  if (showCreateForm) {
    return (
      <div>Create Bazaar Form Placeholder (to be implemented)</div>
    );
  }

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString();
  };

  return (
    <div className="management-section">
      <div className="section-header">
        <h2>🛍️ Bazaar Management</h2>
        <button
          onClick={() => setShowCreateForm(true)}
          className="btn-primary"
        >
          ➕ Create New Bazaar
        </button>
      </div>

      <div className="sort-controls" style={{ marginBottom: '10px' }}>
        <label htmlFor="sortOrder" style={{ marginRight: '8px' }}>
          Sort by Start Date:
        </label>
        <select id="sortOrder" value={sortOrder} onChange={handleSortChange}>
          <option value="asc">Ascending</option>
          <option value="desc">Descending</option>
        </select>
      </div>

      <div className="debug-info">
        <p>📊 Total Bazaars: <strong>{bazaars.length}</strong></p>
        <button onClick={loadBazaars} className="btn-secondary">
          🔄 Refresh Data
        </button>
      </div>

      {loading ? (
        <div className="loading">Loading bazaars...</div>
      ) : bazaars.length === 0 ? (
        <div className="empty-state">
          <p>No bazaars created yet.</p>
          <button
            onClick={() => setShowCreateForm(true)}
            className="btn-primary"
          >
            Create Your First Bazaar
          </button>
        </div>
      ) : (
        <div className="events-grid">
          {bazaars.map((bazaar) => (
            <div key={bazaar.id} className="event-card">
              <h3>{bazaar.name}</h3>
              <div className="event-details">
                <p><strong>📍 Location:</strong> {bazaar.location}</p>
                <p><strong>📅 Starts:</strong> {formatDate(bazaar.startDate)}</p>
                <p><strong>⏰ Ends:</strong> {formatDate(bazaar.endDate)}</p>
                <p><strong>📝 Description:</strong> {bazaar.description}</p>
                <p><strong>⏳ Reg Deadline:</strong> {formatDate(bazaar.registrationDeadline)}</p>
                {bazaar.allowedRoles && bazaar.allowedRoles.length > 0 && (
                  <p><strong>👥 Allowed Roles:</strong> {bazaar.allowedRoles.map(role => role.charAt(0).toUpperCase() + role.slice(1)).join(', ')}</p>
                )}
                <p><strong>Status:</strong> <span className="status-badge">{bazaar.status || 'active'}</span></p>
                
                {/* Vendor List */}
                {bazaar.vendors && (
                  <div style={{ marginTop: 12 }}>
                    <BazaarVendorList 
                      vendors={bazaar.vendors} 
                      vendorCount={bazaar.vendorCount || bazaar.vendors.length}
                    />
                  </div>
                )}
                
                <button 
                  className="btn-secondary" 
                  onClick={() => {
                    if (onViewRatings) {
                      onViewRatings("bazaar", bazaar.id);
                    } else {
                      openRatingsCommentsModal(bazaar.id);
                    }
                  }}
                >
                  ⭐ View Ratings & Comments
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {!onViewRatings && modalOpen && selectedEventId && (
        <RatingsCommentsModal
          eventType="bazaar"
          eventId={selectedEventId}
          isOpen={modalOpen}
          onClose={closeRatingsCommentsModal}
        />
      )}
    </div>
  );
};

export default BazaarManagement;
