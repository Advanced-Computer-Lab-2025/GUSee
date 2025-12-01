import React, { useState, useEffect } from 'react';
import { vendorParticipationAPI } from '../services/api';
import { Button, Card, Select } from '../components/ui';
import { Icons } from '../utils/icons';
import './MyApplicationsPage.css';

const MyApplicationsPage = () => {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    fetchApplications();
  }, []);

  const fetchApplications = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await vendorParticipationAPI.getMyRequests();
      if (response.success) {
        setApplications(response.requests || []);
      } else {
        setError(response.message || 'Failed to fetch applications');
      }
    } catch (err) {
      console.error('Error fetching applications:', err);
      setError(err.message || 'Failed to fetch applications');
    } finally {
      setLoading(false);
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

  const getStatusBadge = (status) => {
    const badges = {
      pending: { text: 'Pending Review', className: 'status-pending', icon: Icons.time },
      rejected: { text: 'Rejected', className: 'status-rejected', icon: Icons.close },
      cancelled: { text: 'Cancelled', className: 'status-cancelled', icon: Icons.close }
    };
    const badge = badges[status] || badges.pending;
    const StatusIcon = badge.icon;
    return (
      <span className={`status-badge ${badge.className}`}>
        <StatusIcon size={14} style={{ marginRight: '0.25rem' }} />
        {badge.text}
      </span>
    );
  };

  const [cancellingId, setCancellingId] = useState(null);

  const handleCancelApplication = async (application) => {
    // Check if payment has been made
    if (application.paymentStatus === 'paid') {
      alert('Cannot cancel application. Payment has already been made.');
      return;
    }

    // Confirm cancellation
    const confirmed = window.confirm(
      `Are you sure you want to cancel your ${application.type === 'bazaar' ? 'bazaar' : 'booth'} application? This action cannot be undone.`
    );

    if (!confirmed) {
      return;
    }

    try {
      setCancellingId(application.id);
      const response = await vendorParticipationAPI.cancelApplication(application.id, application.type);
      
      if (response.success) {
        alert('Application cancelled successfully');
        fetchApplications(); // Refresh the list
      } else {
        alert(response.message || 'Failed to cancel application');
      }
    } catch (err) {
      console.error('Error cancelling application:', err);
      alert(err.message || 'Failed to cancel application. Please try again.');
    } finally {
      setCancellingId(null);
    }
  };

  const canCancelApplication = (application) => {
    // Can cancel if payment hasn't been made and status is not already cancelled
    return application.paymentStatus !== 'paid' && application.status !== 'cancelled';
  };

  const filteredApplications = applications.filter(application => {
    if (statusFilter === 'all') return true;
    return application.status === statusFilter;
  });

  if (loading) {
    return (
      <div className="my-applications-page">
        <div className="loading-container">
          <Icons.loading size={48} />
          <p>Loading applications...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="my-applications-page">
        <div className="error-container">
          <Icons.error size={48} />
          <p>{error}</p>
          <Button onClick={fetchApplications}>Try Again</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="my-applications-page">
      <div className="page-header">
        <h1>My Applications</h1>
        <p>View all your pending and rejected requests for upcoming bazaars and booth setups</p>
      </div>

      <div className="filters-section">
        <div className="filter-group">
          <label className="filter-label">Status</label>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'pending', label: 'Pending' },
              { value: 'rejected', label: 'Rejected' }
            ]}
          />
        </div>
      </div>

      {filteredApplications.length === 0 ? (
        <div className="empty-state">
          <Icons.list size={64} />
          <p>No requests found</p>
          <p className="empty-hint">You don't have any pending or rejected requests for upcoming events</p>
        </div>
      ) : (
        <div className="applications-grid">
          {filteredApplications.map((app) => (
            <Card key={app.id} className="application-card">
              <div className="application-header">
                <div className="application-type-header">
                  {app.type === 'bazaar' ? (
                    <Icons.bazaar size={20} />
                  ) : (
                    <Icons.storefront size={20} />
                  )}
                  <h3>
                    {app.type === 'bazaar' 
                      ? (app.bazaar?.name || 'Unknown Bazaar')
                      : `Booth Setup - ${app.location}`}
                  </h3>
                </div>
                {getStatusBadge(app.status)}
              </div>

              <div className="application-details">
                {app.type === 'bazaar' ? (
                  <>
                    <div className="detail-row">
                      <Icons.calendar size={16} />
                      <span>
                        {formatDate(app.bazaar?.startDate)} - {formatDate(app.bazaar?.endDate)}
                      </span>
                    </div>
                    <div className="detail-row">
                      <Icons.location size={16} />
                      <span>{app.bazaar?.location || 'N/A'}</span>
                    </div>
                    <div className="detail-row">
                      <span>Booth Size: {app.boothSize}</span>
                    </div>
                    <div className="detail-row">
                      <Icons.people size={16} />
                      <span>{app.attendees?.length || 0} Attendee(s)</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="detail-row">
                      <Icons.location size={16} />
                      <span>Section: {app.location}</span>
                    </div>
                    <div className="detail-row">
                      <Icons.calendar size={16} />
                      <span>
                        {formatDate(app.startDate)} - {formatDate(app.endDate)}
                      </span>
                    </div>
                    <div className="detail-row">
                      <span>Duration: {app.duration} week(s)</span>
                    </div>
                    <div className="detail-row">
                      <span>Booth Size: {app.boothSize}</span>
                    </div>
                    <div className="detail-row">
                      <Icons.people size={16} />
                      <span>{app.attendees?.length || 0} Attendee(s)</span>
                    </div>
                  </>
                )}
              </div>


              {app.status === 'rejected' && app.rejectionReason && (
                <div className="rejection-info">
                  <div className="rejection-header">
                    <Icons.warning size={16} />
                    <strong>Rejection Reason:</strong>
                  </div>
                  <p className="rejection-reason">{app.rejectionReason}</p>
                  {app.rejectedAt && (
                    <p className="rejection-date">
                      Rejected on: {formatDate(app.rejectedAt)}
                    </p>
                  )}
                </div>
              )}

              <div className="application-footer">
                <span className="submitted-date">
                  Applied: {formatDate(app.createdAt)}
                </span>
                {canCancelApplication(app) && (
                  <Button
                    variant="secondary"
                    onClick={() => handleCancelApplication(app)}
                    disabled={cancellingId === app.id}
                    className="cancel-button"
                  >
                    {cancellingId === app.id ? (
                      <>
                        <Icons.loading size={14} style={{ marginRight: '0.5rem' }} />
                        Cancelling...
                      </>
                    ) : (
                      <>
                        <Icons.cancel size={14} style={{ marginRight: '0.5rem' }} />
                        Cancel Application
                      </>
                    )}
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

    </div>
  );
};

export default MyApplicationsPage;

