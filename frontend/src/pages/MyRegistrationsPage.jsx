import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Button, Select } from '../components/ui';
import PaymentModal from '../components/PaymentModal';
import { registrationAPI, paymentAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './MyRegistrationsPage.css';

const MyRegistrationsPage = () => {
  const navigate = useNavigate();
  const [registrations, setRegistrations] = useState({ upcoming: [], past: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all'); // 'all', 'upcoming', 'past'
  const [selectedRegistration, setSelectedRegistration] = useState(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentStatuses, setPaymentStatuses] = useState({}); // { registrationId: { paymentStatus, amount, walletBalance } }

  useEffect(() => {
    fetchRegistrations();
  }, []);

  useEffect(() => {
    // Fetch payment statuses for all registrations
    if (registrations.upcoming.length > 0 || registrations.past.length > 0) {
      fetchAllPaymentStatuses();
    }
  }, [registrations]);

  const fetchRegistrations = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await registrationAPI.getMyRegistrations();
      if (response.success) {
        setRegistrations({
          upcoming: response.registrations.upcoming || [],
          past: response.registrations.past || []
        });
      } else {
        setError(response.message || 'Failed to fetch registrations');
      }
    } catch (err) {
      console.error('Error fetching registrations:', err);
      setError(err.message || 'Server error fetching registrations');
    } finally {
      setLoading(false);
    }
  };

  const fetchAllPaymentStatuses = async () => {
    const allRegistrations = [...registrations.upcoming, ...registrations.past];
    const statusPromises = allRegistrations.map(async (reg) => {
      try {
        const response = await paymentAPI.getPaymentStatus(reg.registrationId);
        if (response.success) {
          return {
            registrationId: reg.registrationId,
            ...response
          };
        }
      } catch (err) {
        console.error(`Error fetching payment status for ${reg.registrationId}:`, err);
      }
      return null;
    });

    const statuses = await Promise.all(statusPromises);
    const statusMap = {};
    statuses.forEach(status => {
      if (status) {
        statusMap[status.registrationId] = status;
      }
    });
    setPaymentStatuses(statusMap);
  };

  const handlePaymentClick = (registration) => {
    setSelectedRegistration(registration);
    setShowPaymentModal(true);
  };

  const handlePaymentSuccess = () => {
    // Refresh registrations and payment statuses
    fetchRegistrations();
    setTimeout(() => {
      fetchAllPaymentStatuses();
    }, 1000);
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

  const getEventTypeIcon = (type) => {
    const iconMap = {
      'workshop': Icons.workshop,
      'trip': Icons.trip
    };
    return iconMap[type] || Icons.calendar;
  };

  const getEventTypeLabel = (type) => {
    return type === 'workshop' ? 'Workshop' : 'Trip';
  };

  const getStatusBadge = (status) => {
    const statusMap = {
      'upcoming': { label: 'Upcoming', class: 'status-upcoming' },
      'ongoing': { label: 'Ongoing', class: 'status-ongoing' },
      'past': { label: 'Past', class: 'status-past' }
    };
    const statusInfo = statusMap[status] || { label: status, class: 'status-default' };
    return <span className={`status-badge ${statusInfo.class}`}>{statusInfo.label}</span>;
  };

  const getPaymentStatusBadge = (paymentStatus) => {
    const statusMap = {
      'paid': { label: 'Paid', class: 'payment-status-paid' },
      'pending': { label: 'Payment Pending', class: 'payment-status-pending' },
      'refunded': { label: 'Refunded', class: 'payment-status-refunded' },
      'not_required': { label: 'Free', class: 'payment-status-free' }
    };
    const statusInfo = statusMap[paymentStatus] || { label: paymentStatus, class: 'payment-status-default' };
    return <span className={`payment-status-badge ${statusInfo.class}`}>{statusInfo.label}</span>;
  };

  const renderEventCard = (registration) => {
    const EventIcon = getEventTypeIcon(registration.type);

    return (
      <Card key={registration.registrationId} variant="default" padding="lg" className="registration-card">
        <div className="event-header">
          <div className="event-icon-wrapper">
            <EventIcon size={32} />
          </div>
          <div className="event-title-section">
            <h3 className="event-name">{registration.name}</h3>
            <div className="event-meta">
              <span className="event-type">{getEventTypeLabel(registration.type)}</span>
              {getStatusBadge(registration.eventStatus)}
            </div>
          </div>
        </div>

        <div className="event-content">
          {registration.description && (
            <div className="event-field">
              <strong>Description:</strong>
              <p>{registration.description}</p>
            </div>
          )}

          <div className="event-details-grid">
            <div className="event-detail">
              <strong>Start Date:</strong>
              <span>{formatDate(registration.startDate)}</span>
            </div>
            <div className="event-detail">
              <strong>End Date:</strong>
              <span>{formatDate(registration.endDate)}</span>
            </div>

            {registration.location && (
              <div className="event-detail">
                <strong>Location:</strong>
                <span>{registration.location}</span>
              </div>
            )}

            {registration.price !== undefined && (
              <div className="event-detail">
                <strong>Price:</strong>
                <span>${registration.price.toFixed(2)}</span>
              </div>
            )}

            {registration.capacity !== undefined && (
              <div className="event-detail">
                <strong>Capacity:</strong>
                <span>{registration.registeredCount || 0} / {registration.capacity}</span>
              </div>
            )}

            <div className="event-detail">
              <strong>Registered On:</strong>
              <span>{formatDate(registration.registrationDate)}</span>
            </div>
          </div>

          {/* Payment Status */}
          {registration.price !== undefined && registration.price > 0 && (
            <div className="payment-section">
              <div className="payment-info">
                <strong>Payment Status:</strong>
                {getPaymentStatusBadge(registration.paymentStatus || 'pending')}
                {registration.paymentStatus === 'paid' && paymentStatuses[registration.registrationId]?.payment && (
                  <span className="payment-details">
                    (Transaction: {paymentStatuses[registration.registrationId].payment.transactionId})
                  </span>
                )}
              </div>
              {registration.paymentStatus !== 'paid' && (
                <Button
                  variant="primary"
                  onClick={() => handlePaymentClick(registration)}
                  fullWidth
                  style={{ marginTop: '0.5rem' }}
                >
                  <Icons.creditCard size={16} style={{ marginRight: '0.5rem' }} />
                  Pay ${registration.price.toFixed(2)}
                </Button>
              )}
            </div>
          )}
        </div>
      </Card>
    );
  };

  const getFilteredRegistrations = () => {
    if (filter === 'upcoming') {
      return registrations.upcoming;
    } else if (filter === 'past') {
      return registrations.past;
    } else {
      return [...registrations.upcoming, ...registrations.past];
    }
  };

  const filteredRegistrations = getFilteredRegistrations();
  const totalCount = registrations.upcoming.length + registrations.past.length;

  if (loading) {
    return (
      <div className="my-registrations-page">
        <div className="loading-state">
          <p>Loading your registrations...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="my-registrations-page">
        <div className="error-state">
          <p>{error}</p>
          <Button onClick={fetchRegistrations} variant="primary">Retry</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="my-registrations-page">
      <div className="page-header">
        <h1>My Registered Events</h1>
        <p>View all your registered workshops and trips - upcoming and past</p>
      </div>

      <div className="registrations-stats">
        <div className="stat-card">
          <Icons.calendar size={24} />
          <div>
            <strong>{totalCount}</strong>
            <span>Total Registrations</span>
          </div>
        </div>
        <div className="stat-card">
          <Icons.calendar size={24} />
          <div>
            <strong>{registrations.upcoming.length}</strong>
            <span>Upcoming</span>
          </div>
        </div>
        <div className="stat-card">
          <Icons.calendar size={24} />
          <div>
            <strong>{registrations.past.length}</strong>
            <span>Past</span>
          </div>
        </div>
      </div>

      <div className="filters-section">
        <Select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          options={[
            { value: 'all', label: 'All Events' },
            { value: 'upcoming', label: 'Upcoming Only' },
            { value: 'past', label: 'Past Only' }
          ]}
        />
      </div>

      {filteredRegistrations.length === 0 ? (
        <div className="empty-state">
          <Icons.calendar size={64} />
          <p>
            {filter === 'all' 
              ? 'You have not registered for any events yet'
              : filter === 'upcoming'
              ? 'You have no upcoming registered events'
              : 'You have no past registered events'}
          </p>
          <Button 
            variant="primary" 
            onClick={() => {
              const userRole = localStorage.getItem('userRole');
              const basePath = userRole === 'student' ? '/student' 
                : userRole === 'staff' ? '/staff'
                : userRole === 'ta' ? '/ta'
                : userRole === 'professor' ? '/professor'
                : '/student';
              navigate(`${basePath}/events`);
            }}
            style={{ marginTop: '1rem' }}
          >
            Browse Events
          </Button>
        </div>
      ) : (
        <div className="registrations-grid">
          {filteredRegistrations.map(registration => renderEventCard(registration))}
        </div>
      )}

      {/* Payment Modal */}
      {selectedRegistration && (
        <PaymentModal
          isOpen={showPaymentModal}
          onClose={() => {
            setShowPaymentModal(false);
            setSelectedRegistration(null);
          }}
          registrationId={selectedRegistration.registrationId}
          eventName={selectedRegistration.name}
          amount={selectedRegistration.price || 0}
          onPaymentSuccess={handlePaymentSuccess}
        />
      )}
    </div>
  );
};

export default MyRegistrationsPage;

