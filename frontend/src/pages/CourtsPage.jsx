import React, { useState, useEffect } from 'react';
import { Card, Select, Button } from '../components/ui';
import { courtAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './CourtsPage.css';

const CourtsPage = () => {
  const [courts, setCourts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [selectedCourt, setSelectedCourt] = useState(null);
  const [selectedDate, setSelectedDate] = useState(null);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState(null);
  const [bookingDate, setBookingDate] = useState('');
  const [bookingStartTime, setBookingStartTime] = useState('');
  const [bookingEndTime, setBookingEndTime] = useState('');
  const [booking, setBooking] = useState(false);
  const [bookingMessage, setBookingMessage] = useState({ type: '', text: '' });
  const [userData, setUserData] = useState(null);

  useEffect(() => {
    fetchCourts();
    // Get user data from localStorage for automatic name and ID
    const storedUserData = localStorage.getItem('userData');
    if (storedUserData) {
      try {
        setUserData(JSON.parse(storedUserData));
      } catch (err) {
        console.error('Error parsing user data:', err);
      }
    }
  }, []);

  const fetchCourts = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await courtAPI.getAllCourts();
      
      if (response && response.success && response.courts) {
        setCourts(response.courts);
      } else {
        setCourts([]);
        setError('Invalid response format from server');
      }
    } catch (err) {
      console.error('Error fetching courts:', err);
      setError(err.message || 'Failed to fetch courts');
      setCourts([]);
    } finally {
      setLoading(false);
    }
  };

  const formatCourtType = (type) => {
    const typeMap = {
      'basketball': 'Basketball',
      'tennis': 'Tennis',
      'football': 'Football'
    };
    return typeMap[type] || type;
  };

  const getCourtIcon = (type) => {
    const iconMap = {
      'basketball': Icons.basketball,
      'tennis': Icons.tennis,
      'football': Icons.football
    };
    return iconMap[type] || Icons.court;
  };

  const formatTime = (timeString) => {
    if (!timeString) return 'N/A';
    const [hours, minutes] = timeString.split(':');
    const hour = parseInt(hours, 10);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour % 12 || 12;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString + 'T00:00:00');
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const filteredCourts = courts.filter(court => {
    if (typeFilter === 'all') return true;
    return court.type === typeFilter;
  });

  const getUniqueTypes = () => {
    const types = [...new Set(courts.map(court => court.type))];
    return types;
  };

  const handleViewAvailability = (court) => {
    setSelectedCourt(court);
    setSelectedDate(null);
  };

  const handleCloseAvailability = () => {
    setSelectedCourt(null);
    setSelectedDate(null);
  };

  const handleDateSelect = (date) => {
    setSelectedDate(date);
  };

  const handleBookTimeSlot = (slot, date) => {
    if (!slot.available) return; // Can't book unavailable slots
    
    setSelectedTimeSlot(slot);
    setBookingDate(date);
    setBookingStartTime(slot.time);
    // Default to 1 hour booking
    const [hours, minutes] = slot.time.split(':');
    const endHour = (parseInt(hours, 10) + 1) % 24;
    setBookingEndTime(`${String(endHour).padStart(2, '0')}:${minutes}`);
    setShowBookingModal(true);
    setBookingMessage({ type: '', text: '' });
  };

  const handleCloseBookingModal = () => {
    setShowBookingModal(false);
    setSelectedTimeSlot(null);
    setBookingDate('');
    setBookingStartTime('');
    setBookingEndTime('');
    setBookingMessage({ type: '', text: '' });
  };

  const handleSubmitBooking = async (e) => {
    e.preventDefault();

    if (!selectedCourt || !bookingDate || !bookingStartTime || !bookingEndTime) {
      setBookingMessage({
        type: 'error',
        text: 'Please select a date and time slot'
      });
      return;
    }

    // Validate end time is after start time
    const [startHour, startMin] = bookingStartTime.split(':').map(Number);
    const [endHour, endMin] = bookingEndTime.split(':').map(Number);
    const startMinutes = startHour * 60 + startMin;
    const endMinutes = endHour * 60 + endMin;

    if (endMinutes <= startMinutes) {
      setBookingMessage({
        type: 'error',
        text: 'End time must be after start time'
      });
      return;
    }

    setBooking(true);
    setBookingMessage({ type: '', text: '' });

    try {
      const response = await courtAPI.bookCourt({
        courtId: selectedCourt.id,
        date: bookingDate,
        startTime: bookingStartTime,
        endTime: bookingEndTime
      });

      setBookingMessage({
        type: 'success',
        text: response.message || 'Court booked successfully!'
      });

      // Refresh courts data and close modal after 2 seconds
      setTimeout(() => {
        handleCloseBookingModal();
        fetchCourts();
      }, 2000);

    } catch (error) {
      console.error('Error booking court:', error);
      setBookingMessage({
        type: 'error',
        text: error.message || 'Failed to book court'
      });
    } finally {
      setBooking(false);
    }
  };

  if (loading) {
    return (
      <div className="courts-page">
        <div className="loading-state">
          <p>Loading courts...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="courts-page">
        <div className="error-state">
          <p>{error}</p>
          <Button onClick={fetchCourts} variant="primary">Retry</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="courts-page">
      <div className="page-header">
        <h1>Campus Courts</h1>
        <p>View all courts and their availability</p>
      </div>

      <div className="filters-section">
        <div className="filter-group">
          <label className="filter-label">Court Type</label>
          <Select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Types' },
              ...getUniqueTypes().map(type => ({
                value: type,
                label: formatCourtType(type)
              }))
            ]}
          />
        </div>
      </div>

      {filteredCourts.length === 0 ? (
        <div className="empty-state">
          <Icons.court size={64} />
          <p>No courts available</p>
        </div>
      ) : (
        <div className="courts-grid">
          {filteredCourts.map(court => {
            const CourtIcon = getCourtIcon(court.type);
            return (
              <Card key={court.id} variant="default" padding="lg" className="court-card">
                <div className="court-header">
                  <div className="court-icon-wrapper">
                    <CourtIcon size={32} />
                  </div>
                  <div className="court-title-section">
                    <h3 className="court-name">{court.name}</h3>
                    <div className="court-meta">
                      <span className="court-type">{formatCourtType(court.type)}</span>
                    </div>
                  </div>
                </div>

                <div className="court-content">
                  <div className="court-details">
                    <div className="court-detail">
                      <strong>Location:</strong>
                      <span>{court.location}</span>
                    </div>
                    {court.description && (
                      <div className="court-detail">
                        <strong>Description:</strong>
                        <span>{court.description}</span>
                      </div>
                    )}
                    <div className="court-detail">
                      <strong>Status:</strong>
                      <span className={`status-badge status-${court.status}`}>
                        {court.status.charAt(0).toUpperCase() + court.status.slice(1)}
                      </span>
                    </div>
                  </div>

                  <div className="court-availability-summary">
                    <div className="availability-stat">
                      <strong>Upcoming Bookings:</strong>
                      <span>{court.bookings.length}</span>
                    </div>
                    <div className="availability-stat">
                      <strong>Available Days:</strong>
                      <span>{court.availability.length}</span>
                    </div>
                  </div>

                  <div className="court-actions">
                    <Button
                      variant="primary"
                      onClick={() => handleViewAvailability(court)}
                      fullWidth
                    >
                      <Icons.calendar size={16} style={{ marginRight: '0.5rem' }} />
                      View Availability
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Availability Modal */}
      {selectedCourt && (
        <div className="availability-modal-overlay" onClick={handleCloseAvailability}>
          <div className="availability-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{selectedCourt.name} - Availability</h2>
              <button className="close-button" onClick={handleCloseAvailability}>
                <Icons.close size={24} />
              </button>
            </div>

            <div className="modal-content">
              <div className="court-info">
                <p><strong>Type:</strong> {formatCourtType(selectedCourt.type)}</p>
                <p><strong>Location:</strong> {selectedCourt.location}</p>
              </div>

              {selectedCourt.availability.length === 0 ? (
                <div className="empty-availability">
                  <p>No availability information available</p>
                </div>
              ) : (
                <div className="availability-list">
                  {selectedCourt.availability.map((dayAvailability) => (
                    <div key={dayAvailability.date} className="availability-day">
                      <div 
                        className={`day-header ${selectedDate === dayAvailability.date ? 'selected' : ''}`}
                        onClick={() => handleDateSelect(dayAvailability.date)}
                      >
                        <h3>{dayAvailability.dateFormatted}</h3>
                        <div className="day-stats">
                          <span className="available-count">
                            {dayAvailability.availableCount} available
                          </span>
                          <span className="booked-count">
                            {dayAvailability.bookedCount} booked
                          </span>
                        </div>
                      </div>

                      {selectedDate === dayAvailability.date && (
                        <div className="time-slots">
                          <h4>Time Slots:</h4>
                          <div className="slots-grid">
                            {dayAvailability.timeSlots.map((slot, index) => (
                              <div
                                key={index}
                                className={`time-slot ${slot.available ? 'available' : 'booked'}`}
                                title={slot.available ? 'Click to book this time slot' : 'Booked'}
                              >
                                <div className="slot-time">
                                  {formatTime(slot.time)} - {formatTime(slot.endTime)}
                                </div>
                                <div className="slot-status">
                                  {slot.available ? (
                                    <>
                                      <span className="status-available">Available</span>
                                      <Button
                                        variant="primary"
                                        size="sm"
                                        onClick={() => handleBookTimeSlot(slot, dayAvailability.date)}
                                        style={{ marginTop: '0.5rem', width: '100%' }}
                                      >
                                        Book Now
                                      </Button>
                                    </>
                                  ) : (
                                    <span className="status-booked">Booked</span>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {selectedCourt.bookings.length > 0 && (
                <div className="bookings-section">
                  <h3>Upcoming Bookings</h3>
                  <div className="bookings-list">
                    {selectedCourt.bookings.map((booking) => (
                      <div key={booking.id} className="booking-item">
                        <div className="booking-date">
                          {formatDate(booking.date)}
                        </div>
                        <div className="booking-time">
                          {formatTime(booking.startTime)} - {formatTime(booking.endTime)}
                        </div>
                        {booking.bookedBy && (
                          <div className="booking-by">
                            Booked by: {booking.bookedBy.name}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Booking Modal */}
      {showBookingModal && selectedCourt && (
        <div className="booking-modal-overlay" onClick={handleCloseBookingModal}>
          <div className="booking-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Book {selectedCourt.name}</h2>
              <button className="close-button" onClick={handleCloseBookingModal}>
                <Icons.close size={24} />
              </button>
            </div>

            <form onSubmit={handleSubmitBooking} className="booking-form">
              <div className="form-section">
                <h3>Booking Details</h3>
                <div className="form-group">
                  <label>Court:</label>
                  <p className="form-value">{selectedCourt.name} ({formatCourtType(selectedCourt.type)})</p>
                </div>
                <div className="form-group">
                  <label>Location:</label>
                  <p className="form-value">{selectedCourt.location}</p>
                </div>
                <div className="form-group">
                  <label>Date:</label>
                  <p className="form-value">{selectedDate ? formatDate(selectedDate) : formatDate(bookingDate)}</p>
                </div>
              </div>

              <div className="form-section">
                <h3>Time Selection</h3>
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="startTime">Start Time:</label>
                    <input
                      type="time"
                      id="startTime"
                      value={bookingStartTime}
                      onChange={(e) => setBookingStartTime(e.target.value)}
                      required
                      className="time-input"
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="endTime">End Time:</label>
                    <input
                      type="time"
                      id="endTime"
                      value={bookingEndTime}
                      onChange={(e) => setBookingEndTime(e.target.value)}
                      required
                      className="time-input"
                    />
                  </div>
                </div>
              </div>

              <div className="form-section">
                <h3>Your Information</h3>
                <div className="form-group">
                  <label>Name:</label>
                  <p className="form-value">
                    {userData ? `${userData.firstName || ''} ${userData.lastName || ''}`.trim() || userData.email : 'Loading...'}
                  </p>
                </div>
                <div className="form-group">
                  <label>GUC ID:</label>
                  <p className="form-value">
                    {userData?.idNumber || 'Will be automatically included'}
                  </p>
                </div>
              </div>

              {bookingMessage.text && (
                <div className={`form-message form-message-${bookingMessage.type}`}>
                  {bookingMessage.text}
                </div>
              )}

              <div className="modal-footer">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleCloseBookingModal}
                  disabled={booking}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={booking}
                >
                  {booking ? 'Booking...' : 'Confirm Booking'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CourtsPage;

