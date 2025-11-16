import React, { useState, useEffect } from 'react';

const MyRegistrations = () => {
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [walletBalance, setWalletBalance] = useState(0);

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
      setRegistrations(data.registrations || []);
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

  // Cancel registration
  const handleCancelRegistration = async (registrationId, eventName, startDate) => {
    // Check if cancellation is allowed (2 weeks before event)
    const twoWeeksBefore = new Date(startDate);
    twoWeeksBefore.setDate(twoWeeksBefore.getDate() - 14);
    
    if (new Date() > twoWeeksBefore) {
      alert('Cancellation can only be accepted if there are still 2 weeks for the event');
      return;
    }

    if (!window.confirm(`Are you sure you want to cancel your registration for "${eventName}"? This action cannot be undone.`)) {
      return;
    }

    try {
      const response = await fetch(`${API_ROOT}/api/secure/registrations/cancel/${registrationId}`, {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include'
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to cancel registration');
      }

      alert(data.message);
      // Reload both registrations and wallet balance
      await loadRegistrations();
      await loadWalletBalance();
    } catch (err) {
      alert(err.message);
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
      day: 'numeric'
    });
  };

  const canCancelRegistration = (startDate) => {
    const twoWeeksBefore = new Date(startDate);
    twoWeeksBefore.setDate(twoWeeksBefore.getDate() - 14);
    return new Date() <= twoWeeksBefore;
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '40px' }}>
        <div style={{ 
          width: '40px', 
          height: '40px', 
          border: '4px solid #f3f3f3', 
          borderTop: '4px solid #3498db', 
          borderRadius: '50%', 
          animation: 'spin 1s linear infinite',
          margin: '0 auto 16px'
        }}></div>
        Loading your registrations...
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto' }}>
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center',
        marginBottom: '24px',
        padding: '16px',
        background: 'white',
        borderRadius: '8px',
        boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
      }}>
        <h2 style={{ margin: 0 }}>My Registrations</h2>
        <div style={{ 
          padding: '8px 16px', 
          background: '#f8f9fa', 
          borderRadius: '6px',
          border: '1px solid #e9ecef'
        }}>
          <strong>Wallet Balance:</strong> ${walletBalance.toFixed(2)}
        </div>
      </div>

      {error && (
        <div style={{
          color: '#dc3545',
          padding: '12px',
          borderRadius: '6px',
          background: '#f8d7da',
          border: '1px solid #f5c6cb',
          marginBottom: '16px'
        }}>
          {error}
        </div>
      )}

      {registrations.length === 0 ? (
        <div style={{
          textAlign: 'center',
          padding: '40px',
          background: 'white',
          borderRadius: '8px',
          boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
        }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>📋</div>
          <h3 style={{ margin: '0 0 8px', color: '#6c757d' }}>No Registrations</h3>
          <p style={{ margin: 0, color: '#6c757d' }}>You haven't registered for any events yet.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '16px' }}>
          {registrations.map(reg => (
            <div 
              key={reg._id}
              style={{
                padding: '20px',
                background: 'white',
                borderRadius: '8px',
                boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                border: '1px solid #e9ecef'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ flex: 1 }}>
                  <h3 style={{ margin: '0 0 8px', color: '#333' }}>
                    {reg.eventName || `Event ${reg.eventId}`}
                  </h3>
                  <div style={{ display: 'grid', gap: '4px', color: '#666', fontSize: '14px' }}>
                    <div><strong>Type:</strong> {reg.kind.charAt(0).toUpperCase() + reg.kind.slice(1)}</div>
                    <div><strong>Registered Name:</strong> {reg.fullName}</div>
                    <div><strong>Email:</strong> {reg.email}</div>
                    <div><strong>School ID:</strong> {reg.schoolId}</div>
                    <div><strong>Registered on:</strong> {formatDate(reg.createdAt)}</div>
                    {reg.amount > 0 && (
                    <div><strong>Amount Paid:</strong> ${(reg.amount > 0 ? reg.amount : 50).toFixed(2)}</div>                    )}
                    <div><strong>Payment Status:</strong> 
                      <span style={{ 
                        padding: '2px 8px', 
                        borderRadius: '12px', 
                        fontSize: '12px',
                        marginLeft: '8px',
                        background: reg.paymentStatus === 'completed' ? '#d4edda' : 
                                   reg.paymentStatus === 'pending' ? '#fff3cd' : 
                                   reg.paymentStatus === 'refunded' ? '#cce7ff' : '#f8d7da',
                        color: reg.paymentStatus === 'completed' ? '#155724' : 
                              reg.paymentStatus === 'pending' ? '#856404' : 
                              reg.paymentStatus === 'refunded' ? '#004085' : '#721c24'
                      }}>
                        {reg.paymentStatus.charAt(0).toUpperCase() + reg.paymentStatus.slice(1)}
                      </span>
                    </div>
                  </div>
                </div>
                
                <div style={{ textAlign: 'right' }}>
                  {canCancelRegistration(reg.eventStartDate) ? (
                    <button
                      onClick={() => handleCancelRegistration(reg._id, reg.eventName, reg.eventStartDate)}
                      style={{
                        padding: '8px 16px',
                        borderRadius: '6px',
                        border: '1px solid #dc3545',
                        background: '#fff',
                        color: '#dc3545',
                        cursor: 'pointer',
                        fontWeight: '600',
                        transition: 'all 0.2s'
                      }}
                      onMouseEnter={(e) => {
                        e.target.style.background = '#dc3545';
                        e.target.style.color = '#fff';
                      }}
                      onMouseLeave={(e) => {
                        e.target.style.background = '#fff';
                        e.target.style.color = '#dc3545';
                      }}
                    >
                      Cancel Registration
                    </button>
                  ) : (
                    <div style={{ 
                      padding: '8px 12px',
                      background: '#f8f9fa',
                      border: '1px solid #6c757d',
                      borderRadius: '6px',
                      color: '#6c757d',
                      fontSize: '14px'
                    }}>
                      Cancellation period ended
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default MyRegistrations;