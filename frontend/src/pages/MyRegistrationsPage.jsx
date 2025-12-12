import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Card, Button, Select } from '../components/ui';
import PaymentModal from '../components/PaymentModal';
import RegistrationsCalendar from '../components/RegistrationsCalendar';
import { registrationAPI, paymentAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './MyRegistrationsPage.css';

const MyRegistrationsPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [registrations, setRegistrations] = useState({ upcoming: [], past: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all'); // 'all', 'upcoming', 'past'
  const [view, setView] = useState('list'); // 'list' or 'calendar'
  const [selectedRegistration, setSelectedRegistration] = useState(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentStatuses, setPaymentStatuses] = useState({}); // { registrationId: { paymentStatus, amount, walletBalance } }
  const [cancellingId, setCancellingId] = useState(null);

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
        setError(response.message || t('common.error'));
      }
    } catch (err) {
      console.error('Error fetching registrations:', err);
      setError(err.message || t('common.somethingWentWrong'));
    } finally {
      setLoading(false);
    }
  };

  const fetchAllPaymentStatuses = useCallback(async () => {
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
  }, [registrations]);

  useEffect(() => {
    fetchRegistrations();
  }, []);

  useEffect(() => {
    // Fetch payment statuses for all registrations
    if (registrations.upcoming.length > 0 || registrations.past.length > 0) {
      fetchAllPaymentStatuses();
    }
  }, [registrations, fetchAllPaymentStatuses]);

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

  const handleCancelRegistration = async (registration) => {
    if (!window.confirm(`${t('registrations.confirmCancel')} "${registration.name}"? ${registration.paymentStatus === 'paid' ? t('wallet.refunded') + '.' : ''}`)) {
      return;
    }

    try {
      setCancellingId(registration.registrationId);
      const response = await registrationAPI.cancelRegistration(registration.registrationId);
      
      if (response.success) {
        alert(`Registration cancelled successfully.${response.refundedToWallet ? ` $${response.refundAmount.toFixed(2)} has been refunded to your wallet.` : ''}`);
        // Refresh registrations
        fetchRegistrations();
        setTimeout(() => {
          fetchAllPaymentStatuses();
        }, 1000);
      } else {
        alert(response.message || 'Failed to cancel registration');
      }
    } catch (err) {
      console.error('Error cancelling registration:', err);
      alert(err.message || 'Server error cancelling registration');
    } finally {
      setCancellingId(null);
    }
  };

  const canCancelRegistration = (registration) => {
    // Can only cancel if:
    // 1. Registration is not already cancelled
    // 2. Event is upcoming (not past)
    // 3. For Special Events: must be at least 48 hours before event
    // 4. For other events: can cancel anytime before event starts
    
    if (registration.registrationStatus === 'cancelled') {
      return false;
    }

    if (registration.eventStatus === 'past') {
      return false;
    }

    const eventStartDate = new Date(registration.startDate);
    const now = new Date();

    if (eventStartDate <= now) {
      return false;
    }

    // For Special Events, require 48 hours notice
    if (registration.type === 'specialEvent') {
      const hoursUntilEvent = (eventStartDate - now) / (1000 * 60 * 60);
      return hoursUntilEvent >= 48;
    }

    // For other events, allow cancellation anytime before event starts
    return true;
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
      'trip': Icons.trip,
      'specialEvent': Icons.calendar,
      'gymSession': Icons.gym
    };
    return iconMap[type] || Icons.calendar;
  };

  const getEventTypeLabel = (type) => {
    const labelMap = {
      'workshop': 'Workshop',
      'trip': 'Trip',
      'specialEvent': 'Special Event',
      'gymSession': 'Gym Session'
    };
    return labelMap[type] || type;
  };

  const getStatusBadge = (status) => {
    const statusMap = {
      'upcoming': { label: t('registrations.upcoming'), class: 'status-upcoming' },
      'ongoing': { label: t('common.ongoing'), class: 'status-ongoing' },
      'past': { label: t('registrations.past'), class: 'status-past' }
    };
    const statusInfo = statusMap[status] || { label: status, class: 'status-default' };
    return <span className={`status-badge ${statusInfo.class}`}>{statusInfo.label}</span>;
  };

  const getPaymentStatusBadge = (paymentStatus) => {
    const statusMap = {
      'paid': { label: t('registrations.paid'), class: 'payment-status-paid' },
      'pending': { label: t('registrations.pending'), class: 'payment-status-pending' },
      'refunded': { label: t('registrations.refunded'), class: 'payment-status-refunded' },
      'not_required': { label: t('events.free'), class: 'payment-status-free' }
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
              <strong>{t('common.description')}:</strong>
              <p>{registration.description}</p>
            </div>
          )}

          <div className="event-details-grid">
            <div className="event-detail">
              <strong>{t('common.startDate')}:</strong>
              <span>{formatDate(registration.startDate)}</span>
            </div>
            <div className="event-detail">
              <strong>{t('common.endDate')}:</strong>
              <span>{formatDate(registration.endDate)}</span>
            </div>

            {registration.location && (
              <div className="event-detail">
                <strong>{t('common.location')}:</strong>
                <span>{registration.location}</span>
              </div>
            )}

            {registration.price !== undefined && (
              <div className="event-detail">
                <strong>{t('common.price')}:</strong>
                <span>${registration.price.toFixed(2)}</span>
              </div>
            )}

            {registration.capacity !== undefined && (
              <div className="event-detail">
                <strong>{t('common.capacity')}:</strong>
                <span>{registration.registeredCount || 0} / {registration.capacity}</span>
              </div>
            )}

            <div className="event-detail">
              <strong>{t('registrations.registeredOn')}:</strong>
              <span>{formatDate(registration.registrationDate)}</span>
            </div>
          </div>

          {/* Payment Status */}
          {registration.price !== undefined && registration.price > 0 && (
            <div className="payment-section">
              <div className="payment-info">
                <strong>{t('registrations.paymentStatus')}:</strong>
                {getPaymentStatusBadge(registration.paymentStatus || 'pending')}
                {registration.paymentStatus === 'paid' && paymentStatuses[registration.registrationId]?.payment && (
                  <span className="payment-details">
                    ({t('common.transaction')}: {paymentStatuses[registration.registrationId].payment.transactionId})
                  </span>
                )}
              </div>
              {registration.paymentStatus !== 'paid' && (
                <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                  <Button
                    variant="primary"
                    onClick={() => handlePaymentClick(registration)}
                    style={{ flex: 1 }}
                  >
                    <Icons.creditCard size={16} style={{ marginRight: '0.5rem' }} />
                    {t('registrations.pay')} ${registration.price.toFixed(2)}
                  </Button>
                  {canCancelRegistration(registration) && (
                    <Button
                      variant="danger"
                      onClick={() => handleCancelRegistration(registration)}
                      disabled={cancellingId === registration.registrationId}
                      style={{ flex: 1 }}
                    >
                      {cancellingId === registration.registrationId ? (
                        <>
                          <Icons.warning size={16} style={{ marginRight: '0.5rem' }} />
                          {t('common.cancelling')}
                        </>
                      ) : (
                        <>
                          <Icons.close size={16} style={{ marginRight: '0.5rem' }} />
                          {t('common.cancel')}
                        </>
                      )}
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Cancel Button for paid or free events */}
          {canCancelRegistration(registration) && registration.paymentStatus === 'paid' && (
            <div className="cancel-section" style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #e0e0e0' }}>
              <Button
                variant="danger"
                onClick={() => handleCancelRegistration(registration)}
                disabled={cancellingId === registration.registrationId}
                fullWidth
              >
                {cancellingId === registration.registrationId ? (
                  <>
                    <Icons.warning size={16} style={{ marginRight: '0.5rem' }} />
                    Cancelling...
                  </>
                ) : (
                  <>
                    <Icons.close size={16} style={{ marginRight: '0.5rem' }} />
                    Cancel Registration
                  </>
                )}
              </Button>
              <p style={{ fontSize: '0.875rem', color: '#666', marginTop: '0.5rem', textAlign: 'center' }}>
                Refund will be added to your wallet
              </p>
            </div>
          )}

          {/* Cancel Button for free events */}
          {canCancelRegistration(registration) && (registration.price === 0 || registration.price === undefined) && (
            <div className="cancel-section" style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #e0e0e0' }}>
              <Button
                variant="danger"
                onClick={() => handleCancelRegistration(registration)}
                disabled={cancellingId === registration.registrationId}
                fullWidth
              >
                {cancellingId === registration.registrationId ? (
                  <>
                    <Icons.warning size={16} style={{ marginRight: '0.5rem' }} />
                    {t('common.cancelling')}
                  </>
                ) : (
                  <>
                    <Icons.close size={16} style={{ marginRight: '0.5rem' }} />
                    {t('registrations.cancelRegistration')}
                  </>
                )}
              </Button>
              <p style={{ fontSize: '0.875rem', color: '#666', marginTop: '0.5rem', textAlign: 'center' }}>
                {t('registrations.freeEventNoRefund')}
              </p>
            </div>
          )}

          {/* Cancelled Status */}
          {registration.registrationStatus === 'cancelled' && (
            <div className="cancelled-badge" style={{ marginTop: '1rem', padding: '0.75rem', backgroundColor: '#fff3cd', borderRadius: '4px', textAlign: 'center' }}>
              <strong style={{ color: '#856404' }}>{t('registrations.cancelled')}</strong>
              {registration.paymentStatus === 'refunded' && (
                <p style={{ fontSize: '0.875rem', color: '#856404', marginTop: '0.25rem' }}>
                  {t('registrations.refundedToWallet')}
                </p>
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
          <p>{t('common.loading')}</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="my-registrations-page">
        <div className="error-state">
          <p>{error}</p>
          <Button onClick={fetchRegistrations} variant="primary">{t('common.retry')}</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="my-registrations-page">
      <div className="page-header">
        <h1>{t('registrations.title')}</h1>
        <p>{t('registrations.subtitle')}</p>
      </div>

      <div className="registrations-stats">
        <div className="stat-card">
          <Icons.calendar size={24} />
          <div>
            <strong>{totalCount}</strong>
            <span>{t('registrations.total')}</span>
          </div>
        </div>
        <div className="stat-card">
          <Icons.calendar size={24} />
          <div>
            <strong>{registrations.upcoming.length}</strong>
            <span>{t('registrations.upcoming')}</span>
          </div>
        </div>
        <div className="stat-card">
          <Icons.calendar size={24} />
          <div>
            <strong>{registrations.past.length}</strong>
            <span>{t('registrations.past')}</span>
          </div>
        </div>
      </div>

      <div className="filters-section">
        <Select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          options={[
            { value: 'all', label: t('registrations.all') },
            { value: 'upcoming', label: t('registrations.upcoming') },
            { value: 'past', label: t('registrations.past') }
          ]}
        />
        <div className="view-toggle">
          <Button
            variant={view === 'list' ? 'primary' : 'secondary'}
            onClick={() => setView('list')}
          >
            <Icons.list size={16} /> {t('common.list')}
          </Button>
          <Button
            variant={view === 'calendar' ? 'primary' : 'secondary'}
            onClick={() => setView('calendar')}
          >
            <Icons.calendar size={16} /> {t('common.calendar')}
          </Button>
        </div>
      </div>

      {filteredRegistrations.length === 0 ? (
        <div className="empty-state">
          <Icons.calendar size={64} />
          <p>
            {filter === 'all' 
              ? t('registrations.noRegistrations')
              : filter === 'upcoming'
              ? t('registrations.noUpcoming')
              : t('registrations.noPast')}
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
            {t('common.browseEvents')}
          </Button>
        </div>
      ) : view === 'list' ? (
        <div className="registrations-grid">
          {filteredRegistrations.map(registration => renderEventCard(registration))}
        </div>
      ) : (
        <RegistrationsCalendar registrations={filteredRegistrations} />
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
          eventType={selectedRegistration.type}
          eventId={selectedRegistration.id}
          amount={selectedRegistration.price || 0}
          onPaymentSuccess={handlePaymentSuccess}
        />
      )}
    </div>
  );
};

export default MyRegistrationsPage;

