import React, { useState, useEffect } from 'react';
import { Card, Button, Select } from '../components/ui';
import { vendorParticipationAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './MyRequestsPage.css';

const MyRequestsPage = () => {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    fetchRequests();
  }, []);

  const fetchRequests = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await vendorParticipationAPI.getMyRequests();
      if (response.success) {
        setRequests(response.requests || []);
      } else {
        setError(response.message || 'Failed to fetch requests');
      }
    } catch (err) {
      console.error('Error fetching requests:', err);
      setError(err.message || 'Failed to fetch requests');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatDateShort = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const [cancellingId, setCancellingId] = useState(null);

  const handleCancelRequest = async (request) => {
    // Check if payment has been made
    if (request.paymentStatus === 'paid') {
      alert('Cannot cancel request. Payment has already been made.');
      return;
    }

    // Confirm cancellation
    const confirmed = window.confirm(
      `Are you sure you want to cancel your ${request.type === 'bazaar' ? 'bazaar' : 'booth'} participation request? This action cannot be undone.`
    );

    if (!confirmed) {
      return;
    }

    try {
      setCancellingId(request.id);
      const response = await vendorParticipationAPI.cancelApplication(request.id, request.type);
      
      if (response.success) {
        alert('Request cancelled successfully');
        fetchRequests(); // Refresh the list
      } else {
        alert(response.message || 'Failed to cancel request');
      }
    } catch (err) {
      console.error('Error cancelling request:', err);
      alert(err.message || 'Failed to cancel request. Please try again.');
    } finally {
      setCancellingId(null);
    }
  };

  const canCancelRequest = (request) => {
    // Can cancel if payment hasn't been made and status is not already cancelled
    return request.paymentStatus !== 'paid' && request.status !== 'cancelled';
  };

  const getStatusBadge = (status) => {
    const badges = {
      pending: { text: 'Pending Review', className: 'status-pending', icon: Icons.time },
      rejected: { text: 'Rejected', className: 'status-rejected', icon: Icons.close },
      approved: { text: 'Approved', className: 'status-approved', icon: Icons.checkmark },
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

  const filteredRequests = requests.filter(request => {
    if (statusFilter === 'all') return true;
    return request.status === statusFilter;
  });

  if (loading) {
    return (
      <div className="my-requests-page">
        <div className="loading-state">
          <p>Loading your requests...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="my-requests-page">
        <div className="error-state">
          <p>{error}</p>
          <Button onClick={fetchRequests} variant="primary">Retry</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="my-requests-page">
      <div className="page-header">
        <h1>My Requests</h1>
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
              { value: 'rejected', label: 'Rejected' },
              { value: 'cancelled', label: 'Cancelled' }
            ]}
          />
        </div>
      </div>

      {filteredRequests.length === 0 ? (
        <div className="empty-state">
          <Icons.list size={64} />
          <p>No requests found</p>
          <p className="empty-hint">
            {statusFilter === 'all' 
              ? "You don't have any pending or rejected requests for upcoming events"
              : `You don't have any ${statusFilter} requests for upcoming events`}
          </p>
        </div>
      ) : (
        <div className="requests-grid">
          {filteredRequests.map((request) => (
            <Card key={request.id} variant="default" padding="lg" className="request-card">
              <div className="request-header">
                <div className="request-type">
                  {request.type === 'bazaar' ? (
                    <Icons.bazaar size={24} />
                  ) : (
                    <Icons.storefront size={24} />
                  )}
                  <span className="type-label">
                    {request.type === 'bazaar' ? 'Bazaar Request' : 'Booth Setup Request'}
                  </span>
                </div>
                {getStatusBadge(request.status)}
              </div>

              <div className="request-content">
                {request.type === 'bazaar' && request.bazaar ? (
                  <>
                    <h3 className="request-title">{request.bazaar.name}</h3>
                    <div className="request-details">
                      <div className="detail-item">
                        <Icons.location size={16} />
                        <span>{request.bazaar.location}</span>
                      </div>
                      <div className="detail-item">
                        <Icons.date size={16} />
                        <span>
                          {formatDateShort(request.bazaar.startDate)} - {formatDateShort(request.bazaar.endDate)}
                        </span>
                      </div>
                      <div className="detail-item">
                        <Icons.people size={16} />
                        <span>{request.attendees?.length || 0} attendees</span>
                      </div>
                      <div className="detail-item">
                        <span>Booth Size: {request.boothSize}</span>
                      </div>
                    </div>
                    {request.bazaar.description && (
                      <p className="request-description">{request.bazaar.description}</p>
                    )}
                  </>
                ) : (
                  <>
                    <h3 className="request-title">Booth Setup - {request.location}</h3>
                    <div className="request-details">
                      <div className="detail-item">
                        <Icons.location size={16} />
                        <span>Section: {request.location}</span>
                      </div>
                      <div className="detail-item">
                        <Icons.date size={16} />
                        <span>
                          {formatDateShort(request.startDate)} - {formatDateShort(request.endDate)}
                        </span>
                      </div>
                      <div className="detail-item">
                        <span>Duration: {request.duration} week(s)</span>
                      </div>
                      <div className="detail-item">
                        <span>Booth Size: {request.boothSize}</span>
                      </div>
                      <div className="detail-item">
                        <Icons.people size={16} />
                        <span>{request.attendees?.length || 0} attendees</span>
                      </div>
                    </div>
                  </>
                )}

                {request.status === 'rejected' && request.rejectionReason && (
                  <div className="rejection-info">
                    <div className="rejection-header">
                      <Icons.warning size={16} />
                      <strong>Rejection Reason:</strong>
                    </div>
                    <p className="rejection-reason">{request.rejectionReason}</p>
                    {request.rejectedAt && (
                      <p className="rejection-date">
                        Rejected on: {formatDateShort(request.rejectedAt)}
                      </p>
                    )}
                  </div>
                )}

                <div className="request-footer">
                  <div className="submitted-date">
                    <span>Submitted: {formatDateShort(request.createdAt)}</span>
                  </div>
                  {canCancelRequest(request) && (
                    <Button
                      variant="secondary"
                      onClick={() => handleCancelRequest(request)}
                      disabled={cancellingId === request.id}
                      className="cancel-request-button"
                    >
                      {cancellingId === request.id ? (
                        <>
                          <Icons.loading size={14} style={{ marginRight: '0.5rem' }} />
                          Cancelling...
                        </>
                      ) : (
                        <>
                          <Icons.cancel size={14} style={{ marginRight: '0.5rem' }} />
                          Cancel Request
                        </>
                      )}
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default MyRequestsPage;

