import React, { useState, useEffect } from 'react';
import { Card, Button, Modal, Input } from '../components/ui';
import { specialEventAPI, registrationAPI, qrCodeAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './SpecialEventsPage.css';

const SpecialEventsPage = () => {
  const [specialEvents, setSpecialEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [showRegistrationModal, setShowRegistrationModal] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);
  const [registrationFormData, setRegistrationFormData] = useState({
    name: '',
    email: '',
    idNumber: ''
  });
  const [registrationErrors, setRegistrationErrors] = useState({});
  const [registering, setRegistering] = useState(false);
  const [registrationMessage, setRegistrationMessage] = useState({ type: '', text: '' });
  const [qrCode, setQrCode] = useState(null);
  const [ticketInfo, setTicketInfo] = useState(null);
  const [loadingQR, setLoadingQR] = useState(false);

  useEffect(() => {
    fetchSpecialEvents();
    
    // Pre-fill form with user data from localStorage
    const userData = localStorage.getItem('userData');
    if (userData) {
      try {
        const user = JSON.parse(userData);
        setRegistrationFormData({
          name: `${user.firstName || ''} ${user.lastName || ''}`.trim() || '',
          email: user.email || '',
          idNumber: user.idNumber || ''
        });
      } catch (e) {
        console.error('Error parsing user data:', e);
      }
    }
  }, []);

  const fetchSpecialEvents = async () => {
    try {
      setLoading(true);
      const response = await specialEventAPI.getAll();
      if (response.success) {
        setSpecialEvents(response.specialEvents || []);
      } else {
        setError('Failed to fetch special events');
      }
    } catch (err) {
      console.error('Error fetching special events:', err);
      setError(err.message || 'Failed to fetch special events');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = (event) => {
    setSelectedEvent(event);
    setShowRegistrationModal(true);
    setRegistrationMessage({ type: '', text: '' });
  };

  const validateRegistrationForm = () => {
    const newErrors = {};
    if (!registrationFormData.name.trim()) {
      newErrors.name = 'Name is required';
    }
    if (!registrationFormData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(registrationFormData.email)) {
      newErrors.email = 'Invalid email format';
    }
    if (!registrationFormData.idNumber.trim()) {
      newErrors.idNumber = 'ID Number is required';
    }
    setRegistrationErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleRegistrationSubmit = async (e) => {
    e.preventDefault();
    if (!validateRegistrationForm() || !selectedEvent) return;

    setRegistering(true);
    setRegistrationMessage({ type: '', text: '' });

    try {
      const response = await registrationAPI.registerForEvent(
        'specialEvent',
        selectedEvent.id,
        {
          name: registrationFormData.name.trim(),
          email: registrationFormData.email.trim(),
          idNumber: registrationFormData.idNumber.trim()
        }
      );

      setRegistrationMessage({
        type: 'success',
        text: response.message || 'Successfully registered for the Special Event!'
      });

      // Close modal and refresh events after 2 seconds
      setTimeout(() => {
        setShowRegistrationModal(false);
        fetchSpecialEvents();
      }, 2000);

    } catch (error) {
      console.error('Error registering for special event:', error);
      setRegistrationMessage({
        type: 'error',
        text: error.message || 'Failed to register for the event. Please try again.'
      });
    } finally {
      setRegistering(false);
    }
  };

  const handleDownloadQR = async (event) => {
    try {
      setLoadingQR(true);
      // First, get user's registration for this event
      const registrationsResponse = await registrationAPI.getMyRegistrations();
      const userRegistration = registrationsResponse.registrations?.all?.find(
        reg => reg.type === 'specialEvent' && reg.id === event.id
      );

      if (!userRegistration || !userRegistration.registrationId) {
        alert('Registration not found. Please register for this event first.');
        return;
      }

      const qrResponse = await qrCodeAPI.generateSpecialEventTicketQRCode(
        event.id,
        userRegistration.registrationId
      );

      setQrCode(qrResponse.qrCode);
      setTicketInfo(qrResponse.ticketInfo);
      setSelectedEvent(event);
      setShowQRModal(true);
    } catch (err) {
      console.error('Error generating QR code:', err);
      alert(err.message || 'Failed to generate QR code');
    } finally {
      setLoadingQR(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });
  };

  const formatDateTime = (dateString, timeString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    const formattedDate = date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });
    return timeString ? `${formattedDate} at ${timeString}` : formattedDate;
  };

  if (loading) {
    return (
      <div className="special-events-page">
        <Card>
          <Card.Content>
            <p>Loading special events...</p>
          </Card.Content>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="special-events-page">
        <Card>
          <Card.Content>
            <p className="error-message">{error}</p>
            <Button onClick={fetchSpecialEvents}>Retry</Button>
          </Card.Content>
        </Card>
      </div>
    );
  }

  return (
    <div className="special-events-page">
      <div className="page-header">
        <h1>Special Events</h1>
        <p className="page-subtitle">Exclusive campus events like concerts and theater shows</p>
      </div>

      {specialEvents.length === 0 ? (
        <Card>
          <Card.Content>
            <p className="empty-state">No special events available at the moment.</p>
          </Card.Content>
        </Card>
      ) : (
        <div className="events-grid">
          {specialEvents.map((event) => (
            <Card key={event.id} className="event-card">
              <Card.Header>
                <Card.Title>{event.name}</Card.Title>
                <Card.Description>{event.type}</Card.Description>
              </Card.Header>
              <Card.Content>
                <div className="event-details">
                  <div className="detail-row">
                    <span className="detail-label">Date & Time:</span>
                    <span className="detail-value">{formatDateTime(event.date, event.time)}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Location:</span>
                    <span className="detail-value">{event.location}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Registration Deadline:</span>
                    <span className="detail-value">{formatDateTime(event.registrationDeadline, '')}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Capacity:</span>
                    <span className="detail-value">
                      {event.remainingCapacity} spots remaining ({event.registeredCount} / {event.capacity})
                    </span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Status:</span>
                    <span className={`status-badge status-${event.status}`}>
                      {event.isFull ? 'Full' : event.status}
                    </span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Description:</span>
                    <span className="detail-value description-text">{event.description}</span>
                  </div>
                </div>

                <div className="event-actions">
                  {event.isRegistered ? (
                    <>
                      <Button
                        variant="success"
                        size="sm"
                        onClick={() => handleDownloadQR(event)}
                        loading={loadingQR}
                        disabled={loadingQR}
                      >
                        <Icons.download size={16} style={{ marginRight: '0.25rem' }} />
                        Download QR Ticket
                      </Button>
                      <span className="registered-badge">Registered</span>
                    </>
                  ) : (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => handleRegister(event)}
                      disabled={!event.canRegister || event.isFull}
                    >
                      {event.isFull ? 'Full' : 'Register'}
                    </Button>
                  )}
                </div>
              </Card.Content>
            </Card>
          ))}
        </div>
      )}

      {/* Registration Modal */}
      <Modal
        isOpen={showRegistrationModal}
        onClose={() => {
          setShowRegistrationModal(false);
          setSelectedEvent(null);
          setRegistrationMessage({ type: '', text: '' });
        }}
        title="Register for Special Event"
      >
        {selectedEvent && (
          <form onSubmit={handleRegistrationSubmit}>
            <div className="modal-content">
              <p className="event-name">{selectedEvent.name}</p>
              <p className="event-datetime">
                {formatDateTime(selectedEvent.date, selectedEvent.time)} at {selectedEvent.location}
              </p>

              <Input
                label="Name"
                name="name"
                value={registrationFormData.name}
                onChange={(e) => setRegistrationFormData(prev => ({ ...prev, name: e.target.value }))}
                error={registrationErrors.name}
                required
              />

              <Input
                label="Email"
                name="email"
                type="email"
                value={registrationFormData.email}
                onChange={(e) => setRegistrationFormData(prev => ({ ...prev, email: e.target.value }))}
                error={registrationErrors.email}
                required
              />

              <Input
                label="ID Number"
                name="idNumber"
                value={registrationFormData.idNumber}
                onChange={(e) => setRegistrationFormData(prev => ({ ...prev, idNumber: e.target.value }))}
                error={registrationErrors.idNumber}
                required
              />

              {registrationMessage.text && (
                <div className={`form-message form-message-${registrationMessage.type}`}>
                  {registrationMessage.text}
                </div>
              )}

              <div className="modal-actions">
                <Button
                  type="submit"
                  variant="primary"
                  loading={registering}
                  disabled={registering}
                >
                  Register
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setShowRegistrationModal(false);
                    setSelectedEvent(null);
                    setRegistrationMessage({ type: '', text: '' });
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      {/* QR Code Modal */}
      <Modal
        isOpen={showQRModal}
        onClose={() => {
          setShowQRModal(false);
          setQrCode(null);
          setTicketInfo(null);
        }}
        title="Your Event Ticket"
      >
        {qrCode && ticketInfo && selectedEvent && (
          <div className="qr-modal-content">
            <div className="ticket-info">
              <h3>{ticketInfo.eventName}</h3>
              <p><strong>Date:</strong> {formatDate(ticketInfo.eventDate)}</p>
              <p><strong>Time:</strong> {ticketInfo.eventTime}</p>
              <p><strong>Location:</strong> {ticketInfo.location}</p>
              <p><strong>Name:</strong> {ticketInfo.userName}</p>
              <p><strong>Registration ID:</strong> {ticketInfo.registrationId}</p>
            </div>
            <div className="qr-code-container">
              <img src={qrCode} alt="QR Code Ticket" className="qr-code-image" />
            </div>
            <div className="modal-actions">
              <Button
                variant="primary"
                onClick={() => {
                  const link = document.createElement('a');
                  link.href = qrCode;
                  link.download = `${ticketInfo.eventName.replace(/[^a-z0-9]/gi, '_')}_Ticket.png`;
                  link.click();
                }}
              >
                <Icons.download size={16} style={{ marginRight: '0.25rem' }} />
                Download QR Code
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setShowQRModal(false);
                  setQrCode(null);
                  setTicketInfo(null);
                }}
              >
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default SpecialEventsPage;
