import React, { useState, useEffect } from 'react';
import LogoutButton from '../components/LogoutButton';
import NotificationBell from '../components/NotificationBell';
import { eventAPI } from '../services/api';
import WorkshopApprovalDashboard from '../components/WorkshopApprovalDashboard';
import WorkshopManagement from '../components/WorkshopManagement';
import ConferenceManagement from '../components/ConferenceManagement';
import '../styles/EventsOffice.css';
import VendorApplicationsList from '../components/VendorApplicationsList';
import CreateGymSession from '../components/CreateGymSession';
import GymSessionManagement from '../components/GymSessionManagement';
import EventSearch from '../components/EventSearch';
import AllEventsView from '../components/AllEventsView';
import RoleSelectionModal from '../components/RoleSelectionModal';
import SalesReport from '../components/SalesReport';
import AttendanceReport from '../components/AttendanceReport';
import VendorPollsPage from './VendorPollsPage';
import VendorPollsAdminPanel from '../components/VendorPollsAdminPanel';
import LoyaltyPartnersPage from './LoyaltyPartnersPage';

// Enhanced Ratings Modal for Events Office (Same as Admin's)
const EnhancedRatingsModal = ({ eventType, eventId, isOpen, onClose }) => {
  const [reviews, setReviews] = useState({ ratings: [], comments: [], event: null });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      fetchReviews();
    }
  }, [isOpen]);

  const fetchReviews = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await eventAPI.getEventReviews(eventType, eventId);
      if (response.success) {
        setReviews({
          ratings: response.ratings || [],
          comments: response.comments || [],
          event: response.event || null
        });
      } else {
        setError(response.message || 'Failed to load reviews');
      }
    } catch (error) {
      console.error('Error fetching reviews:', error);
      setError(error.message || 'Failed to load reviews');
    } finally {
      setLoading(false);
    }
  };

  const RatingStars = ({ rating, size = 20 }) => {
    return (
      <div style={{ display: 'flex', gap: 2 }}>
        {[1, 2, 3, 4, 5].map((star) => (
          <span
            key={star}
            style={{
              fontSize: `${size}px`,
              color: star <= rating ? '#FFD700' : '#E5E7EB',
            }}
          >
            ★
          </span>
        ))}
      </div>
    );
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" style={{
      position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: "rgba(0,0,0,0.5)",
      display: "flex", justifyContent: "center", alignItems: "center",
      zIndex: 1000,
      overflowY: "auto",
      padding: "20px"
    }}>
      <div className="modal-content" style={{
        backgroundColor: "white",
        maxWidth: "800px",
        width: "100%",
        borderRadius: "12px",
        padding: "24px",
        maxHeight: "90vh",
        overflowY: "auto",
        boxShadow: "0 20px 60px rgba(0,0,0,0.2)"
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
          <h2 style={{ margin: 0, fontSize: '24px', fontWeight: '700' }}>
            {reviews.event ? `${reviews.event.name} - Ratings & Comments` : "Event Ratings & Comments"}
          </h2>
          <button 
            onClick={onClose}
            style={{ 
              background: 'none', 
              border: 'none', 
              fontSize: '24px', 
              cursor: 'pointer',
              padding: '4px',
              borderRadius: '4px'
            }}
          >
            ×
          </button>
        </div>

        {error && (
          <div style={{
            color: '#b00020',
            padding: '12px',
            borderRadius: '8px',
            background: '#fff0f0',
            border: '1px solid #b00020',
            marginBottom: '16px'
          }}>
            {error}
          </div>
        )}

        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px' }}>
            <div style={{ 
              width: '32px', 
              height: '32px', 
              border: '3px solid #f3f4f6', 
              borderTop: '3px solid #3b82f6', 
              borderRadius: '50%', 
              animation: 'spin 1s linear infinite',
              margin: '0 auto 16px auto'
            }}></div>
            <p>Loading reviews...</p>
          </div>
        ) : (
          <>
            {/* Overall Rating Summary */}
            {reviews.event?.averageRating > 0 && (
              <div style={{
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                padding: '24px',
                borderRadius: '12px',
                marginBottom: '24px',
                textAlign: 'center',
                color: 'white'
              }}>
                <div style={{ fontSize: '48px', fontWeight: '800', marginBottom: '8px' }}>
                  {reviews.event.averageRating.toFixed(1)}
                </div>
                <div style={{ marginBottom: '8px' }}>
                  <RatingStars rating={reviews.event.averageRating} size={24} />
                </div>
                <div style={{ fontSize: '14px', opacity: 0.9 }}>
                  Based on {reviews.event.totalRatings} {reviews.event.totalRatings === 1 ? 'rating' : 'ratings'}
                </div>
              </div>
            )}

            <div style={{ display: 'grid', gap: '24px' }}>
              {/* Ratings Section */}
              <section>
                <h3 style={{ 
                  margin: '0 0 16px 0', 
                  fontSize: '18px', 
                  fontWeight: '600',
                  color: '#374151'
                }}>
                  Ratings ({reviews.ratings.length})
                </h3>
                {reviews.ratings.length === 0 ? (
                  <div style={{ 
                    textAlign: 'center', 
                    padding: '40px', 
                    color: '#9ca3af',
                    background: '#f9fafb',
                    borderRadius: '8px'
                  }}>
                    <div style={{ fontSize: '40px', marginBottom: '12px' }}>⭐</div>
                    <p>No ratings yet.</p>
                  </div>
                ) : (
                  <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                    {reviews.ratings.map(rating => (
                      <div key={rating._id} style={{ 
                        padding: '16px', 
                        border: '1px solid #e5e7eb', 
                        borderRadius: '8px',
                        marginBottom: '12px',
                        background: '#f9fafb'
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                          <div>
                            <strong style={{ display: 'block', marginBottom: '4px' }}>{rating.userName}</strong>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <RatingStars rating={rating.rating} size={16} />
                              <span style={{ fontSize: '14px', color: '#6b7280' }}>
                                {rating.rating}/5
                              </span>
                            </div>
                          </div>
                          <small style={{ color: '#9ca3af' }}>
                            {new Date(rating.createdAt).toLocaleString()}
                          </small>
                        </div>
                        {rating.comment && (
                          <div style={{ 
                            marginTop: '8px', 
                            padding: '12px',
                            background: 'white',
                            borderRadius: '6px',
                            border: '1px solid #e5e7eb'
                          }}>
                            <em>"{rating.comment}"</em>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Comments Section */}
              <section>
                <h3 style={{ 
                  margin: '0 0 16px 0', 
                  fontSize: '18px', 
                  fontWeight: '600',
                  color: '#374151'
                }}>
                  Comments ({reviews.comments.length})
                </h3>
                {reviews.comments.length === 0 ? (
                  <div style={{ 
                    textAlign: 'center', 
                    padding: '40px', 
                    color: '#9ca3af',
                    background: '#f9fafb',
                    borderRadius: '8px'
                  }}>
                    <div style={{ fontSize: '40px', marginBottom: '12px' }}>💬</div>
                    <p>No comments yet.</p>
                  </div>
                ) : (
                  <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                    {reviews.comments.map(comment => (
                      <div key={comment._id} style={{ 
                        padding: '16px', 
                        border: '1px solid #dbeafe', 
                        borderRadius: '8px',
                        marginBottom: '12px',
                        background: '#eff6ff'
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                          <strong style={{ color: '#1e40af' }}>{comment.userName}</strong>
                          <small style={{ color: '#60a5fa' }}>
                            {new Date(comment.createdAt).toLocaleString()}
                          </small>
                        </div>
                        <div style={{ 
                          padding: '12px',
                          background: 'white',
                          borderRadius: '6px',
                          border: '1px solid #dbeafe',
                          color: '#1e3a8a'
                        }}>
                          "{comment.comment}"
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

// Simple Create Bazaar Form Component
const CreateBazaarForm = ({ onSuccess, onCancel }) => {
  const [formData, setFormData] = useState({
    name: '',
    startDate: '',
    endDate: '',
    location: '',
    description: '',
    registrationDeadline: ''
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      await eventAPI.createBazaar(formData);
      setMessage('Bazaar created successfully!');
      if (onSuccess) {
        setTimeout(() => onSuccess(), 1000);
      }
    } catch (error) {
      setMessage(`Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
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
  );
};

// Simple Create Trip Form Component
const CreateTripForm = ({ onSuccess, onCancel }) => {
  const [formData, setFormData] = useState({
    name: '',
    location: '',
    price: '',
    startDate: '',
    endDate: '',
    description: '',
    capacity: '',
    registrationDeadline: ''
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      await eventAPI.createTrip({
        ...formData,
        price: parseFloat(formData.price),
        capacity: parseInt(formData.capacity)
      });
      setMessage('Trip created successfully!');
      if (onSuccess) {
        setTimeout(() => onSuccess(), 1000);
      }
    } catch (error) {
      setMessage(`Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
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
  );
};

// Simple Edit Bazaar Form Component
const EditBazaarForm = ({ bazaar, onSuccess, onCancel }) => {
  const [formData, setFormData] = useState({
    name: '',
    startDate: '',
    endDate: '',
    location: '',
    description: '',
    registrationDeadline: ''
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (bazaar) {
      const formatDateForInput = (dateString) => {
        const date = new Date(dateString);
        return date.toISOString().slice(0, 16);
      };

      setFormData({
        name: bazaar.name,
        startDate: formatDateForInput(bazaar.startDate),
        endDate: formatDateForInput(bazaar.endDate),
        location: bazaar.location,
        description: bazaar.description,
        registrationDeadline: formatDateForInput(bazaar.registrationDeadline)
      });
    }
  }, [bazaar]);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      await eventAPI.editBazaar(bazaar._id, formData);
      setMessage('Bazaar updated successfully!');
      if (onSuccess) {
        setTimeout(() => onSuccess(), 1000);
      }
    } catch (error) {
      setMessage(`Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="form-container">
      <h3>Edit Bazaar: {bazaar?.name}</h3>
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

        <div className="form-actions">
          <button type="submit" disabled={loading}>
            {loading ? 'Updating...' : 'Update Bazaar'}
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
  );
};

// Simple Edit Trip Form Component
const EditTripForm = ({ trip, onSuccess, onCancel }) => {
  const [formData, setFormData] = useState({
    name: '',
    location: '',
    price: '',
    startDate: '',
    endDate: '',
    description: '',
    capacity: '',
    registrationDeadline: ''
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (trip) {
      const formatDateForInput = (dateString) => {
        const date = new Date(dateString);
        return date.toISOString().slice(0, 16);
      };

      setFormData({
        name: trip.name,
        location: trip.location,
        price: trip.price.toString(),
        startDate: formatDateForInput(trip.startDate),
        endDate: formatDateForInput(trip.endDate),
        description: trip.description,
        capacity: trip.capacity.toString(),
        registrationDeadline: formatDateForInput(trip.registrationDeadline)
      });
    }
  }, [trip]);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      await eventAPI.editTrip(trip._id, {
        ...formData,
        price: parseFloat(formData.price),
        capacity: parseInt(formData.capacity)
      });
      setMessage('Trip updated successfully!');
      if (onSuccess) {
        setTimeout(() => onSuccess(), 1000);
      }
    } catch (error) {
      setMessage(`Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="form-container">
      <h3>Edit Trip: {trip?.name}</h3>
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

        <div className="form-actions">
          <button type="submit" disabled={loading}>
            {loading ? 'Updating...' : 'Update Trip'}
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
  );
};

// Main Dashboard Component
const EventOfficeDashboard = () => {
  const userData = JSON.parse(localStorage.getItem('userData') || '{}');
  const headers = { 'session-id': localStorage.getItem('sessionId') || 'test-session' };
  const API_ROOT = 'http://localhost:4000/api';
  const [activeView, setActiveView] = useState('dashboard');
  const [bazaars, setBazaars] = useState([]);
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editingBazaar, setEditingBazaar] = useState(null);
  const [editingTrip, setEditingTrip] = useState(null);
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [selectedRoles, setSelectedRoles] = useState([]);
  const [currentEventForRoles, setCurrentEventForRoles] = useState(null);
  const [qrCodeModal, setQrCodeModal] = useState({ isOpen: false, qrCode: null, eventName: '' });

  // State to manage Ratings & Comments modal
  const [ratingsCommentsModal, setRatingsCommentsModal] = useState({
    isOpen: false,
    eventType: '',
    eventId: ''
  });

  useEffect(() => {
    if (activeView === 'bazaars' || activeView === 'dashboard') {
      loadBazaars();
    }
    if (activeView === 'trips' || activeView === 'dashboard') {
      loadTrips();
    }
  }, [activeView]);

  const loadBazaars = async () => {
    try {
      setLoading(true);
      const response = await eventAPI.getBazaars();
      const allBazaars = (response.bazaars || []).filter(bazaar => !bazaar.deleted);
      setBazaars(allBazaars);
    } catch (error) {
      console.error('Error loading bazaars:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadTrips = async () => {
    try {
      setLoading(true);
      const response = await eventAPI.getTrips();
      const allTrips = (response.trips || []).filter(trip => !trip.deleted);
      setTrips(allTrips);
    } catch (error) {
      console.error('Error loading trips:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFormSuccess = () => {
    setActiveView('dashboard');
    loadBazaars();
    loadTrips();
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString();
  };

  const handleDeleteBazaar = async (bazaarId, bazaarName) => {
    if (!window.confirm(`Are you sure you want to delete the bazaar "${bazaarName}"? This action cannot be undone.`)) {
      return;
    }

    try {
      setLoading(true);
      await eventAPI.deleteBazaar(bazaarId);
      
      // Show success message
      alert('Bazaar deleted successfully!');
      
      // Reload the bazaars list
      loadBazaars();
    } catch (error) {
      console.error('Error deleting bazaar:', error);
      alert(`Error deleting bazaar: ${error.response?.data?.error || error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteTrip = async (tripId, tripName) => {
    if (!window.confirm(`Are you sure you want to delete the trip "${tripName}"? This action cannot be undone.`)) {
      return;
    }

    try {
      setLoading(true);
      await eventAPI.deleteTrip(tripId);

      alert('Trip deleted successfully!');
      loadTrips();
    } catch (error) {
      console.error('Error deleting trip:', error);
      alert(`Error deleting trip: ${error.response?.data?.error || error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleArchiveBazaar = async (bazaarId, bazaarName) => {
    if (!window.confirm(`Are you sure you want to archive the bazaar "${bazaarName}"?`)) {
      return;
    }

    try {
      setLoading(true);
      await eventAPI.archiveBazaar(bazaarId);

      alert('Bazaar archived successfully!');
      loadBazaars();
    } catch (error) {
      console.error('Error archiving bazaar:', error);
      alert(`Error archiving bazaar: ${error.response?.data?.error || error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleArchiveTrip = async (tripId, tripName) => {
    if (!window.confirm(`Are you sure you want to archive the trip "${tripName}"?`)) {
      return;
    }

    try {
      setLoading(true);
      await eventAPI.archiveTrip(tripId);

      alert('Trip archived successfully!');
      loadTrips();
    } catch (error) {
      console.error('Error archiving trip:', error);
      alert(`Error archiving trip: ${error.response?.data?.error || error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleExportRegistrations = async (eventId, eventName) => {
    try {
      setLoading(true);
      await eventAPI.exportRegistrations(eventId);
      alert(`Registrations for ${eventName} exported successfully!`);
    } catch (error) {
      console.error('Error exporting registrations:', error);
      alert(`Error exporting registrations: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleManageRoles = async (selectedRoles) => {
    if (!currentEventForRoles) return;

    try {
      setLoading(true);

      const { eventId, eventType, eventName } = currentEventForRoles;

      // Update the selected roles in state
      setSelectedRoles(selectedRoles);

      // Here you would call your backend API to save the roles
      // For now, we'll just show a success message
      console.log(`Updating roles for ${eventName} (${eventType}):`, selectedRoles);
      console.log(`Event ID: ${eventId}`);

      alert(`✅ Roles updated successfully for "${eventName}"!\n\nSelected roles: ${selectedRoles.join(', ') || 'None'}`);

      // If you had a backend API, you would call it here:
      // await eventAPI.updateEventRoles(eventId, eventType, { allowedRoles: selectedRoles });

    } catch (error) {
      console.error('Error updating roles:', error);
      alert(`❌ Error updating roles: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateQRCode = async (bazaarId, bazaarName) => {
    try {
      setLoading(true);
      console.log('🔄 Generating QR code for bazaar:', bazaarId, bazaarName);
      
      const response = await eventAPI.generateBazaarQRCode(bazaarId);
      console.log('📦 QR Code response:', response);
      
      // The QR code should now be in response.qrCode
      const qrCodeData = response.qrCode;
      
      if (!qrCodeData) {
        throw new Error('No QR code data received from server');
      }
      
      console.log('🖼️ QR Code Data received:', qrCodeData.substring(0, 50) + '...');
      
      setQrCodeModal({
        isOpen: true,
        qrCode: qrCodeData,
        eventName: bazaarName
      });
      
    } catch (error) {
      console.error('❌ Error generating QR code:', error);
      alert(`❌ Error generating QR code: ${error.message}`);
      
      setQrCodeModal({
        isOpen: false,
        qrCode: null,
        eventName: ''
      });
    } finally {
      setLoading(false);
    }
  };

  const getEventStatus = (startDate, endDate) => {
    const now = new Date();
    const start = new Date(startDate);
    const end = new Date(endDate);

    if (now >= start && now <= end) {
      return 'Live';
    } else if (now < start) {
      return 'Upcoming';
    } else {
      return 'Archived';
    }
  };

  const renderContent = () => {
    switch (activeView) {
      case 'vendor-polls':
        return <VendorPollsAdminPanel />;
      case 'loyalty-partners':               
        return <LoyaltyPartnersPage />;
      case 'create-bazaar':
        return (
          <CreateBazaarForm 
            onSuccess={handleFormSuccess}
            onCancel={() => setActiveView('dashboard')}
          />
        );
      
      case 'create-trip':
        return (
          <CreateTripForm 
            onSuccess={handleFormSuccess}
            onCancel={() => setActiveView('dashboard')}
          />
        );
      
      case 'edit-bazaar':
        return (
          <EditBazaarForm 
            bazaar={editingBazaar}
            onSuccess={() => {
              setEditingBazaar(null);
              setActiveView('bazaars');
              loadBazaars();
            }}
            onCancel={() => {
              setEditingBazaar(null);
              setActiveView('bazaars');
            }}
          />
        );

      case 'edit-trip':
        return (
          <EditTripForm 
            trip={editingTrip}
            onSuccess={() => {
              setEditingTrip(null);
              setActiveView('trips');
              loadTrips();
            }}
            onCancel={() => {
              setEditingTrip(null);
              setActiveView('trips');
            }}
          />
        );
      
      case 'bazaars':
        return (
          <div className="content-section">
            <div className="section-header">
              <h3>My Bazaars</h3>
              <button 
                onClick={() => setActiveView('create-bazaar')}
                className="action-btn primary"
              >
                Create New Bazaar
              </button>
            </div>
            {loading ? (
              <p>Loading bazaars...</p>
            ) : bazaars.length === 0 ? (
              <p>No bazaars created yet.</p>
            ) : (
              <div className="event-list">
                {bazaars.map(bazaar => {
                  const eventStatus = getEventStatus(bazaar.startDate, bazaar.endDate);

                  return (
                    <div key={bazaar._id} className="event-card">
                      <div className="event-status-label">
                        <span className={`event-status ${eventStatus.toLowerCase()}`}>
                          {eventStatus}
                        </span>
                      </div>
                      <h4>{bazaar.name}</h4>
                      <p><strong>Location:</strong> {bazaar.location}</p>
                      <p><strong>Starts:</strong> {formatDate(bazaar.startDate)}</p>
                      <p><strong>Ends:</strong> {formatDate(bazaar.endDate)}</p>
                      <p><strong>Registration Deadline:</strong> {formatDate(bazaar.registrationDeadline)}</p>
                      <p><strong>Status:</strong> <span className={`status-badge ${bazaar.status.toLowerCase()}`}>{bazaar.status}</span></p>
                      <button
                        onClick={() => {
                          setEditingBazaar(bazaar);
                          setActiveView('edit-bazaar');
                        }}
                        disabled={new Date(bazaar.startDate) <= new Date()}
                        className="edit-btn"
                      >
                        {new Date(bazaar.startDate) <= new Date() ? 'Cannot Edit (Started)' : 'Edit'}
                      </button>
                      <button
                        onClick={() => handleArchiveBazaar(bazaar._id, bazaar.name)}
                        disabled={new Date(bazaar.startDate) <= new Date()}
                        className="archive-btn"
                      >
                        Archive
                      </button>
                      <button
                        onClick={() => handleExportRegistrations(bazaar._id, bazaar.name)}
                        className="export-btn"
                      >
                        📊 Export Registrations
                      </button>
                      <button
                        onClick={() => {
                          setCurrentEventForRoles({
                            eventId: bazaar._id,
                            eventType: 'bazaar',
                            eventName: bazaar.name
                          });
                          setIsRoleModalOpen(true);
                        }}
                        className="role-btn"
                      >
                        👥 Manage Roles
                      </button>
                      <button
                        onClick={() => handleGenerateQRCode(bazaar._id, bazaar.name)}
                        className="qr-btn"
                      >
                        📱 Generate QR Code
                      </button>
                      <button
                        onClick={() => handleDeleteBazaar(bazaar._id, bazaar.name)}
                        disabled={new Date(bazaar.startDate) <= new Date()}
                        className="delete-btn"
                      >
                        Delete
                      </button>
                      <button
                        onClick={() => setRatingsCommentsModal({
                          isOpen: true,
                          eventType: 'bazaar',
                          eventId: bazaar._id
                        })}
                        className="ratings-btn"
                        style={{
                          padding: '8px 12px',
                          borderRadius: '6px',
                          border: '1px solid #667eea',
                          background: '#EFF6FF',
                          color: '#667eea',
                          fontSize: '13px',
                          fontWeight: '600',
                          cursor: 'pointer',
                          transition: 'all 0.2s',
                          marginTop: '8px'
                        }}
                        onMouseEnter={(e) => {
                          e.target.style.background = '#DBEAFE';
                          e.target.style.borderColor = '#3B82F6';
                        }}
                        onMouseLeave={(e) => {
                          e.target.style.background = '#EFF6FF';
                          e.target.style.borderColor = '#667eea';
                        }}
                      >
                        ⭐ View Ratings & Comments
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      
      case 'trips':
        return (
          <div className="content-section">
            <div className="section-header">
              <h3>My Trips</h3>
              <button 
                onClick={() => setActiveView('create-trip')}
                className="action-btn primary"
              >
                Create New Trip
              </button>
            </div>
            {loading ? (
              <p>Loading trips...</p>
            ) : trips.length === 0 ? (
              <p>No trips created yet.</p>
            ) : (
              <div className="event-list">
                {trips.map(trip => {
                  const eventStatus = getEventStatus(trip.startDate, trip.endDate);

                  return (
                    <div key={trip._id} className="event-card">
                      <div className="event-status-label">
                        <span className={`event-status ${eventStatus.toLowerCase()}`}>
                          {eventStatus}
                        </span>
                      </div>
                      <h4>{trip.name}</h4>
                      <p><strong>Location:</strong> {trip.location}</p>
                      <p><strong>Price:</strong> ${trip.price}</p>
                      <p><strong>Capacity:</strong> {trip.capacity}</p>
                      <p><strong>Starts:</strong> {formatDate(trip.startDate)}</p>
                      <p><strong>Ends:</strong> {formatDate(trip.endDate)}</p>
                      <p><strong>Registration Deadline:</strong> {formatDate(trip.registrationDeadline)}</p>
                      <p><strong>Status:</strong> <span className={`status-badge ${trip.status.toLowerCase()}`}>{trip.status}</span></p>
                      <button
                        onClick={() => {
                          setEditingTrip(trip);
                          setActiveView('edit-trip');
                        }}
                        disabled={new Date(trip.startDate) <= new Date()}
                        className="edit-btn"
                      >
                        {new Date(trip.startDate) <= new Date() ? 'Cannot Edit (Started)' : 'Edit'}
                      </button>
                      <button
                        onClick={() => handleArchiveTrip(trip._id, trip.name)}
                        disabled={new Date(trip.startDate) <= new Date()}
                        className="archive-btn"
                      >
                        Archive
                      </button>
                      <button
                        onClick={() => handleExportRegistrations(trip._id, trip.name)}
                        className="export-btn"
                      >
                        📊 Export Registrations
                      </button>
                      <button
                        onClick={() => {
                          setCurrentEventForRoles({
                            eventId: trip._id,
                            eventType: 'trip', 
                            eventName: trip.name
                          });
                          setIsRoleModalOpen(true);
                        }}
                        className="role-btn"
                      >
                        👥 Manage Roles
                      </button>
                      <button
                        onClick={() => handleDeleteTrip(trip._id, trip.name)}
                        disabled={new Date(trip.startDate) <= new Date()}
                        className="delete-btn"
                      >
                        Delete
                      </button>
                      <button
                        onClick={() => setRatingsCommentsModal({
                          isOpen: true,
                          eventType: 'trip',
                          eventId: trip._id
                        })}
                        className="ratings-btn"
                        style={{
                          padding: '8px 12px',
                          borderRadius: '6px',
                          border: '1px solid #667eea',
                          background: '#EFF6FF',
                          color: '#667eea',
                          fontSize: '13px',
                          fontWeight: '600',
                          cursor: 'pointer',
                          transition: 'all 0.2s',
                          marginTop: '8px'
                        }}
                        onMouseEnter={(e) => {
                          e.target.style.background = '#DBEAFE';
                          e.target.style.borderColor = '#3B82F6';
                        }}
                        onMouseLeave={(e) => {
                          e.target.style.background = '#EFF6FF';
                          e.target.style.borderColor = '#667eea';
                        }}
                      >
                        ⭐ View Ratings & Comments
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );

      case 'workshops':
        return <WorkshopApprovalDashboard />;

      case 'workshop-approval':
        return <WorkshopManagement />;

      case 'conferences':
        return <ConferenceManagement />;

      case 'vendor-applications':
        return <VendorApplicationsList />;

      case 'attendance-report':
        return <AttendanceReport role="event_office" />;

      case 'sales-report':
        return <SalesReport role="event_office" />;
      
      case 'gym-sessions':
        return <GymSessionManagement />;

      case 'search':
        return <EventSearch />;
    

      default:
        return (
          <div className="dashboard-content">
            <div className="stats-grid">
              <div className="stat-card">
                <h3>Bazaars</h3>
                <p className="stat-number">{bazaars.length}</p>
                <button onClick={() => setActiveView('bazaars')}>View All</button>
              </div>
              
              <div className="stat-card">
                <h3>Trips</h3>
                <p className="stat-number">{trips.length}</p>
                <button onClick={() => setActiveView('trips')}>View All</button>
              </div>

              <div className="stat-card">
                <h3>Workshops</h3>
                <p className="stat-number">Pending Review</p>
                <button onClick={() => setActiveView('workshops')}>Manage</button>
              </div>

              <div className="stat-card">
                <h3>Conferences</h3>
                <p className="stat-number">Manage</p>
                <button onClick={() => setActiveView('conferences')}>View All</button>
              </div>

              <div className="stat-card">
                <h3>Vendor Applications</h3>
                <p className="stat-number">Manage</p>
                <button onClick={() => setActiveView('vendor-applications')}>Review</button>
              </div>

              <div className="stat-card">
                <h3>Gym Sessions</h3>
                <p className="stat-number">Manage</p>
                <button onClick={() => setActiveView('gym-sessions')}>View All</button>
              </div>

              <div className="stat-card">
                <h3>Search</h3>
                <p className="stat-number">All Events</p>
                <button onClick={() => setActiveView('search')}>Advanced Search</button>
              </div>
            </div>
            
            <div className="quick-actions">
              <h3>Quick Actions</h3>
              <div className="action-buttons">
                <button
                  onClick={() => setActiveView('create-bazaar')}
                  className="action-btn primary"
                >
                  Create New Bazaar
                </button>
                <button
                  onClick={() => setActiveView('create-trip')}
                  className="action-btn primary"
                >
                  Create New Trip
                </button>
                <button
                  onClick={handleExportRegistrations}
                  className="action-btn primary"
                >
                  📊 Export Registrations
                </button>
                <button
                  onClick={() => setActiveView('conferences')}
                  className="action-btn primary"
                >
                  Manage Conferences
                </button>
                <button
                  onClick={() => setActiveView('workshops')}
                  className="action-btn primary"
                >
                  Review Workshops
                </button>
                <button
                  onClick={() => setActiveView('vendor-applications')}
                  className="action-btn primary"
                >
                  Review Vendor Applications
                </button>

                <button
                  onClick={() => setActiveView('gym-sessions')}
                  className="action-btn primary"
                >
                  Manage Gym Sessions
                </button>
                <button
                  onClick={() => setActiveView('search')}
                  className="action-btn primary"
                >
                  🔍 Search All Events
                </button>
              </div>
            </div>
            
            <div className="recent-events">
              <h3>Recent Bazaars</h3>
              {bazaars.slice(0, 3).map(bazaar => (
                <div key={bazaar._id} className="recent-item">
                  <span>{bazaar.name}</span>
                  <small>{formatDate(bazaar.startDate)}</small>
                </div>
              ))}
              {bazaars.length === 0 && <p>No bazaars yet</p>}
              
              <h3>Recent Trips</h3>
              {trips.slice(0, 3).map(trip => (
                <div key={trip._id} className="recent-item">
                  <span>{trip.name}</span>
                  <small>{formatDate(trip.startDate)}</small>
                </div>
              ))}
              {trips.length === 0 && <p>No trips yet</p>}
            </div>
          </div>
        );
    }
  };

  return (
    <div className="dashboard event-office-dashboard">
      <header className="dashboard-header">
        <div className="header-info">
          <h1>Event Office Dashboard</h1>
          <p>Welcome, {userData.firstName} {userData.lastName}!</p>
        </div>
        <div className="header-actions">
          <NotificationBell role="events_office" />
          <button
            onClick={handleExportRegistrations}
            className="action-btn primary"
            disabled={loading}
          >
            📊 Export Registrations
          </button>
          <LogoutButton />
        </div>
      </header>

      <nav className="dashboard-nav">
        <button 
          onClick={() => setActiveView('dashboard')}
          className={activeView === 'dashboard' ? 'active' : ''}
        >
          Dashboard
        </button>

        <button 
          onClick={() => setActiveView('bazaars')}
          className={activeView === 'bazaars' ? 'active' : ''}
        >
          Bazaars
        </button>
        <button 
          onClick={() => setActiveView('trips')}
          className={activeView === 'trips' ? 'active' : ''}
        >
          Trips
        </button>
        <button 
          onClick={() => setActiveView('workshops')}
          className={activeView === 'workshop-approval' ? 'active' : ''}
        >
          📋 Workshop Approval
        </button>
        <button 
          onClick={() => setActiveView('conferences')}
          className={activeView === 'conferences' ? 'active' : ''}
        >
          🎪 Conference Management
        </button>
        <button 
          onClick={() => setActiveView('vendor-applications')}
          className={activeView === 'vendor-applications' ? 'active' : ''}
        >
          🏢 Vendor Applications
        </button>
        <button 
          onClick={() => setActiveView('loyalty-partners')}
          className={activeView === 'loyalty-partners' ? 'active' : ''}
        >
          🎁 Loyalty Partners
        </button>
        <button 
          onClick={() => setActiveView('attendance-report')}
          className={activeView === 'attendance-report' ? 'active' : ''}
        >
          📊 Attendance Report
        </button>
        <button 
          onClick={() => setActiveView('sales-report')}
          className={activeView === 'sales-report' ? 'active' : ''}
        >
          💰 Sales Report
        </button>
        <button 
          onClick={() => setActiveView('gym-sessions')}
          className={activeView === 'gym-sessions' ? 'active' : ''}
        >
          🏋️ Gym Sessions
        </button>
        <button 
          onClick={() => setActiveView('vendor-polls')}
          className={activeView === 'vendor-polls' ? 'active' : ''}
        >
          🗳️ Vendor Polls
        </button>
        <button 
          onClick={() => setActiveView('search')}
          className={activeView === 'search' ? 'active' : ''}
        >
          🔍 Search All Events
        </button>
      </nav>

      <main className="dashboard-main">
        {renderContent()}
      </main>

      {isRoleModalOpen && (
        <RoleSelectionModal
          isOpen={isRoleModalOpen}
          onClose={() => {
            setIsRoleModalOpen(false);
            setCurrentEventForRoles(null);
          }}
          onSave={handleManageRoles}
          initialSelectedRoles={selectedRoles}
        />
      )}

      {qrCodeModal.isOpen && (
        <div className="modal-overlay" onClick={() => setQrCodeModal({ isOpen: false, qrCode: null, eventName: '' })}>
          <div className="modal-content qr-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>QR Code for {qrCodeModal.eventName}</h3>
              <button
                className="close-btn"
                onClick={() => setQrCodeModal({ isOpen: false, qrCode: null, eventName: '' })}
              >
                ×
              </button>
            </div>
            <div className="modal-body">
              {loading ? (
                <div className="loading-state">
                  <div className="spinner"></div>
                  <p>Generating QR code...</p>
                </div>
              ) : qrCodeModal.qrCode ? (
                <div className="qr-code-container">
                  <img
                    src={qrCodeModal.qrCode}
                    alt={`QR Code for ${qrCodeModal.eventName}`}
                    className="qr-code-image"
                    style={{ 
                      maxWidth: '300px', 
                      maxHeight: '300px',
                      border: '1px solid #ddd',
                      borderRadius: '8px'
                    }}
                    onError={(e) => {
                      console.error('❌ Error loading QR code image');
                      console.log('QR code data:', qrCodeModal.qrCode?.substring(0, 100));
                      alert('Failed to load QR code image. Please try again.');
                    }}
                    onLoad={() => console.log('✅ QR code image loaded successfully')}
                  />
                  <p>Scan this QR code to access the bazaar details</p>
                  <div className="qr-actions">
                    <button 
                      onClick={() => {
                        // Download QR code
                        const link = document.createElement('a');
                        link.href = qrCodeModal.qrCode;
                        link.download = `qr-code-${qrCodeModal.eventName.replace(/\s+/g, '-')}.png`;
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                      }}
                      className="action-btn primary"
                    >
                      📥 Download QR Code
                    </button>
                  </div>
                </div>
              ) : (
                <p>Failed to generate QR code. Please try again.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Enhanced Ratings Modal */}
      <EnhancedRatingsModal
        eventType={ratingsCommentsModal.eventType}
        eventId={ratingsCommentsModal.eventId}
        isOpen={ratingsCommentsModal.isOpen}
        onClose={() => setRatingsCommentsModal({...ratingsCommentsModal, isOpen: false})}
      />
    </div>
  );
};

export default EventOfficeDashboard;