import React, { useState, useEffect } from 'react';
import '../styles/VendorApplicationsList.css';

// Build consistent auth headers for fetch calls
const makeAuthHeaders = () => {
  const sessionId = localStorage.getItem('sessionId') || '';
  return {
    'Content-Type': 'application/json',
    'session-id': sessionId,
    'x-session-id': sessionId,
    'Authorization': `Session ${sessionId}`
  };
};

const VendorApplicationsList = ({ adminView = false }) => {
  const [applications, setApplications] = useState({
    bazaarApplications: { count: 0, applications: [] },
    boothApplications: { count: 0, applications: [] }
  });
  const [loyaltyApplications, setLoyaltyApplications] = useState({ count: 0, applications: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rejectionReasons, setRejectionReasons] = useState({});
  const [processing, setProcessing] = useState({});
  const [participationFees, setParticipationFees] = useState({});

  useEffect(() => {
    console.log('🔍 VendorApplicationsList mounted');
    fetchVendorApplications();
    if (!adminView) fetchLoyaltyApplications();
  }, []);

  const fetchVendorApplications = async () => {
    try {
      setLoading(true);
      setError('');
      
      console.log('🔄 Fetching vendor applications...');
      const API_ROOT = (import.meta?.env?.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '');
      const sessionId = localStorage.getItem('sessionId');
      // Use centralized auth headers to avoid missing Authorization/x-session-id
      const headers = makeAuthHeaders();

      let response;
      if (adminView) {
        // Admin dashboard should call admin endpoints that require admin role
        const bazaarRes = await fetch(`${API_ROOT}/api/admin/bazaar-applications`, {
          method: 'GET',
          headers,
          credentials: 'include'
        });
        const boothRes = await fetch(`${API_ROOT}/api/admin/booth-applications`, {
          method: 'GET',
          headers,
          credentials: 'include'
        });

        if (!bazaarRes.ok && !boothRes.ok) {
          // prefer bazaarRes error if both fail
          response = bazaarRes.ok ? boothRes : bazaarRes;
        } else {
          const bazaarData = await bazaarRes.json().catch(() => ({ results: [] }));
          const boothData = await boothRes.json().catch(() => ({ results: [] }));
          const combined = {
            bazaarApplications: {
              count: (bazaarData.results || bazaarData.applications || []).length,
              applications: bazaarData.results || bazaarData.applications || []
            },
            boothApplications: {
              count: (boothData.results || boothData.applications || []).length,
              applications: boothData.results || boothData.applications || []
            }
          };
          console.log('✅ Vendor applications loaded (admin):', combined);
          setApplications(combined);
          setLoading(false);
          return;
        }
      } else {
        const API_URL = `${API_ROOT}/api/events/vendor-applications`;
        response = await fetch(API_URL, {
          method: 'GET',
          headers,
          credentials: 'include'
        });
      }
      
      console.log('📊 Response status:', response.status);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ API Error Response:', errorText);
        throw new Error(`Failed to fetch vendor applications: ${response.status} ${response.statusText}`);
      }
      
      const data = await response.json();
      console.log('✅ Vendor applications loaded:', data);
      setApplications(data.data || data);
      
    } catch (err) {
      console.error('❌ Error fetching vendor applications:', err);
      setError(`Failed to load vendor applications: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const fetchLoyaltyApplications = async () => {
    try {
      const API_ROOT = (import.meta?.env?.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '');
      const API_URL = `${API_ROOT}/api/loyalty/vendor-applications`;
      const headers = makeAuthHeaders();

      const response = await fetch(API_URL, {
        method: 'GET',
        headers,
        credentials: 'include'
      });
      
      if (!response.ok) {
        throw new Error(`Failed to fetch loyalty applications: ${response.status}`);
      }
      
      const data = await response.json();
      setLoyaltyApplications(data);
    } catch (err) {
      console.error('❌ Error fetching loyalty applications:', err);
      // Don't set error state, just log it (loyalty applications are optional)
    }
  };

  // Calculate fee based on application details
  const calculateFee = (application, type) => {
    if (type === 'bazaar') {
      // For bazaar: based on location and booth size
      const location = application.bazaarId?.location || 'default';
      const boothSize = application.boothSize || '2x2';
      
      // Simple calculation (can be enhanced)
      const baseFee = boothSize === '4x4' ? 200 : 100;
      const locationMultiplier = location.includes('Main') || location.includes('Hall') ? 1.2 : 
                                 location.includes('Outdoor') ? 0.8 : 1.0;
      return Math.round(baseFee * locationMultiplier);
    } else {
      // For booth: based on duration and location
      const durationWeeks = application.durationWeeks || 1;
      const location = application.boothLocation || 'default';
      
      const baseFeePerWeek = 50;
      const locationMultiplier = location.includes('Main') || location.includes('Entrance') ? 1.3 :
                                 location.includes('Food') ? 1.1 : 1.0;
      return Math.max(Math.round(baseFeePerWeek * durationWeeks * locationMultiplier), 50);
    }
  };

  // Handle application approval
  const handleApprove = async (applicationId, type) => {
    const application = type === 'bazaar' 
      ? applications.bazaarApplications?.applications?.find(app => app._id === applicationId)
      : applications.boothApplications?.applications?.find(app => app._id === applicationId);
    
    // Use provided fee or calculate automatically
    let feeToUse = participationFees[applicationId];
    if (!feeToUse || feeToUse === '' || Number(feeToUse) < 0) {
      // Auto-calculate if not provided
      if (application) {
        feeToUse = calculateFee(application, type);
        // Update the input field with calculated fee
        setParticipationFees(prev => ({ ...prev, [applicationId]: feeToUse.toString() }));
      } else {
        alert('Unable to calculate fee. Please enter a participation fee.');
        return;
      }
    }
    
    try {
      setProcessing(prev => ({ ...prev, [applicationId]: 'approving' }));

      const API_ROOT = (import.meta?.env?.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '');
      const sessionId = localStorage.getItem('sessionId');
      const headers = makeAuthHeaders();
      const basePath = adminView ? `${API_ROOT}/api/admin` : `${API_ROOT}/api/events`;
      const endpoint = `${basePath}/${type}-applications/${applicationId}/approve`;

      const response = await fetch(endpoint, {
        method: 'PUT',
        headers,
        credentials: 'include',
        body: JSON.stringify({ participationFee: Number(feeToUse) })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(errorData.error || `Failed to approve application: ${response.status}`);
      }

      const result = await response.json();
      console.log('✅ Application approved:', result);
      
      // Clear participation fee and refresh list
      setParticipationFees(prev => ({ ...prev, [applicationId]: '' }));
      await fetchVendorApplications();
      alert(`${type} application approved successfully! Fee: $${Number(feeToUse).toFixed(2)}. Vendor can now pay from their dashboard.`);
      
    } catch (err) {
      console.error('❌ Error approving application:', err);
      alert(`Error approving application: ${err.message}`);
    } finally {
      setProcessing(prev => ({ ...prev, [applicationId]: null }));
    }
  };

  // Handle loyalty application approval
  const handleApproveLoyalty = async (applicationId) => {
    try {
      setProcessing(prev => ({ ...prev, [applicationId]: 'approving' }));
      const API_ROOT = (import.meta?.env?.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '');
      const endpoint = `${API_ROOT}/api/loyalty/vendor-applications/${applicationId}/approve`;
      const headers = makeAuthHeaders();

      const response = await fetch(endpoint, {
        method: 'PUT',
        headers,
        credentials: 'include'
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(errorData.error || `Failed to approve application: ${response.status}`);
      }

      const result = await response.json();
      console.log('✅ Loyalty application approved:', result);
      
      await fetchLoyaltyApplications();
      alert('Loyalty program application approved successfully!');
      
    } catch (err) {
      console.error('❌ Error approving loyalty application:', err);
      alert(`Error approving application: ${err.message}`);
    } finally {
      setProcessing(prev => ({ ...prev, [applicationId]: null }));
    }
  };

  // Handle loyalty application rejection
  const handleRejectLoyalty = async (applicationId) => {
    const rejectionReason = rejectionReasons[applicationId];
    
    if (!rejectionReason?.trim()) {
      alert('Please provide a rejection reason');
      return;
    }

    try {
      setProcessing(prev => ({ ...prev, [applicationId]: 'rejecting' }));
      const API_ROOT = (import.meta?.env?.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '');
      const endpoint = `${API_ROOT}/api/loyalty/vendor-applications/${applicationId}/reject`;
      const headers = makeAuthHeaders();

      const response = await fetch(endpoint, {
        method: 'PUT',
        headers,
        credentials: 'include',
        body: JSON.stringify({ rejectionReason: rejectionReason.trim() })
      });

      if (!response.ok) {
        throw new Error(`Failed to reject application: ${response.status}`);
      }

      const result = await response.json();
      console.log('✅ Loyalty application rejected:', result);
      
      setRejectionReasons(prev => ({ ...prev, [applicationId]: '' }));
      await fetchLoyaltyApplications();
      alert('Loyalty program application rejected successfully!');
      
    } catch (err) {
      console.error('❌ Error rejecting loyalty application:', err);
      alert(`Error rejecting application: ${err.message}`);
    } finally {
      setProcessing(prev => ({ ...prev, [applicationId]: null }));
    }
  };

  // Handle application rejection
  const handleReject = async (applicationId, type) => {
    const rejectionReason = rejectionReasons[applicationId];
    
    if (!rejectionReason?.trim()) {
      alert('Please provide a rejection reason');
      return;
    }

    try {
      setProcessing(prev => ({ ...prev, [applicationId]: 'rejecting' }));

      const API_ROOT = (import.meta?.env?.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '');
      const sessionId = localStorage.getItem('sessionId');
      const headers = makeAuthHeaders();
      const basePath = adminView ? `${API_ROOT}/api/admin` : `${API_ROOT}/api/events`;
      const endpoint = `${basePath}/${type}-applications/${applicationId}/reject`;

      const response = await fetch(endpoint, {
        method: 'PUT',
        headers,
        credentials: 'include',
        body: JSON.stringify({ rejectionReason: rejectionReason.trim() })
      });

      if (!response.ok) {
        throw new Error(`Failed to reject application: ${response.status}`);
      }

      const result = await response.json();
      console.log('✅ Application rejected:', result);
      
      // Clear rejection reason and refresh list
      setRejectionReasons(prev => ({ ...prev, [applicationId]: '' }));
      await fetchVendorApplications();
      alert(`${type} application rejected successfully!`);
      
    } catch (err) {
      console.error('❌ Error rejecting application:', err);
      alert(`Error rejecting application: ${err.message}`);
    } finally {
      setProcessing(prev => ({ ...prev, [applicationId]: null }));
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatSimpleDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  if (loading) {
    return (
      <div className="vendor-applications-loading">
        <p>⏳ Loading vendor applications...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="vendor-applications-error">
        <p>❌ {error}</p>
        <div style={{marginTop: '20px'}}>
          <button onClick={fetchVendorApplications}>🔄 Retry</button>
        </div>
      </div>
    );
  }

  console.log('📦 Current applications state:', applications);

  return (
    <div className="vendor-applications">
      <div className="vendor-applications-header">
        <h2>Vendor Participation Requests</h2>
        <button onClick={() => {
          fetchVendorApplications();
          fetchLoyaltyApplications();
        }} className="refresh-btn">
          🔄 Refresh
        </button>
      </div>
      
      <div className="applications-summary">
        <div className="summary-card">
          <h3>Total Applications</h3>
          <p className="summary-number">
            {(applications.bazaarApplications?.count || 0) + (applications.boothApplications?.count || 0) + (loyaltyApplications?.count || 0)}
          </p>
        </div>
        <div className="summary-card">
          <h3>Bazaar Applications</h3>
          <p className="summary-number">{applications.bazaarApplications?.count || 0}</p>
        </div>
        <div className="summary-card">
          <h3>Booth Applications</h3>
          <p className="summary-number">{applications.boothApplications?.count || 0}</p>
        </div>
        <div className="summary-card">
          <h3>Loyalty Applications</h3>
          <p className="summary-number">{loyaltyApplications?.count || 0}</p>
        </div>
        <div className="summary-card">
          <h3>Pending Review</h3>
          <p className="summary-number">
            {(applications.bazaarApplications?.applications?.filter(app => app.status === 'pending').length || 0) +
             (applications.boothApplications?.applications?.filter(app => app.status === 'pending').length || 0) +
             (loyaltyApplications?.applications?.filter(app => app.status === 'pending').length || 0)}
          </p>
        </div>
      </div>

      <div className="applications-grid">
        {/* Bazaar Applications Column */}
        <div className="application-type">
          <h3>📊 Bazaar Applications ({applications.bazaarApplications?.count || 0})</h3>
          <div className="applications-list">
            {applications.bazaarApplications?.applications?.length > 0 ? (
              applications.bazaarApplications.applications.map(app => (
                <ApplicationCard 
                  key={app._id} 
                  application={app} 
                  type="bazaar"
                  formatDate={formatDate}
                  formatSimpleDate={formatSimpleDate}
                  onApprove={handleApprove}
                  onReject={handleReject}
                  rejectionReasons={rejectionReasons}
                  setRejectionReasons={setRejectionReasons}
                  participationFees={participationFees}
                  setParticipationFees={setParticipationFees}
                  processing={processing}
                />
              ))
            ) : (
              <p className="no-applications">No bazaar applications found</p>
            )}
          </div>
        </div>

        {/* Booth Applications Column */}
        <div className="application-type">
          <h3>🏪 Booth Applications ({applications.boothApplications?.count || 0})</h3>
          <div className="applications-list">
            {applications.boothApplications?.applications?.length > 0 ? (
              applications.boothApplications.applications.map(app => (
                <ApplicationCard 
                  key={app._id} 
                  application={app} 
                  type="booth"
                  formatDate={formatDate}
                  formatSimpleDate={formatSimpleDate}
                  onApprove={handleApprove}
                  onReject={handleReject}
                  rejectionReasons={rejectionReasons}
                  setRejectionReasons={setRejectionReasons}
                  participationFees={participationFees}
                  setParticipationFees={setParticipationFees}
                  processing={processing}
                />
              ))
            ) : (
              <p className="no-applications">No booth applications found</p>
            )}
          </div>
        </div>

        {/* Loyalty Program Applications Column */}
        <div className="application-type">
          <h3>🎁 Loyalty Program Applications ({loyaltyApplications?.count || 0})</h3>
          <div className="applications-list">
            {loyaltyApplications?.applications?.length > 0 ? (
              loyaltyApplications.applications.map(app => (
                <LoyaltyApplicationCard 
                  key={app._id} 
                  application={app} 
                  formatDate={formatDate}
                  onApprove={handleApproveLoyalty}
                  onReject={handleRejectLoyalty}
                  rejectionReasons={rejectionReasons}
                  setRejectionReasons={setRejectionReasons}
                  processing={processing}
                />
              ))
            ) : (
              <p className="no-applications">No loyalty program applications found</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// Loyalty Application Card Component
const LoyaltyApplicationCard = ({ 
  application, 
  formatDate,
  onApprove,
  onReject,
  rejectionReasons,
  setRejectionReasons,
  processing
}) => {
  const getStatusBadgeClass = (status, cancelled) => {
    if (cancelled) return 'status-rejected';
    switch (status) {
      case 'pending': return 'status-pending';
      case 'approved': return 'status-approved';
      case 'rejected': return 'status-rejected';
      default: return 'status-pending';
    }
  };

  const isProcessing = processing[application._id];
  const isCancelled = application.cancelled;

  return (
    <div className="application-card" style={{ opacity: isCancelled ? 0.7 : 1 }}>
      <div className="card-header">
        <h4>Loyalty Program Application</h4>
        <span className={`status-badge ${getStatusBadgeClass(application.status, isCancelled)}`}>
          {isCancelled ? 'Cancelled' : application.status.charAt(0).toUpperCase() + application.status.slice(1)}
        </span>
      </div>
      
      <div className="card-body">
        <p><strong>Vendor:</strong> {application.vendorId?.companyName || 'Unknown Vendor'}</p>
        <p><strong>Contact:</strong> {application.vendorId?.email || 'No email provided'}</p>
        <p><strong>Applied:</strong> {formatDate(application.createdAt)}</p>
        <p><strong>Discount Rate:</strong> {application.discountRate}%</p>
        <p><strong>Promo Code:</strong> <code style={{ background: '#f0f0f0', padding: '2px 6px', borderRadius: '4px' }}>{application.promoCode}</code></p>
        <div style={{ marginTop: '12px' }}>
          <strong>Terms and Conditions:</strong>
          <div style={{ 
            marginTop: '8px', 
            padding: '12px', 
            background: '#f8f9fa', 
            borderRadius: '6px',
            border: '1px solid #dee2e6',
            whiteSpace: 'pre-wrap',
            fontSize: '14px'
          }}>
            {application.termsAndConditions}
          </div>
        </div>

        {/* Show rejection reason if application was rejected */}
        {application.status === 'rejected' && application.rejectionReason && (
          <p style={{ color: '#dc3545', fontStyle: 'italic', marginTop: '10px' }}>
            <strong>Rejection Reason:</strong> {application.rejectionReason}
          </p>
        )}

        {/* Show reviewed info */}
        {application.status !== 'pending' && application.reviewedAt && (
          <p style={{ fontSize: '12px', color: '#666', marginTop: '10px' }}>
            <strong>Reviewed:</strong> {formatDate(application.reviewedAt)} by {application.reviewedBy?.firstName || 'Admin'}
          </p>
        )}

        {/* Show cancellation info */}
        {isCancelled && application.cancelledAt && (
          <div style={{ 
            marginTop: '12px', 
            padding: '12px', 
            background: '#f8d7da', 
            borderRadius: '6px',
            border: '1px solid #f5c6cb'
          }}>
            <p style={{ margin: 0, color: '#721c24', fontWeight: '600' }}>
              ⚠️ Cancelled by Vendor
            </p>
            <p style={{ margin: '4px 0 0 0', color: '#721c24', fontSize: '13px' }}>
              Cancelled on: {formatDate(application.cancelledAt)}
            </p>
          </div>
        )}
      </div>

      {/* Approval/Rejection Actions - Only show for pending applications that are not cancelled */}
      {application.status === 'pending' && !isCancelled && (
        <div className="card-actions">
          <button 
            onClick={() => onApprove(application._id)}
            disabled={isProcessing}
            className="btn-approve"
          >
            {isProcessing === 'approving' ? 'Approving...' : 'Approve'}
          </button>
          <div className="reject-section">
            <input
              type="text"
              placeholder="Rejection reason..."
              value={rejectionReasons[application._id] || ''}
              onChange={(e) => setRejectionReasons(prev => ({
                ...prev,
                [application._id]: e.target.value
              }))}
              disabled={isProcessing}
            />
            <button 
              onClick={() => onReject(application._id)}
              disabled={isProcessing || !rejectionReasons[application._id]?.trim()}
              className="btn-reject"
            >
              {isProcessing === 'rejecting' ? 'Rejecting...' : 'Reject'}
            </button>
          </div>
        </div>
      )}

      {/* Status information */}
      <div style={{ 
        fontSize: '12px', 
        color: '#666', 
        borderTop: '1px solid #eee', 
        paddingTop: '10px',
        marginTop: '10px'
      }}>
        <strong>Application ID:</strong> {application._id}
      </div>
    </div>
  );
};

// Updated ApplicationCard Component with approval/rejection actions
const ApplicationCard = ({ 
  application, 
  type, 
  formatDate, 
  formatSimpleDate,
  onApprove,
  onReject,
  rejectionReasons,
  setRejectionReasons,
  participationFees,
  setParticipationFees,
  processing
}) => {
  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'pending': return 'status-pending';
      case 'approved': return 'status-approved';
      case 'rejected': return 'status-rejected';
      default: return 'status-pending';
    }
  };

  const isProcessing = processing[application._id];

  return (
    <div className="application-card">
      <div className="card-header">
        <h4>
          {type === 'bazaar' 
            ? (application.bazaarId?.name || 'Bazaar Application') 
            : 'Platform Booth Setup'
          }
        </h4>
        <span className={`status-badge ${getStatusBadgeClass(application.status)}`}>
          {application.status.charAt(0).toUpperCase() + application.status.slice(1)}
        </span>
      </div>
      
      <div className="card-body">
        <p><strong>Vendor:</strong> {application.vendorId?.companyName || 'Unknown Vendor'}</p>
        <p><strong>Contact:</strong> {application.vendorId?.email || 'No email provided'}</p>
        <p><strong>Applied:</strong> {formatDate(application.createdAt)}</p>
        
        {/* Payment/Cancellation Status */}
        {application.status === 'approved' && (
          <div style={{ 
            marginTop: '12px', 
            padding: '12px', 
            background: application.cancelled ? '#f8d7da' : 
                       (application.paymentStatus === 'completed' ? '#d4edda' : '#fff3cd'),
            border: `1px solid ${application.cancelled ? '#f5c6cb' : 
                               (application.paymentStatus === 'completed' ? '#c3e6cb' : '#ffeaa7')}`,
            borderRadius: '6px'
          }}>
            <p style={{ margin: 0, fontWeight: '600', fontSize: '14px' }}>
              <strong>Status:</strong>{' '}
              {application.cancelled ? (
                <span style={{ color: '#721c24' }}>❌ Cancelled by vendor</span>
              ) : application.paymentStatus === 'completed' ? (
                <span style={{ color: '#155724' }}>✅ Confirmed</span>
              ) : (
                <span style={{ color: '#856404' }}>⏳ Not paid yet</span>
              )}
            </p>
            {application.participationFee > 0 && !application.cancelled && (
              <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#666' }}>
                Fee: ${application.participationFee?.toFixed(2) || '0.00'} | 
                Deadline: {application.paymentDeadline ? formatDate(application.paymentDeadline) : 'N/A'}
              </p>
            )}
          </div>
        )}
        
        {type === 'bazaar' ? (
          <>
            <p><strong>Booth Size:</strong> {application.boothSize || 'Not specified'}</p>
            <p><strong>Attendees:</strong> {application.attendees?.length || 0}/5 registered</p>
            {application.bazaarId && (
              <>
                <p><strong>Event:</strong> {formatSimpleDate(application.bazaarId.startDate)} - {formatSimpleDate(application.bazaarId.endDate)}</p>
                <p><strong>Location:</strong> {application.bazaarId.location}</p>
                {application.bazaarId.description && (
                  <p><strong>Description:</strong> {application.bazaarId.description}</p>
                )}
              </>
            )}
          </>
        ) : (
          <>
            <p><strong>Duration:</strong> {application.durationWeeks} weeks</p>
            <p><strong>Location:</strong> {application.boothLocation || 'Not specified'}</p>
            <p><strong>Booth Size:</strong> {application.boothSize || 'Not specified'}</p>
          </>
        )}

        {/* Show rejection reason if application was rejected */}
        {application.status === 'rejected' && application.rejectionReason && (
          <p style={{ color: '#dc3545', fontStyle: 'italic', marginTop: '10px' }}>
            <strong>Rejection Reason:</strong> {application.rejectionReason}
          </p>
        )}

        {/* Display Attendees with ID Images */}
        {application.attendees && application.attendees.length > 0 && (
          <div style={{ 
            marginTop: '15px', 
            padding: '15px', 
            background: '#f8f9fa', 
            borderRadius: '8px',
            border: '1px solid #dee2e6'
          }}>
            <h5 style={{ marginTop: 0, marginBottom: '12px', color: '#495057' }}>
              📋 Attendees & ID Documents ({application.attendees.length})
            </h5>
            <div style={{ display: 'grid', gap: '12px' }}>
              {application.attendees.map((attendee, idx) => (
                <div 
                  key={idx} 
                  style={{ 
                    padding: '12px', 
                    background: 'white', 
                    borderRadius: '6px',
                    border: '1px solid #dee2e6'
                  }}
                >
                  <div style={{ marginBottom: '8px' }}>
                    <strong style={{ color: '#212529' }}>{attendee.name}</strong>
                    <span style={{ color: '#6c757d', marginLeft: '8px' }}>({attendee.email})</span>
                  </div>
                  {attendee.idImage && (
                    <div style={{ marginTop: '8px' }}>
                      <p style={{ fontSize: '13px', fontWeight: 600, marginBottom: '6px', color: '#495057' }}>
                        ID Document:
                      </p>
                      <img 
                        src={attendee.idImage} 
                        alt={`ID for ${attendee.name}`}
                        style={{ 
                          maxWidth: '100%', 
                          maxHeight: '300px', 
                          border: '2px solid #dee2e6', 
                          borderRadius: '6px',
                          cursor: 'pointer',
                          boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                        }}
                        onClick={() => {
                          // Open in new window for full view
                          const newWindow = window.open();
                          newWindow.document.write(`
                            <html>
                              <head><title>ID Document - ${attendee.name}</title></head>
                              <body style="margin:0; padding:20px; background:#f5f5f5; display:flex; justify-content:center; align-items:center; min-height:100vh;">
                                <img src="${attendee.idImage}" style="max-width:90%; max-height:90vh; border:2px solid #ddd; border-radius:8px; box-shadow:0 4px 8px rgba(0,0,0,0.2);" />
                              </body>
                            </html>
                          `);
                        }}
                        title="Click to view full size"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Approval/Rejection Actions - Only show for pending applications that are not cancelled */}
      {application.status === 'pending' && !application.cancelled && (
        <div className="card-actions">
          <div className="approve-section" style={{ marginBottom: '12px' }}>
            <label style={{ display: 'block', marginBottom: '4px', fontWeight: '600', fontSize: '14px' }}>
              Participation Fee ($):
            </label>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '8px' }}>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="Auto-calculated or enter manually"
                value={participationFees[application._id] || ''}
                onChange={(e) => setParticipationFees(prev => ({
                  ...prev,
                  [application._id]: e.target.value
                }))}
                disabled={isProcessing}
                style={{ 
                  flex: 1,
                  padding: '8px', 
                  borderRadius: '4px',
                  border: '1px solid #ddd'
                }}
              />
              <button
                type="button"
                onClick={() => {
                  const calculatedFee = type === 'bazaar' 
                    ? (application.boothSize === '4x4' ? 200 : 100) * (application.bazaarId?.location?.includes('Main') ? 1.2 : 1.0)
                    : Math.max(50 * (application.durationWeeks || 1) * (application.boothLocation?.includes('Main') ? 1.3 : 1.0), 50);
                  setParticipationFees(prev => ({
                    ...prev,
                    [application._id]: Math.round(calculatedFee).toString()
                  }));
                }}
                disabled={isProcessing}
                style={{
                  padding: '8px 12px',
                  background: '#6c757d',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontSize: '12px',
                  whiteSpace: 'nowrap'
                }}
                title="Calculate fee automatically"
              >
                Calculate
              </button>
            </div>
            <button 
              onClick={() => onApprove(application._id, type)}
              disabled={isProcessing}
              className="btn-approve"
            >
              {isProcessing === 'approving' ? 'Approving...' : 'Approve'}
            </button>
          </div>
          <div className="reject-section">
            <input
              type="text"
              placeholder="Rejection reason..."
              value={rejectionReasons[application._id] || ''}
              onChange={(e) => setRejectionReasons(prev => ({
                ...prev,
                [application._id]: e.target.value
              }))}
              disabled={isProcessing}
            />
            <button 
              onClick={() => onReject(application._id, type)}
              disabled={isProcessing || !rejectionReasons[application._id]?.trim()}
              className="btn-reject"
            >
              {isProcessing === 'rejecting' ? 'Rejecting...' : 'Reject'}
            </button>
          </div>
        </div>
      )}

      {/* Status information */}
      <div style={{ 
        fontSize: '12px', 
        color: '#666', 
        borderTop: '1px solid #eee', 
        paddingTop: '10px',
        marginTop: '10px'
      }}>
        <strong>Application ID:</strong> {application._id}
      </div>
    </div>
  );
};

export default VendorApplicationsList;