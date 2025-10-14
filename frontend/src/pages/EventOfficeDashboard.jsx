import React, { useState, useEffect } from 'react';
import LogoutButton from '../components/LogoutButton';
import { eventAPI } from '../services/api';
import WorkshopApprovalDashboard from '../components/WorkshopApprovalDashboard';
import ConferenceManagement from '../components/ConferenceManagement';
import '../styles/EventsOffice.css';
import VendorApplicationsList from '../components/VendorApplicationsList';
import CreateGymSession from '../components/CreateGymSession';
import GymSessionManagement from '../components/GymSessionManagement';
const API_ROOT = (import.meta?.env?.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '');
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
  const [activeView, setActiveView] = useState('dashboard');
  const [bazaars, setBazaars] = useState([]);
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editingBazaar, setEditingBazaar] = useState(null);
  const [editingTrip, setEditingTrip] = useState(null);
  const [q, setQ] = useState('');             // event name
  const [typeFilter, setTypeFilter] = useState(''); // bazaar | trip | conference | workshop | ''
  const [prof, setProf] = useState('');       // professor (workshops)
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]); // normalized results from API
  const [searchError, setSearchError] = useState('');
  
  const runSearch = async (e) => {
    if (e) e.preventDefault();
    setSearching(true);
    setSearchError('');
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (typeFilter) params.set('type', typeFilter);
      if (prof.trim()) params.set('prof', prof.trim());
  
      // Use PUBLIC endpoint to avoid session errors:
      const url = `${API_ROOT}/api/events/search?${params.toString()}`;
      const res = await fetch(url, { method: 'GET', credentials: 'include' });
      const txt = await res.text();
     let json; try { json = JSON.parse(txt); } catch {}
      if (!res.ok) throw new Error(json?.message || txt || `HTTP ${res.status}`);
      setSearchResults(Array.isArray(json?.results) ? json.results : []);
    } catch (err) {
      setSearchResults([]);
      setSearchError(err?.message || 'Search failed');
    } finally {
      setSearching(false);
    }
  };
  
  const clearSearch = () => {
    setQ('');
    setTypeFilter('');
    setProf('');
    setSearchResults([]);
    setSearchError('');
  };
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
      const activeBazaars = (response.bazaars || []).filter(bazaar => !bazaar.deleted);
      setBazaars(activeBazaars);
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
      const activeTrips = (response.trips || []).filter(trip => !trip.deleted);
      setTrips(activeTrips);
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

  const renderContent = () => {
    switch (activeView) {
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
                {bazaars.map(bazaar => (
                  <div key={bazaar._id} className="event-card">
                    <h4>{bazaar.name}</h4>
                    <p><strong>Location:</strong> {bazaar.location}</p>
                    <p><strong>Starts:</strong> {formatDate(bazaar.startDate)}</p>
                    <p><strong>Ends:</strong> {formatDate(bazaar.endDate)}</p>
                    <p><strong>Registration Deadline:</strong> {formatDate(bazaar.registrationDeadline)}</p>
                    <p><strong>Status:</strong> {bazaar.status}</p>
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
                    <button onClick={() => handleDeleteBazaar(bazaar._id, bazaar.name)}
                        disabled={new Date(bazaar.startDate) <= new Date()}
                        className="delete-btn"
                      >
                        Delete
                      </button>
                    </div>
                ))}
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
                {trips.map(trip => (
                  <div key={trip._id} className="event-card">
                    <h4>{trip.name}</h4>
                    <p><strong>Location:</strong> {trip.location}</p>
                    <p><strong>Price:</strong> ${trip.price}</p>
                    <p><strong>Capacity:</strong> {trip.capacity}</p>
                    <p><strong>Starts:</strong> {formatDate(trip.startDate)}</p>
                    <p><strong>Ends:</strong> {formatDate(trip.endDate)}</p>
                    <p><strong>Registration Deadline:</strong> {formatDate(trip.registrationDeadline)}</p>
                    <p><strong>Status:</strong> {trip.status}</p>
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
                    <button onClick={() => handleDeleteTrip(trip._id, trip.name)}
                      disabled={new Date(trip.startDate) <= new Date()}
                      className="delete-btn"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        );

      // NEW: Workshop Approval Tab
      case 'workshops':
        return <WorkshopApprovalDashboard />;

      // NEW: Conference Management Tab
      case 'conferences':
        return <ConferenceManagement />;

      // NEW: Vendor Applications Tab
      case 'vendor-applications':
        return <VendorApplicationsList />;
      
      // NEW: Gym Session Creation
      case 'gym-sessions':
        return <GymSessionManagement />;

      default:
        return (
          <div className="dashboard-content">
             {/* 🔎 Events Search */}
      <div className="content-section" style={{ marginBottom: 16 }}>
        <h3>Search Events</h3>
        <form onSubmit={runSearch} className="search-bar" style={{ display: 'grid', gap: 8 }}>
          <div className="search-row" style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr 1fr auto auto', gap: 8 }}>
            <input
              type="text"
              placeholder="Event name…"
              value={q}
             onChange={(e)=>setQ(e.target.value)}
            />
            <select value={typeFilter} onChange={(e)=>setTypeFilter(e.target.value)}>
              <option value="">All types</option>
              <option value="bazaar">Bazaar</option>
              <option value="trip">Trip</option>
              <option value="conference">Conference</option>
             <option value="workshop">Workshop</option>
            </select>
            <input
              type="text"
              placeholder="Professor (workshops)"
              value={prof}
              onChange={(e)=>setProf(e.target.value)}
            />
           <button type="submit" className="action-btn primary" disabled={searching}>
             {searching ? 'Searching…' : 'Search'}
            </button>
           <button type="button" onClick={clearSearch} className="action-btn">
              Clear
            </button>
          </div>
          {searchError && <div className="message error">{searchError}</div>}
         {searchResults.length > 0 && (
            <div className="message info">Found {searchResults.length} result{searchResults.length === 1 ? '' : 's'}</div>
          )}
        </form>

        {/* Results list */}
        {searchResults.length > 0 && (
         <div className="event-list" style={{ marginTop: 12 }}>
            {searchResults.map((ev) => (
             <div key={ev.id} className="event-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h4>{ev.name}</h4>
                  <span className="tag">{ev.kind}</span>
                </div>
                {ev.location && <p><strong>Location:</strong> {ev.location}</p>}
                {ev.startDate && <p><strong>Starts:</strong> {new Date(ev.startDate).toLocaleString()}</p>}
                {ev.endDate && <p><strong>Ends:</strong> {new Date(ev.endDate).toLocaleString()}</p>}
                {Array.isArray(ev.professors) && ev.professors.length > 0 && (
                  <p><strong>Professors:</strong> {ev.professors.join(', ')}</p>
                )}
                {typeof ev.price === 'number' && <p><strong>Price:</strong> {ev.price}</p>}
                {typeof ev.capacity === 'number' && <p><strong>Capacity:</strong> {ev.capacity}</p>}
                {ev.agenda && <p><strong>Agenda:</strong> {ev.agenda}</p>}
                {ev.description && <p style={{ opacity: 0.9 }}>{ev.description}</p>}
              </div>
            ))}
          </div>
        )}
     </div>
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

              {/* NEW: Workshop Stats */}
              <div className="stat-card">
                <h3>Workshops</h3>
                <p className="stat-number">Pending Review</p>
                <button onClick={() => setActiveView('workshops')}>Manage</button>
              </div>

              {/* NEW: Conference Stats */}
              <div className="stat-card">
                <h3>Conferences</h3>
                <p className="stat-number">Manage</p>
                <button onClick={() => setActiveView('conferences')}>View All</button>
              </div>
              {/* New: Vendors stats */}
              <div className="stat-card">
                <h3>Vendor Applications</h3>
                <p className="stat-number">Manage</p>
                <button onClick={() => setActiveView('vendor-applications')}>Review</button>
              </div>
              {/* New: Gym Sessions stats */}
              <div className="stat-card">
                <h3>Gym Sessions</h3>
                <p className="stat-number">Manage</p>
                <button onClick={() => setActiveView('gym-sessions')}>View All</button>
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

            {/* NEW: Requirements Status */}
           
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
        <LogoutButton />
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
        {/* NEW NAVIGATION ITEMS */}
        <button 
          onClick={() => setActiveView('workshops')}
          className={activeView === 'workshops' ? 'active' : ''}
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
          onClick={() => setActiveView('gym-sessions')}
          className={activeView === 'gym-sessions' ? 'active' : ''}
        >
          🏋️ Gym Sessions
        </button>
      </nav>

      <main className="dashboard-main">
        {renderContent()}
      </main>
    </div>
  );
};

export default EventOfficeDashboard;