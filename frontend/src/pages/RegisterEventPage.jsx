import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, Input, Button } from '../components/ui';
import { registrationAPI, waitlistAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './RegisterEventPage.css';

const RegisterEventPage = () => {
  const { eventType, eventId } = useParams();
  const navigate = useNavigate();
  
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    idNumber: ''
  });

  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [loadingWaitlist, setLoadingWaitlist] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [eventDetails, setEventDetails] = useState(null);
  const [loadingEvent, setLoadingEvent] = useState(true);
  const [showWaitlistOption, setShowWaitlistOption] = useState(false);
  const [waitlistPosition, setWaitlistPosition] = useState(null);

  useEffect(() => {
    // Get user data from localStorage if available
    const userData = localStorage.getItem('userData');
    if (userData) {
      try {
        const user = JSON.parse(userData);
        setFormData(prev => ({
          ...prev,
          name: `${user.firstName || ''} ${user.lastName || ''}`.trim() || prev.name,
          email: user.email || prev.email,
          idNumber: user.idNumber || prev.idNumber
        }));
      } catch (e) {
        console.error('Error parsing user data:', e);
      }
    }

    // Fetch event details
    fetchEventDetails();
  }, [eventType, eventId]);

  const fetchEventDetails = async () => {
    try {
      setLoadingEvent(true);
      const response = await registrationAPI.getEventDetails(eventType, eventId);
      setEventDetails(response.event);
    } catch (err) {
      console.error('Error fetching event details:', err);
      setMessage({
        type: 'error',
        text: err.message || 'Failed to load event details'
      });
    } finally {
      setLoadingEvent(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    // Clear error for this field when user starts typing
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
    // Clear message when user makes changes
    if (message.text) {
      setMessage({ type: '', text: '' });
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Name is required';
    }

    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Please enter a valid email address';
    }

    if (!formData.idNumber.trim()) {
      newErrors.idNumber = 'Student/Staff ID is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      const response = await registrationAPI.registerForEvent(eventType, eventId, {
        name: formData.name.trim(),
        email: formData.email.trim(),
        idNumber: formData.idNumber.trim()
      });

      setMessage({
        type: 'success',
        text: response.message || 'Successfully registered for the event!'
      });

      // Reset form after successful registration
      setTimeout(() => {
        navigate(-1); // Go back to previous page
      }, 2000);

    } catch (error) {
      console.error('Error registering for event:', error);
      // Check if error indicates waitlist is available
      if (error.data?.waitlistAvailable || error.message?.includes('full capacity')) {
        setShowWaitlistOption(true);
        setMessage({
          type: 'info',
          text: 'This event is at full capacity. Would you like to join the waitlist?'
        });
      } else {
        setMessage({
          type: 'error',
          text: error.message || 'Failed to register for the event. Please try again.'
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleJoinWaitlist = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setLoadingWaitlist(true);
    setMessage({ type: '', text: '' });

    try {
      const response = await waitlistAPI.joinWaitlist(
        eventType,
        eventId,
        formData.name.trim(),
        formData.email.trim(),
        formData.idNumber.trim()
      );

      setWaitlistPosition(response.waitlist?.position);
      setMessage({
        type: 'success',
        text: `Successfully joined the waitlist! Your position is #${response.waitlist?.position || 'N/A'}. You'll be notified if a spot opens up.`
      });

      // Reset form after successful waitlist join
      setTimeout(() => {
        navigate(-1); // Go back to previous page
      }, 3000);

    } catch (error) {
      console.error('Error joining waitlist:', error);
      setMessage({
        type: 'error',
        text: error.message || 'Failed to join the waitlist. Please try again.'
      });
    } finally {
      setLoadingWaitlist(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loadingEvent) {
    return (
      <div className="register-event-page">
        <div className="loading-state">
          <p>Loading event details...</p>
        </div>
      </div>
    );
  }

  if (!eventDetails) {
    return (
      <div className="register-event-page">
        <div className="error-state">
          <p>Event not found</p>
          <Button onClick={() => navigate(-1)} variant="primary">Go Back</Button>
        </div>
      </div>
    );
  }

  const eventTypeLabel = eventType === 'workshop' ? 'Workshop' : eventType === 'trip' ? 'Trip' : 'Gym Session';
  const EventIcon = eventType === 'workshop' ? Icons.workshop : eventType === 'trip' ? Icons.trip : Icons.gym;

  return (
    <div className="register-event-page">
      <Card variant="default" padding="lg">
        <Card.Header>
          <div className="event-header-info">
            <div className="event-icon-wrapper">
              <EventIcon size={32} />
            </div>
            <div>
              <Card.Title>Register for {eventTypeLabel}</Card.Title>
              <Card.Description>{eventDetails.name}</Card.Description>
            </div>
          </div>
        </Card.Header>

        <Card.Content>
          <div className="event-summary">
            <div className="event-summary-item">
              <strong>Location:</strong>
              <span>{eventDetails.location || 'N/A'}</span>
            </div>
            <div className="event-summary-item">
              <strong>Start Date:</strong>
              <span>{formatDate(eventDetails.startDate)}</span>
            </div>
            <div className="event-summary-item">
              <strong>End Date:</strong>
              <span>{formatDate(eventDetails.endDate)}</span>
            </div>
            {eventDetails.price !== undefined && (
              <div className="event-summary-item">
                <strong>Price:</strong>
                <span>${eventDetails.price.toFixed(2)}</span>
              </div>
            )}
            {eventDetails.capacity !== undefined && (
              <div className="event-summary-item">
                <strong>Capacity:</strong>
                <span>{eventDetails.registeredCount || 0} / {eventDetails.capacity}</span>
              </div>
            )}
            {eventDetails.registrationDeadline && (
              <div className="event-summary-item">
                <strong>Registration Deadline:</strong>
                <span>{formatDate(eventDetails.registrationDeadline)}</span>
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="registration-form">
            <Input
              label="Full Name"
              name="name"
              value={formData.name}
              onChange={handleChange}
              error={errors.name}
              placeholder="Enter your full name"
              required
            />

            <Input
              label="Email"
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              error={errors.email}
              placeholder="Enter your email address"
              required
            />

            <Input
              label="Student/Staff ID"
              name="idNumber"
              value={formData.idNumber}
              onChange={handleChange}
              error={errors.idNumber}
              placeholder="Enter your student or staff ID"
              required
            />

            {message.text && (
              <div className={`form-message form-message-${message.type}`}>
                {message.text}
                {waitlistPosition && (
                  <div style={{ marginTop: '10px', fontWeight: 'bold' }}>
                    Your waitlist position: #{waitlistPosition}
                  </div>
                )}
              </div>
            )}

            <div className="form-actions">
              <Button
                type="button"
                variant="secondary"
                onClick={() => navigate(-1)}
                disabled={loading || loadingWaitlist}
              >
                Cancel
              </Button>
              {showWaitlistOption ? (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setShowWaitlistOption(false);
                      setMessage({ type: '', text: '' });
                    }}
                    disabled={loading || loadingWaitlist}
                  >
                    Try Register Again
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    onClick={handleJoinWaitlist}
                    loading={loadingWaitlist}
                    disabled={loading || loadingWaitlist}
                  >
                    Join Waitlist
                  </Button>
                </>
              ) : (
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={loading}
                  disabled={loading || loadingWaitlist}
                >
                  Register for {eventTypeLabel}
                </Button>
              )}
            </div>
          </form>
        </Card.Content>
      </Card>
    </div>
  );
};

export default RegisterEventPage;

