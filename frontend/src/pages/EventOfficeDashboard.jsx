import React, { useState, useEffect } from 'react';
import LogoutButton from '../components/LogoutButton';
import CreateBazaarForm from '../components/CreateBazaarForm';
import CreateTripForm from '../components/CreateTripForm';
import { eventAPI } from '../services/api';

const EventOfficeDashboard = () => {
  const userData = JSON.parse(localStorage.getItem('userData') || '{}');
  const [activeView, setActiveView] = useState('dashboard');
  const [bazaars, setBazaars] = useState([]);
  const [trips, setTrips] = useState([]);
  const [editingBazaar, setEditingBazaar] = useState(null);
const [editingTrip, setEditingTrip] = useState(null);
  const [loading, setLoading] = useState(false);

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
    setBazaars(response.bazaars || []);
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
      setTrips(response.trips || []);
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
      
      case 'bazaars':
        return (
          <div className="content-section">
            <h3>My Bazaars</h3>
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
                      onClick={() => {/* Will implement edit later */}}
                      disabled={new Date(bazaar.startDate) <= new Date()}
                      className="edit-btn"
                    >
                      Edit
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
            <h3>My Trips</h3>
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
                      onClick={() => {/* Will implement edit later */}}
                      disabled={new Date(trip.startDate) <= new Date()}
                      className="edit-btn"
                    >
                      Edit
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      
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
              
              <h3>Recent Trips</h3>
              {trips.slice(0, 3).map(trip => (
                <div key={trip._id} className="recent-item">
                  <span>{trip.name}</span>
                  <small>{formatDate(trip.startDate)}</small>
                </div>
              ))}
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
      </nav>

      <main className="dashboard-main">
        {renderContent()}
      </main>
    </div>
  );
};

export default EventOfficeDashboard;