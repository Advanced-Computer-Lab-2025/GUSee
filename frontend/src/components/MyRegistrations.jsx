import React, { useState, useEffect } from 'react';
import { Icons, Icon } from '../utils/icons';
import ConfirmationModal from './ConfirmationModal';
import Toast from './Toast';
import './MyRegistrations.css';

const MyRegistrations = () => {
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [walletBalance, setWalletBalance] = useState(0);
  const [eventDetails, setEventDetails] = useState({}); // Cache event details
  
  // Modal and Toast states
  const [confirmationModal, setConfirmationModal] = useState({
    isOpen: false,
    title: '',
    message: '',
    details: null,
    type: 'warning',
    onConfirm: null
  });
  const [toast, setToast] = useState({
    isVisible: false,
    message: '',
    type: 'info'
  });

  const API_ROOT = (import.meta.env.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");

  const getAuthHeaders = () => {
    const sessionId = localStorage.getItem("sessionId") || "";
    return {
      "Content-Type": "application/json",
      Authorization: `Session ${sessionId}`,
      "x-session-id": sessionId,
      "session-id": sessionId,
    };
  };

  // Fetch event details to get start date - Made optional to avoid 404 errors
  const fetchEventDetails = async (kind, eventId) => {
    const cacheKey = `${kind}_${eventId}`;
    if (eventDetails[cacheKey]) {
      return eventDetails[cacheKey];
    }

    // Skip fetching if we don't have proper endpoints - use registration data instead
    // Individual event endpoints don't exist, so we'll use the registration's eventName
    return null;
  };

  // Load registrations
  const loadRegistrations = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_ROOT}/api/secure/registrations/mine`, {
        method: 'GET',
        headers: getAuthHeaders(),
        credentials: 'include'
      });

      if (!response.ok) {
        throw new Error('Failed to load registrations');
      }

      const data = await response.json();
      const regs = data.registrations || [];
      
      // Backend now includes eventStartDate and eventLocation
      const regsWithDetails = regs.map(reg => ({
        ...reg,
        eventName: reg.eventName || `Event ${reg.eventId}`,
        eventStartDate: reg.eventStartDate || null,
        eventLocation: reg.eventLocation || null
      }));
      
      setRegistrations(regsWithDetails);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Load wallet balance
  const loadWalletBalance = async () => {
    try {
      const response = await fetch(`${API_ROOT}/api/secure/registrations/wallet`, {
        method: 'GET',
        headers: getAuthHeaders(),
        credentials: 'include'
      });

      if (response.ok) {
        const data = await response.json();
        setWalletBalance(data.balance || 0);
      }
    } catch (err) {
      console.error('Failed to load wallet balance:', err);
    }
  };

  // Show toast notification
  const showToast = (message, type = 'info') => {
    setToast({ isVisible: true, message, type });
  };

  // Cancel/Unregister from event
  const handleCancelRegistration = async (registrationId, eventName, startDate, kind) => {
    if (!startDate) {
      // Show warning toast and confirmation modal
      showToast('Unable to determine event date. You can still try to cancel, but refund eligibility may vary.', 'warning');
      
      setConfirmationModal({
        isOpen: true,
        title: 'Continue with Cancellation?',
        message: `The event date for "${eventName}" could not be determined.`,
        details: ['You can still proceed with cancellation', 'Refund eligibility may vary', 'This action cannot be undone'],
        type: 'warning',
        onConfirm: () => proceedWithCancellation(registrationId, eventName)
      });
      return;
    } else {
      // Check if cancellation is allowed (2 weeks before event)
      const eventDate = new Date(startDate);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      // Calculate days until event
      const daysUntilEvent = Math.ceil((eventDate - today) / (1000 * 60 * 60 * 24));
      
      // Can only cancel if there are at least 14 days (2 weeks) remaining
      if (daysUntilEvent < 14) {
        if (daysUntilEvent < 0) {
          showToast('This event has already passed. Cancellation is not possible.', 'error');
        } else {
          showToast(`Cancellation period has ended. The event is in ${daysUntilEvent} day(s). Cancellation can only be accepted if there are still 2 weeks (14 days) before the event.`, 'error');
        }
        return;
      }
    }

    // Show confirmation modal
    setConfirmationModal({
      isOpen: true,
      title: 'Cancel Registration?',
      message: `Are you sure you want to cancel your registration for "${eventName}"?`,
      details: [
        'Cancel your registration',
        'Process a refund if eligible',
        'Update your wallet balance'
      ],
      type: 'warning',
      confirmText: 'Yes, Cancel',
      onConfirm: () => proceedWithCancellation(registrationId, eventName)
    });
  };

  // Proceed with cancellation after confirmation
  const proceedWithCancellation = async (registrationId, eventName) => {
    try {
      setLoading(true);
      const response = await fetch(`${API_ROOT}/api/secure/registrations/cancel/${registrationId}`, {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include'
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || data.error || 'Failed to cancel registration');
      }

      const walletMsg = data.walletBalance !== undefined 
        ? ` Your wallet balance: EGP ${data.walletBalance.toFixed(2)}`
        : '';
      
      showToast(`${data.message || 'Registration cancelled successfully'}${walletMsg}`, 'success');
      
      // Reload both registrations and wallet balance
      await loadRegistrations();
      await loadWalletBalance();
      
      // Trigger wallet update event for dashboard header to refresh top-right wallet icon
      // Include the balance from the response if available, otherwise dashboards will refresh
      const balanceToDispatch = data.walletBalance !== undefined 
        ? data.walletBalance 
        : walletBalance;
      
      window.dispatchEvent(new CustomEvent('walletUpdated', { 
        detail: { balance: balanceToDispatch } 
      }));
    } catch (err) {
      console.error('Cancel registration error:', err);
      showToast(err.message || 'Failed to cancel registration. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRegistrations();
    loadWalletBalance();
  }, []);

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const canCancelRegistration = (startDate) => {
    if (!startDate) return false; // Can't cancel if we don't know the date
    
    const eventDate = new Date(startDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Reset time to start of day for accurate comparison
    
    // Calculate days until event
    const daysUntilEvent = Math.ceil((eventDate - today) / (1000 * 60 * 60 * 24));
    
    // Can cancel if there are at least 14 days (2 weeks) remaining
    return daysUntilEvent >= 14;
  };

  const getEventIcon = (kind) => {
    const icons = {
      workshop: Icons.workshop,
      trip: Icons.trip,
      bazaar: Icons.bazaar,
      conference: Icons.conference,
      gymSession: Icons.gym
    };
    return icons[kind] || Icons.calendar;
  };

  const getEventTypeColor = (kind) => {
    const colors = {
      workshop: '#3B82F6',
      trip: '#10B981',
      bazaar: '#8B5CF6',
      conference: '#F59E0B',
      gymSession: '#EF4444'
    };
    return colors[kind] || '#6B7280';
  };

  if (loading) {
    return (
      <div className="registrations-loading">
        <div className="spinner"></div>
        <p>Loading your registrations...</p>
      </div>
    );
  }

  return (
    <div className="my-registrations-container">
      <div className="registrations-header">
        <div>
          <h2 className="registrations-title"><Icon name="ticket" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />My Registrations</h2>
          <p className="registrations-subtitle">Manage your event registrations</p>
        </div>
        <div className="wallet-badge">
          <span className="wallet-icon"><Icon name="wallet" size={20} /></span>
          <div>
            <div className="wallet-label">Wallet Balance</div>
            <div className="wallet-amount">EGP {walletBalance.toFixed(2)}</div>
          </div>
        </div>
      </div>

      {error && (
        <div className="error-message">
          {error}
        </div>
      )}

      {registrations.length === 0 ? (
        <div className="empty-registrations">
          <div className="empty-icon">📋</div>
          <h3>No Registrations</h3>
          <p>You haven't registered for any events yet.</p>
        </div>
      ) : (
        <div className="registrations-grid">
          {registrations.map(reg => {
            const canCancel = canCancelRegistration(reg.eventStartDate);
            const daysUntilEvent = reg.eventStartDate 
              ? Math.ceil((new Date(reg.eventStartDate) - new Date()) / (1000 * 60 * 60 * 24))
              : null;
            
            return (
              <div 
                key={reg._id}
                className="registration-card"
                style={{ borderLeft: `4px solid ${getEventTypeColor(reg.kind)}` }}
              >
                <div className="registration-header-card">
                  <div className="event-icon-large" style={{ 
                    background: `linear-gradient(135deg, ${getEventTypeColor(reg.kind)} 0%, ${getEventTypeColor(reg.kind)}80 100%)` 
                  }}>
                    {(() => {
                      const IconComponent = getEventIcon(reg.kind);
                      return typeof IconComponent === 'function' ? <IconComponent size={32} /> : IconComponent;
                    })()}
                  </div>
                  <div className="registration-info">
                    <h3 className="event-name">{reg.eventName || `Event ${reg.eventId}`}</h3>
                    <div className="event-meta">
                      <span className="event-type-badge" style={{ 
                        background: `${getEventTypeColor(reg.kind)}20`,
                        color: getEventTypeColor(reg.kind)
                      }}>
                        {reg.kind ? (reg.kind.charAt(0).toUpperCase() + reg.kind.slice(1)) : 'Event'}
                      </span>
                      {reg.eventLocation && (
                        <span className="event-location"><Icon name="location" size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} />{reg.eventLocation}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="registration-details">
                  <div className="detail-row">
                    <span className="detail-label">Registered Name:</span>
                    <span className="detail-value">{reg.fullName}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Email:</span>
                    <span className="detail-value">{reg.email}</span>
                  </div>
                  {reg.schoolId && (
                    <div className="detail-row">
                      <span className="detail-label">School ID:</span>
                      <span className="detail-value">{reg.schoolId}</span>
                    </div>
                  )}
                  <div className="detail-row">
                    <span className="detail-label">Registered on:</span>
                    <span className="detail-value">{formatDate(reg.createdAt)}</span>
                  </div>
                  {reg.eventStartDate && (
                    <div className="detail-row">
                      <span className="detail-label">Event Date:</span>
                      <span className="detail-value">
                        {formatDate(reg.eventStartDate)}
                        {daysUntilEvent !== null && (
                          <span className={`days-badge ${daysUntilEvent < 0 ? 'past' : daysUntilEvent <= 7 ? 'soon' : ''}`}>
                            {daysUntilEvent < 0 ? 'Past' : daysUntilEvent === 0 ? 'Today' : `${daysUntilEvent} days`}
                          </span>
                        )}
                      </span>
                    </div>
                  )}
                  {reg.amount > 0 && (
                    <div className="detail-row">
                      <span className="detail-label">Amount Paid:</span>
                      <span className="detail-value amount-paid">EGP {reg.amount.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="detail-row">
                    <span className="detail-label">Payment Status:</span>
                    <span className={`payment-status payment-${reg.paymentStatus || 'unknown'}`}>
                      {reg.paymentStatus ? (reg.paymentStatus.charAt(0).toUpperCase() + reg.paymentStatus.slice(1)) : 'Unknown'}
                    </span>
                  </div>
                </div>
                
                <div className="registration-actions">
                  {canCancel ? (
                    <button
                      onClick={() => handleCancelRegistration(reg._id, reg.eventName, reg.eventStartDate, reg.kind)}
                      className="cancel-btn"
                      disabled={loading}
                    >
                      {loading ? 'Processing...' : 'Cancel Registration'}
                    </button>
                  ) : (
                    <div className="cancellation-info">
                      {reg.eventStartDate ? (
                        <>
                          <span className="info-icon">⏰</span>
                          <span>Cancellation period ended</span>
                          <small>Must cancel at least 2 weeks before event</small>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => handleCancelRegistration(reg._id, reg.eventName, null, reg.kind)}
                            className="cancel-btn-secondary"
                            disabled={loading}
                            title="Cancel anyway (event date unavailable)"
                          >
                            {loading ? 'Processing...' : 'Cancel Anyway'}
                          </button>
                          <small style={{ marginTop: '8px', display: 'block', color: '#9ca3af' }}>
                            Event date unavailable - cancellation may still work
                          </small>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Confirmation Modal */}
      <ConfirmationModal
        isOpen={confirmationModal.isOpen}
        onClose={() => setConfirmationModal({ ...confirmationModal, isOpen: false })}
        onConfirm={confirmationModal.onConfirm || (() => {})}
        title={confirmationModal.title}
        message={confirmationModal.message}
        details={confirmationModal.details}
        type={confirmationModal.type}
        confirmText={confirmationModal.confirmText}
      />

      {/* Toast Notification */}
      <Toast
        isVisible={toast.isVisible}
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ ...toast, isVisible: false })}
        duration={toast.type === 'error' ? 6000 : 5000}
      />
    </div>
  );
};

export default MyRegistrations;
