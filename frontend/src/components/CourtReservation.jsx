import React, { useState, useEffect } from 'react';
import { Icon, Icons } from '../utils/icons';
import './CourtReservation.css';

const CourtReservation = () => {
  const [courts, setCourts] = useState([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [myReservations, setMyReservations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [selectedCourt, setSelectedCourt] = useState(null);

  // Get student email from localStorage
  const getStudentEmail = () => {
    const userData = JSON.parse(localStorage.getItem('userData') || '{}');
    return userData.email;
  };

  useEffect(() => {
    const today = new Date().toISOString().split('T')[0];
    setSelectedDate(today);
    loadCourtsAvailability(today);
    loadMyReservations();
  }, []);

  const loadCourtsAvailability = async (date) => {
    try {
      setLoading(true);
      const API_ROOT = (import.meta?.env?.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");
      const response = await fetch(`${API_ROOT}/api/courts/availability?date=${date}`);
      
      if (!response.ok) {
        throw new Error('Failed to load courts');
      }
      
      const data = await response.json();
      setCourts(data.courts || []);
    } catch (error) {
      setMessage({ type: 'error', text: 'Failed to load courts: ' + error.message });
    } finally {
      setLoading(false);
    }
  };

  const loadMyReservations = async () => {
    try {
      const studentEmail = getStudentEmail();
      if (!studentEmail) {
        console.log('No student email found');
        return;
      }

      const API_ROOT = (import.meta?.env?.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");
      const response = await fetch(`${API_ROOT}/api/courts/reservations/my?studentEmail=${studentEmail}`);
      
      if (!response.ok) {
        throw new Error('Failed to load reservations');
      }
      
      const data = await response.json();
      setMyReservations(data.reservations || []);
    } catch (error) {
      console.error('Failed to load reservations:', error);
    }
  };

  const handleDateChange = (date) => {
    setSelectedDate(date);
    loadCourtsAvailability(date);
  };

  const makeReservation = async (courtId, timeSlot) => {
    try {
      setLoading(true);
      setMessage({ type: '', text: '' });
      
      const studentEmail = getStudentEmail();
      if (!studentEmail) {
        setMessage({ type: 'error', text: 'Student email not found' });
        return;
      }
      
      const API_ROOT = (import.meta?.env?.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");
      const response = await fetch(`${API_ROOT}/api/courts/reservations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          courtId,
          date: selectedDate,
          timeSlot,
          studentEmail
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to make reservation');
      }

      setMessage({ type: 'success', text: 'Reservation created successfully! 🎉' });
      
      // Reload data
      await loadCourtsAvailability(selectedDate);
      await loadMyReservations();
      
      // Clear message after 3 seconds
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
      
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
    } finally {
      setLoading(false);
    }
  };

  const cancelReservation = async (reservationId) => {
    if (!window.confirm('Are you sure you want to cancel this reservation?')) {
      return;
    }

    try {
      setLoading(true);
      
      const studentEmail = getStudentEmail();
      if (!studentEmail) {
        setMessage({ type: 'error', text: 'Student email not found' });
        return;
      }

      const API_ROOT = (import.meta?.env?.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");
      const response = await fetch(`${API_ROOT}/api/courts/reservations/${reservationId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          studentEmail
        })
      });

      if (!response.ok) {
        throw new Error('Failed to cancel reservation');
      }

      setMessage({ type: 'success', text: 'Reservation cancelled successfully!' });
      
      // Reload data
      await loadCourtsAvailability(selectedDate);
      await loadMyReservations();
      
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
      
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
    } finally {
      setLoading(false);
    }
  };

  const getCourtIcon = (type) => {
    const icons = {
      basketball: Icons.basketball,
      tennis: Icons.tennis,
      football: Icons.football,
      volleyball: Icons.volleyball,
      badminton: Icons.badminton,
      squash: Icons.squash
    };
    return icons[type?.toLowerCase()] || Icons.court;
  };

  const getCourtColor = (type) => {
    const colors = {
      basketball: '#FF6B35',
      tennis: '#4ECDC4',
      football: '#45B7D1',
      volleyball: '#FFA07A',
      badminton: '#98D8C8',
      squash: '#F7DC6F'
    };
    return colors[type?.toLowerCase()] || '#6B7280';
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
  };

  const todaysReservations = myReservations.filter(res => 
    new Date(res.date).toISOString().split('T')[0] === selectedDate
  );

  const availableSlotsCount = courts.reduce((total, court) => 
    total + (court.availableSlots?.filter(s => s.available).length || 0), 0
  );

  return (
    <div className="court-reservation-container">
      <div className="court-header">
        <div className="court-header-content">
          <h1 className="court-title"><Icon name="court" size={24} style={{ marginRight: 8, verticalAlign: 'middle' }} />Court Reservations</h1>
          <p className="court-subtitle">Reserve courts from 11:00 AM to 4:00 PM</p>
        </div>
        
        <div className="date-selector-wrapper">
          <label className="date-label">Select Date</label>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => handleDateChange(e.target.value)}
            className="date-input"
            min={new Date().toISOString().split('T')[0]}
          />
          <div className="date-display">{formatDate(selectedDate)}</div>
        </div>
      </div>

      {message.text && (
        <div className={`court-message ${message.type}`}>
          {message.text}
        </div>
      )}

      {/* Stats Cards */}
      <div className="court-stats">
        <div className="stat-card">
          <div className="stat-icon"><Icon name="court" size={24} /></div>
          <div className="stat-content">
            <div className="stat-value">{courts.length}</div>
            <div className="stat-label">Available Courts</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon"><Icon name="time" size={24} /></div>
          <div className="stat-content">
            <div className="stat-value">{availableSlotsCount}</div>
            <div className="stat-label">Available Slots</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon"><Icon name="date" size={24} /></div>
          <div className="stat-content">
            <div className="stat-value">{todaysReservations.length}</div>
            <div className="stat-label">My Reservations</div>
          </div>
        </div>
      </div>

      {/* My Reservations */}
      {todaysReservations.length > 0 && (
        <div className="my-reservations-section">
          <h2 className="section-title">
            <Icon name="ticket" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />
            My Reservations for {formatDate(selectedDate)}
          </h2>
          <div className="reservations-grid">
            {todaysReservations.map((reservation) => {
              const court = courts.find(c => c._id === reservation.courtId?._id || c._id === reservation.courtId);
              return (
                <div key={reservation._id} className="reservation-card">
                  <div className="reservation-header">
                    <div className="reservation-icon" style={{ 
                      background: `linear-gradient(135deg, ${getCourtColor(court?.type)} 0%, ${getCourtColor(court?.type)}80 100%)` 
                    }}>
                      {(() => {
                        const CourtIcon = getCourtIcon(court?.type);
                        return typeof CourtIcon === 'function' ? <CourtIcon size={32} /> : CourtIcon;
                      })()}
                    </div>
                    <div className="reservation-info">
                      <h3 className="reservation-court-name">
                        {court?.name || reservation.courtId?.name || 'Unknown Court'}
                      </h3>
                      <p className="reservation-location">{court?.location || 'GUC'}</p>
                    </div>
                  </div>
                  <div className="reservation-time">
                    <Icon name="time" size={16} style={{ marginRight: 6 }} />
                    <span className="time-slot">{reservation.timeSlot}</span>
                  </div>
                  <button
                    onClick={() => cancelReservation(reservation._id)}
                    disabled={loading}
                    className="cancel-reservation-btn"
                  >
                    {loading ? 'Cancelling...' : 'Cancel Reservation'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Available Courts */}
      <div className="courts-section">
        <h2 className="section-title">
          <Icon name="court" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />
          Available Courts
        </h2>
        
        {loading ? (
          <div className="loading-state">
            <div className="spinner"></div>
            <p>Loading courts...</p>
          </div>
        ) : courts.length === 0 ? (
          <div className="empty-state">
            <Icon name="court" size={48} />
            <h3>No courts available</h3>
            <p>Try selecting a different date</p>
          </div>
        ) : (
          <div className="courts-grid">
            {courts.map((court) => {
              const availableCount = court.availableSlots?.filter(s => s.available).length || 0;
              const totalSlots = court.availableSlots?.length || 0;
              
              return (
                <div 
                  key={court._id} 
                  className={`court-card ${selectedCourt === court._id ? 'selected' : ''}`}
                  onClick={() => setSelectedCourt(selectedCourt === court._id ? null : court._id)}
                >
                  <div className="court-card-header" style={{
                    background: `linear-gradient(135deg, ${getCourtColor(court.type)} 0%, ${getCourtColor(court.type)}80 100%)`
                  }}>
                    <div className="court-icon-large">
                      {(() => {
                        const CourtIcon = getCourtIcon(court.type);
                        return typeof CourtIcon === 'function' ? <CourtIcon size={48} /> : CourtIcon;
                      })()}
                    </div>
                    <div className="court-header-info">
                      <h3 className="court-name">{court.name}</h3>
                      <p className="court-location"><Icon name="location" size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} />{court.location}</p>
                    </div>
                  </div>

                  <div className="court-card-body">
                    <div className="court-availability-badge">
                      <Icon name="success" size={16} style={{ marginRight: 4 }} />
                      <span className="badge-text">
                        {availableCount} of {totalSlots} slots available
                      </span>
                    </div>

                    <div className="time-slots-container">
                      <h4 className="slots-title">Available Time Slots:</h4>
                      <div className="time-slots-grid">
                        {court.availableSlots?.map((slotInfo) => (
                          <button
                            key={slotInfo.slot}
                            onClick={(e) => {
                              e.stopPropagation();
                              makeReservation(court._id, slotInfo.slot);
                            }}
                            disabled={!slotInfo.available || loading}
                            className={`time-slot-btn ${slotInfo.available ? 'available' : 'unavailable'}`}
                          >
                            <span className="slot-time">{slotInfo.slot}</span>
                            {slotInfo.available ? (
                              <span className="slot-status">✓</span>
                            ) : (
                              <span className="slot-status">✗</span>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default CourtReservation;
