import React, { useState, useEffect } from 'react';
import '../styles/VendorApplicationsList.css';

const VendorApplicationsList = () => {
  const [applications, setApplications] = useState({
    bazaarApplications: { count: 0, applications: [] },
    boothApplications: { count: 0, applications: [] }
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    console.log('🔍 VendorApplicationsList mounted');
    fetchVendorApplications();
  }, []);

  const fetchVendorApplications = async () => {
    try {
      setLoading(true);
      setError('');
      
      console.log('🔄 Fetching vendor applications...');
      const API_URL = 'http://localhost:4000/api/events/vendor-applications';
      
      const sessionId = localStorage.getItem('sessionId');
      console.log('🔑 Session ID:', sessionId);
      
      const response = await fetch(API_URL, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || ''
        },
        credentials: 'include'
      });
      
      console.log('📊 Response status:', response.status);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ API Error Response:', errorText);
        throw new Error(`Failed to fetch vendor applications: ${response.status} ${response.statusText}`);
      }
      
      const data = await response.json();
      console.log('✅ Vendor applications loaded:', data);
      
      // Set the applications data
      setApplications(data.data || data);
      
    } catch (err) {
      console.error('❌ Error fetching vendor applications:', err);
      setError(`Failed to load vendor applications: ${err.message}`);
    } finally {
      setLoading(false);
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
        <button onClick={fetchVendorApplications} className="refresh-btn">
          🔄 Refresh
        </button>
      </div>
      
      <div className="applications-summary">
        <div className="summary-card">
          <h3>Total Applications</h3>
          <p className="summary-number">
            {(applications.bazaarApplications?.count || 0) + (applications.boothApplications?.count || 0)}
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
          <h3>Pending Review</h3>
          <p className="summary-number">
            {(applications.bazaarApplications?.applications?.filter(app => app.status === 'pending').length || 0) +
             (applications.boothApplications?.applications?.filter(app => app.status === 'pending').length || 0)}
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
                />
              ))
            ) : (
              <p className="no-applications">No booth applications found</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ApplicationCard Component - Simplified without actions
const ApplicationCard = ({ application, type, formatDate, formatSimpleDate }) => {
  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'pending': return 'status-pending';
      case 'approved': return 'status-approved';
      case 'rejected': return 'status-rejected';
      default: return 'status-pending';
    }
  };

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
          {application.status}
        </span>
      </div>
      
      <div className="card-body">
        <p><strong>Vendor:</strong> {application.vendorId?.companyName || 'Unknown Vendor'}</p>
        <p><strong>Contact:</strong> {application.vendorId?.email || 'No email provided'}</p>
        <p><strong>Applied:</strong> {formatDate(application.createdAt)}</p>
        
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
      </div>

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