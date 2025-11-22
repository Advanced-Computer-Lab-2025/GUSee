import React, { useState, useEffect } from 'react';
import { eventAPI } from '../services/api';
import RatingsCommentsModal from './RatingsCommentsModal';

const TripManagement = ({ refreshTrigger, onRefresh, onViewRatings }) => {
  const [trips, setTrips] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [sortOrder, setSortOrder] = React.useState('asc');
  const [showCreateForm, setShowCreateForm] = React.useState(false);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [selectedEventId, setSelectedEventId] = React.useState(null);

  const loadTrips = async () => {
    try {
      setLoading(true);
      const response = await eventAPI.filterEvents({
        type: 'trip',
        sortBy: 'startDate',
        sortOrder
      });
      setTrips(response.events || []);
    } catch (error) {
      console.error('Error loading trips:', error);
      setTrips([]);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    loadTrips();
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
      <div>Create Trip Form Placeholder (to be implemented)</div>
    );
  }

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString();
  };

  return (
    <div className="management-section">
      <div className="section-header">
        <h2>✈️ Trip Management</h2>
        <button
          onClick={() => setShowCreateForm(true)}
          className="btn-primary"
        >
          ➕ Create New Trip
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
        <p>📊 Total Trips: <strong>{trips.length}</strong></p>
        <button onClick={loadTrips} className="btn-secondary">
          🔄 Refresh Data
        </button>
      </div>

      {loading ? (
        <div className="loading">Loading trips...</div>
      ) : trips.length === 0 ? (
        <div className="empty-state">
          <p>No trips created yet.</p>
          <button
            onClick={() => setShowCreateForm(true)}
            className="btn-primary"
          >
            Create Your First Trip
          </button>
        </div>
      ) : (
        <div className="events-grid">
          {trips.map((trip) => (
            <div key={trip.id} className="event-card">
              <h3>{trip.name}</h3>
              <div className="event-details">
                <p><strong>📍 Location:</strong> {trip.location}</p>
                <p><strong>💰 Price:</strong> ${trip.price}</p>
                <p><strong>👥 Capacity:</strong> {trip.capacity} people</p>
                <p><strong>📅 Starts:</strong> {formatDate(trip.startDate)}</p>
                <p><strong>⏰ Ends:</strong> {formatDate(trip.endDate)}</p>
                <p><strong>📝 Description:</strong> {trip.description}</p>
                <p><strong>⏳ Reg Deadline:</strong> {formatDate(trip.registrationDeadline)}</p>
                {trip.allowedRoles && trip.allowedRoles.length > 0 && (
                  <p><strong>👥 Allowed Roles:</strong> {trip.allowedRoles.map(role => role.charAt(0).toUpperCase() + role.slice(1)).join(', ')}</p>
                )}
                <p><strong>Status:</strong> <span className="status-badge">{trip.status || 'active'}</span></p>
                <button 
                  className="btn-secondary" 
                  onClick={() => {
                    if (onViewRatings) {
                      onViewRatings("trip", trip.id);
                    } else {
                      openRatingsCommentsModal(trip.id);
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
          eventType="trip"
          eventId={selectedEventId}
          isOpen={modalOpen}
          onClose={closeRatingsCommentsModal}
        />
      )}
    </div>
  );
};

