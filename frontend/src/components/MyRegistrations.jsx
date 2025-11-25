import React, { useState, useEffect } from 'react';
import './MyRegistrations.css';

const MyRegistrations = () => {
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [walletBalance, setWalletBalance] = useState(0);
  const [eventDetails, setEventDetails] = useState({}); // Cache event details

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

  // Fetch event details to get start date
  const fetchEventDetails = async (kind, eventId) => {
    const cacheKey = `${kind}_${eventId}`;
    if (eventDetails[cacheKey]) {
      return eventDetails[cacheKey];
    }

    try {
      let endpoint = '';
      let responseKey = '';
      
      switch (kind) {
        case 'workshop':
          endpoint = `/api/workshops/${eventId}`;
          responseKey = 'workshop';
          break;
        case 'trip':
          endpoint = `/api/events/trips/${eventId}`;
          responseKey = 'trip';
          break;
        case 'bazaar':
          endpoint = `/api/events/bazaars/${eventId}`;
          responseKey = 'bazaar';
          break;
        case 'conference':
          endpoint = `/api/events/conferences/${eventId}`;
          responseKey = 'conference';
          break;
        case 'gymSession':
        case 'gym':
          endpoint = `/api/events/gym-sessions/${eventId}`;
          responseKey = 'session';
          break;
        default:
          console.warn(`Unknown event kind: ${kind}`);
          return null;
      }

      console.log(`🔍 Fetching ${kind} details from ${endpoint}`);
      const response = await fetch(`${API_ROOT}${endpoint}`, {
        headers: getAuthHeaders(),
        credentials: 'include'
      });

      if (response.ok) {
        const data = await response.json();
        // Try multiple possible response keys
        const event = data[responseKey] || data.workshop || data.trip || data.bazaar || data.conference || data.session || data.event || data;
        
        if (!event || (!event.name && !event._id)) {
          console.warn(`⚠️ Invalid event data for ${kind} ${eventId}:`, data);
          return null;
        }
        
        const eventData = {
          startDate: event.startDate || event.date || event.startTime || event.createdAt,
          name: event.name || event.title || `Event ${eventId}`,
          location: event.location || event.venue || 'TBA',
          endDate: event.endDate || event.endTime,
          price: event.price || event.fee || 0
        };
        
        console.log(`✅ Fetched ${kind} details:`, eventData);
        setEventDetails(prev => ({ ...prev, [cacheKey]: eventData }));
        return eventData;
      } else {
        const errorText = await response.text();
        console.error(`❌ Failed to fetch ${kind} ${eventId}: ${response.status} - ${errorText}`);
      }
    } catch (err) {
      console.error(`❌ Error fetching ${kind} details:`, err);
    }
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
      
      // Fetch event details for all registrations
      const regsWithDetails = await Promise.all(
        regs.map(async (reg) => {
          const details = await fetchEventDetails(reg.kind, reg.eventId);
          return {
            ...reg,
            eventStartDate: details?.startDate,
            eventName: details?.name || reg.eventName,
            eventLocation: details?.location
          };
        })
      );
      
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

  // Cancel/Unregister from event
  const handleCancelRegistration = async (registrationId, eventName, startDate, kind) => {
    if (!startDate) {
      alert('⚠️ Unable to determine event date. You can still try to cancel, but refund eligibility may vary.');
      if (!window.confirm(`Continue with cancellation for "${eventName}"?`)) {
        return;
      }
    } else {
      // Check if cancellation is allowed (2 weeks before event)
      const twoWeeksBefore = new Date(startDate);
      twoWeeksBefore.setDate(twoWeeksBefore.getDate() - 14);
      
      if (new Date() > twoWeeksBefore) {
        const daysUntil = Math.ceil((new Date(startDate) - new Date()) / (1000 * 60 * 60 * 24));
        if (daysUntil > 0) {
          alert(`⚠️ Cancellation period has ended. The event is in ${daysUntil} day(s). Cancellation can only be accepted if there are still 2 weeks before the event.`);
          return;
        }
      }
    }

    if (!window.confirm(`Are you sure you want to cancel your registration for "${eventName}"?\n\nThis will:\n- Cancel your registration\n- Process a refund if eligible\n- Update your wallet balance\n\nThis action cannot be undone.`)) {
      return;
    }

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

      alert(`✅ ${data.message || 'Registration cancelled successfully'}\n\n${data.walletBalance !== undefined ? `Your wallet balance: EGP ${data.walletBalance.toFixed(2)}` : ''}`);
      
      // Reload both registrations and wallet balance
      await Promise.all([loadRegistrations(), loadWalletBalance()]);
    } catch (err) {
      console.error('Cancel registration error:', err);
      alert(`❌ ${err.message || 'Failed to cancel registration. Please try again.'}`);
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
    const twoWeeksBefore = new Date(startDate);
    twoWeeksBefore.setDate(twoWeeksBefore.getDate() - 14);
    return new Date() <= twoWeeksBefore;
  };

  const getEventIcon = (kind) => {
    const icons = {
      workshop: '🔧',
      trip: '🚌',
      bazaar: '🛍️',
      conference: '🎪',
      gymSession: '💪'
    };
    return icons[kind] || '📅';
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
          <h2 className="registrations-title">🎫 My Registrations</h2>
          <p className="registrations-subtitle">Manage your event registrations</p>
        </div>
        <div className="wallet-badge">
          <span className="wallet-icon">💰</span>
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
                    {getEventIcon(reg.kind)}
                  </div>
                  <div className="registration-info">
                    <h3 className="event-name">{reg.eventName || `Event ${reg.eventId}`}</h3>
                    <div className="event-meta">
                      <span className="event-type-badge" style={{ 
                        background: `${getEventTypeColor(reg.kind)}20`,
                        color: getEventTypeColor(reg.kind)
                      }}>
                        {reg.kind.charAt(0).toUpperCase() + reg.kind.slice(1)}
                      </span>
                      {reg.eventLocation && (
                        <span className="event-location">📍 {reg.eventLocation}</span>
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
                    <span className={`payment-status payment-${reg.paymentStatus}`}>
                      {reg.paymentStatus.charAt(0).toUpperCase() + reg.paymentStatus.slice(1)}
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
    </div>
  );
};

export default MyRegistrations;
