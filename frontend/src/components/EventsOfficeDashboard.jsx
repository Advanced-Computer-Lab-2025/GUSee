import React, { useState, useEffect } from 'react';
import WorkshopApprovalDashboard from './WorkshopApprovalDashboard';
import ConferenceManagement from './ConferenceManagement';
import { eventAPI } from '../services/api';
import GymSessionManagement from './GymSessionManagement';
import '../styles/EventOffice.css';
import VendorApplicationsList from './VendorApplicationsList';
import RoleSelectionModal from './RoleSelectionModal';
import VendorPollsPage from './VendorPollsPage';
import LoyaltyPartnersPage from './LoyaltyPartnersPage';

// Create Bazaar Form Component
const CreateBazaarForm = ({ onSuccess, onCancel }) => {
  const [formData, setFormData] = useState({
    name: '',
    startDate: '',
    endDate: '',
    location: '',
    description: '',
    registrationDeadline: '',
    allowedRoles: []
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [showRoleModal, setShowRoleModal] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleRolesSave = (selectedRoles) => {
    setFormData({
      ...formData,
      allowedRoles: selectedRoles
    });
    setShowRoleModal(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      console.log('📤 Creating bazaar:', formData);
      const result = await eventAPI.createBazaar(formData);
      console.log('✅ Bazaar created:', result);
      setMessage('Bazaar created successfully!');

      // Reset form
      setFormData({
        name: '',
        startDate: '',
        endDate: '',
        location: '',
        description: '',
        registrationDeadline: '',
        allowedRoles: []
      });

      // Call success callback to reload data
      setTimeout(() => {
        if (onSuccess) {
          onSuccess();
        }
      }, 1000);

    } catch (error) {
      console.error('❌ Bazaar creation failed:', error);
      setMessage(`Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="form-container">
        <h3>Create New Bazaar</h3>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <input
              type="text"
              name="name"
              placeholder="Bazaar Name"
              value={formData.name}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label>Start Date & Time</label>
            <input
              type="datetime-local"
              name="startDate"
              value={formData.startDate}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label>End Date & Time</label>
            <input
              type="datetime-local"
              name="endDate"
              value={formData.endDate}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <input
              type="text"
              name="location"
              placeholder="Location"
              value={formData.location}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <textarea
              name="description"
              placeholder="Description"
              value={formData.description}
              onChange={handleChange}
              required
              rows="3"
            />
          </div>

          <div className="form-group">
            <label>Registration Deadline</label>
            <input
              type="datetime-local"
              name="registrationDeadline"
              value={formData.registrationDeadline}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label>Allowed Roles</label>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <span style={{ color: '#666' }}>
                {formData.allowedRoles.length > 0
                  ? formData.allowedRoles.map(role => role.charAt(0).toUpperCase() + role.slice(1)).join(', ')
                  : 'No roles selected'
                }
              </span>
              <button
                type="button"
                onClick={() => setShowRoleModal(true)}
                style={{
                  padding: '6px 12px',
                  borderRadius: '4px',
                  border: '1px solid #ddd',
                  background: '#f8f9fa',
                  cursor: 'pointer'
                }}
              >
                Select Roles
              </button>
            </div>
          </div>

          <div className="form-actions">
            <button type="submit" disabled={loading}>
              {loading ? 'Creating...' : 'Create Bazaar'}
            </button>
            <button type="button" onClick={onCancel} className="cancel-btn">
              Cancel
            </button>
          </div>

          {message && (
            <div className={`message ${message.includes('successfully') ? 'success' : 'error'}`}>
              {message}
            </div>
          )}
        </form>
      </div>

      {showRoleModal && (
        <RoleSelectionModal
          selectedRoles={formData.allowedRoles}
          onSave={handleRolesSave}
          onCancel={() => setShowRoleModal(false)}
        />
      )}
    </>
  );
};

// Create Trip Form Component
const CreateTripForm = ({ onSuccess, onCancel }) => {
  const [formData, setFormData] = useState({
    name: '',
    location: '',
    price: '',
    startDate: '',
    endDate: '',
    description: '',
    capacity: '',
    registrationDeadline: '',
    allowedRoles: []
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [showRoleModal, setShowRoleModal] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleRolesSave = (selectedRoles) => {
    setFormData({
      ...formData,
      allowedRoles: selectedRoles
    });
    setShowRoleModal(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      console.log('📤 Creating trip:', formData);
      const result = await eventAPI.createTrip({
        ...formData,
        price: parseFloat(formData.price),
        capacity: parseInt(formData.capacity)
      });
      console.log('✅ Trip created:', result);
      setMessage('Trip created successfully!');

      // Reset form
      setFormData({
        name: '',
        location: '',
        price: '',
        startDate: '',
        endDate: '',
        description: '',
        capacity: '',
        registrationDeadline: '',
        allowedRoles: []
      });

      // Call success callback to reload data
      setTimeout(() => {
        if (onSuccess) {
          onSuccess();
        }
      }, 1000);

    } catch (error) {
      console.error('❌ Trip creation failed:', error);
      setMessage(`Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="form-container">
        <h3>Create New Trip</h3>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <input
              type="text"
              name="name"
              placeholder="Trip Name"
              value={formData.name}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <input
              type="text"
              name="location"
              placeholder="Location"
              value={formData.location}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <input
              type="number"
              name="price"
              placeholder="Price"
              value={formData.price}
              onChange={handleChange}
              min="0"
              step="0.01"
              required
            />
          </div>

          <div className="form-group">
            <label>Start Date & Time</label>
            <input
              type="datetime-local"
              name="startDate"
              value={formData.startDate}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label>End Date & Time</label>
            <input
              type="datetime-local"
              name="endDate"
              value={formData.endDate}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <textarea
              name="description"
              placeholder="Description"
              value={formData.description}
              onChange={handleChange}
              required
              rows="3"
            />
          </div>

          <div className="form-group">
            <input
              type="number"
              name="capacity"
              placeholder="Capacity"
              value={formData.capacity}
              onChange={handleChange}
              min="1"
              required
            />
          </div>

          <div className="form-group">
            <label>Registration Deadline</label>
            <input
              type="datetime-local"
              name="registrationDeadline"
              value={formData.registrationDeadline}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label>Allowed Roles</label>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <span style={{ color: '#666' }}>
                {formData.allowedRoles.length > 0
                  ? formData.allowedRoles.map(role => role.charAt(0).toUpperCase() + role.slice(1)).join(', ')
                  : 'No roles selected'
                }
              </span>
              <button
                type="button"
                onClick={() => setShowRoleModal(true)}
                style={{
                  padding: '6px 12px',
                  borderRadius: '4px',
                  border: '1px solid #ddd',
                  background: '#f8f9fa',
                  cursor: 'pointer'
                }}
              >
                Select Roles
              </button>
            </div>
          </div>

          <div className="form-actions">
            <button type="submit" disabled={loading}>
              {loading ? 'Creating...' : 'Create Trip'}
            </button>
            <button type="button" onClick={onCancel} className="cancel-btn">
              Cancel
            </button>
          </div>

          {message && (
            <div className={`message ${message.includes('successfully') ? 'success' : 'error'}`}>
              {message}
            </div>
          )}
        </form>
      </div>

      {showRoleModal && (
        <RoleSelectionModal
          selectedRoles={formData.allowedRoles}
          onSave={handleRolesSave}
          onCancel={() => setShowRoleModal(false)}
        />
      )}
    </>
  );
};

// Bazaar Management Component
const BazaarManagement = ({ refreshTrigger, onRefresh }) => {
  const [bazaars, setBazaars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);

  const loadBazaars = async () => {
    try {
      setLoading(true);
      console.log('🔄 Loading bazaars...');
      const response = await eventAPI.getBazaars();
      console.log('✅ Bazaars loaded:', response.bazaars);
      setBazaars(response.bazaars || []);
    } catch (error) {
      console.error('❌ Error loading bazaars:', error);
      setBazaars([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBazaars();
  }, [refreshTrigger]);

  const handleCreateSuccess = () => {
    console.log('✅ Bazaar created, reloading data...');
    setShowCreateForm(false);
    loadBazaars();
    if (onRefresh) onRefresh();
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString();
  };

  if (showCreateForm) {
    return (
      <CreateBazaarForm 
        onSuccess={handleCreateSuccess}
        onCancel={() => setShowCreateForm(false)}
      />
    );
  }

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
          {bazaars.map(bazaar => (
            <div key={bazaar._id} className="event-card">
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
                <p><strong>Status:</strong> <span className="status-badge">{(bazaar.status || 'active')}</span></p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// Trip Management Component
const TripManagement = ({ refreshTrigger, onRefresh }) => {
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);

  const loadTrips = async () => {
    try {
      setLoading(true);
      console.log('🔄 Loading trips...');
      const response = await eventAPI.getTrips();
      console.log('✅ Trips loaded:', response.trips);
      setTrips(response.trips || []);
    } catch (error) {
      console.error('❌ Error loading trips:', error);
      setTrips([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTrips();
  }, [refreshTrigger]);

  const handleCreateSuccess = () => {
    console.log('✅ Trip created, reloading data...');
    setShowCreateForm(false);
    loadTrips();
    if (onRefresh) onRefresh();
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString();
  };

  if (showCreateForm) {
    return (
      <CreateTripForm 
        onSuccess={handleCreateSuccess}
        onCancel={() => setShowCreateForm(false)}
      />
    );
  }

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
          {trips.map(trip => (
            <div key={trip._id} className="event-card">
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
                <p><strong>Status:</strong> <span className="status-badge">{(trip.status || 'active')}</span></p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// Main Dashboard Component
const EventsOfficeDashboard = () => {
  const [activeTab, setActiveTab] = useState('bazaars');
  const [refreshKey, setRefreshKey] = useState(0);

  const tabs = [
    { id: 'bazaars', name: '🛍️ Bazaar Management', component: <BazaarManagement refreshTrigger={refreshKey} onRefresh={handleRefresh} /> },
    { id: 'trips', name: '✈️ Trip Management', component: <TripManagement refreshTrigger={refreshKey} onRefresh={handleRefresh} /> },
    { id: 'workshops', name: '📋 Workshop Approval', component: <WorkshopApprovalDashboard /> },
    { id: 'conferences', name: '🎪 Conference Management', component: <ConferenceManagement /> },
    { id: 'vendor-applications', name: '🏢 Vendor Applications', component: <VendorApplicationsList /> },
      { id: 'gym-sessions', name: '🏋️ Gym Sessions', component: <GymSessionManagement refreshTrigger={refreshKey} onRefresh={handleRefresh} /> },
  ];

  const handleRefresh = () => {
    console.log('🔄 Refreshing all data...');
    setRefreshKey(prev => prev + 1);
  };

  return (
    <div className="events-office-dashboard">
      <header className="dashboard-header">
        <h1>🎯 Events Office Dashboard</h1>
        <p>Manage all university events and approvals</p>
        <button onClick={handleRefresh} className="refresh-btn">
          🔄 Refresh All Data
        </button>
      </header>

      <nav className="dashboard-tabs">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            className={`tab-button ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.name}
          </button>
        ))}
      </nav>

      <div className="dashboard-content">
        {tabs.find(tab => tab.id === activeTab)?.component}
      </div>

      {/* Requirements Status Display */}
      <div className="requirements-status">
        <h3>✅ Implemented Requirements</h3>
        <div className="requirements-grid">
          <div className="requirement-item">
            <strong>Req 31-34:</strong> Bazaar & Trip Management (Create/Edit/View)
          </div>
          <div className="requirement-item">
            <strong>Req 40:</strong> Events Office can accept and publish workshops
          </div>
          <div className="requirement-item">
            <strong>Req 41:</strong> Events Office can reject workshops
          </div>
          <div className="requirement-item">
            <strong>Req 42:</strong> Events Office can request workshop edits
          </div>
          <div className="requirement-item">
            <strong>Req 45:</strong> Events Office can create conferences
          </div>
          <div className="requirement-item">
            <strong>Req 46:</strong> Events Office can edit conference details
          </div>
           <div className="requirement-item">
            <strong>Req 75:</strong> View vendor participation requests in bazaars and booths
          </div>
          <div className="requirement-item">
           <strong>Req 84:</strong> Events Office can create gym sessions
          </div>
        </div>
      </div>
    </div>
  );
};

export default EventsOfficeDashboard;