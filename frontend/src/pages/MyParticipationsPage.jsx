import React, { useState, useEffect } from 'react';
import { Card, Button } from '../components/ui';
import { vendorParticipationAPI, vendorPaymentAPI } from '../services/api';
import { Icons } from '../utils/icons';
import VendorPaymentModal from '../components/VendorPaymentModal';
import './MyParticipationsPage.css';

const MyParticipationsPage = () => {
  const [participations, setParticipations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedParticipation, setSelectedParticipation] = useState(null);
  const [walletBalance, setWalletBalance] = useState(0);
  const [cancellingId, setCancellingId] = useState(null);

  useEffect(() => {
    fetchParticipations();
  }, []);

  const fetchParticipations = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await vendorParticipationAPI.getMyUpcomingParticipations();
      if (response.success) {
        setParticipations(response.participations || []);
      } else {
        setError(response.message || 'Failed to fetch participations');
      }
    } catch (err) {
      console.error('Error fetching participations:', err);
      setError(err.message || 'Failed to fetch participations');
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

  const getStatusBadge = (status) => {
    const badges = {
      upcoming: { text: 'Upcoming', className: 'status-upcoming' },
      ongoing: { text: 'Ongoing', className: 'status-ongoing' },
      completed: { text: 'Completed', className: 'status-completed' },
      cancelled: { text: 'Cancelled', className: 'status-cancelled' }
    };
    const badge = badges[status] || badges.upcoming;
    return <span className={`status-badge ${badge.className}`}>{badge.text}</span>;
  };

  const getPaymentStatusBadge = (status, deadline) => {
    const now = new Date();
    const isOverdue = deadline && new Date(deadline) < now && status === 'pending';
    const actualStatus = isOverdue ? 'overdue' : status;

    const badges = {
      pending: { text: 'Payment Pending', className: 'payment-status-pending' },
      paid: { text: 'Paid', className: 'payment-status-paid' },
      overdue: { text: 'Payment Overdue', className: 'payment-status-overdue' },
      refunded: { text: 'Refunded', className: 'payment-status-refunded' }
    };

    const badge = badges[actualStatus] || badges.pending;
    return <span className={`payment-status-badge ${badge.className}`}>{badge.text}</span>;
  };

  const handleOpenPaymentModal = async (participation) => {
    try {
      const applicationType = participation.type || 'bazaar';
      const statusResponse = await vendorPaymentAPI.getPaymentStatus(participation.id, applicationType);
      if (statusResponse.success) {
        setWalletBalance(statusResponse.walletBalance || 0);
        setSelectedParticipation({
          ...participation,
          paymentStatus: statusResponse.paymentStatus,
          participationFee: statusResponse.participationFee,
          paymentDeadline: statusResponse.paymentDeadline
        });
        setShowPaymentModal(true);
      } else {
        setSelectedParticipation(participation);
        setShowPaymentModal(true);
      }
    } catch (err) {
      console.error('Error fetching payment status:', err);
      setSelectedParticipation(participation);
      setShowPaymentModal(true);
    }
  };

  const handlePaymentSuccess = () => {
    fetchParticipations();
    setShowPaymentModal(false);
    setSelectedParticipation(null);
  };

  const canPay = (participation) => {
    return participation.paymentStatus !== 'paid' && 
           (participation.participationFee || 0) > 0;
  };

  const handleCancelParticipation = async (participation) => {
    // Check if payment has been made
    if (participation.paymentStatus === 'paid') {
      alert('Cannot cancel participation. Payment has already been made.');
      return;
    }

    // Confirm cancellation
    const confirmed = window.confirm(
      `Are you sure you want to cancel your ${participation.type === 'bazaar' ? 'bazaar' : 'booth'} participation? This action cannot be undone.`
    );

    if (!confirmed) {
      return;
    }

    try {
      setCancellingId(participation.id);
      const response = await vendorParticipationAPI.cancelApplication(participation.id, participation.type);
      
      if (response.success) {
        alert('Participation cancelled successfully');
        fetchParticipations(); // Refresh the list
      } else {
        alert(response.message || 'Failed to cancel participation');
      }
    } catch (err) {
      console.error('Error cancelling participation:', err);
      alert(err.message || 'Failed to cancel participation. Please try again.');
    } finally {
      setCancellingId(null);
    }
  };

  const canCancelParticipation = (participation) => {
    // Can cancel if payment hasn't been made and status is not already cancelled
    return participation.paymentStatus !== 'paid' && participation.status !== 'cancelled';
  };

  if (loading) {
    return (
      <div className="my-participations-page">
        <div className="loading-state">
          <p>Loading your participations...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="my-participations-page">
        <div className="error-state">
          <p>{error}</p>
          <Button onClick={fetchParticipations} variant="primary">Retry</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="my-participations-page">
      <div className="page-header">
        <h1>My Accepted Applications</h1>
        <p>View all approved bazaars and booth setups you are participating in</p>
      </div>

      {participations.length === 0 ? (
        <div className="empty-state">
          <Icons.calendar size={64} />
          <p>No accepted applications</p>
          <p className="empty-hint">You don't have any approved upcoming bazaars or booth setups</p>
        </div>
      ) : (
        <div className="participations-grid">
          {participations.map((participation) => (
            <Card key={participation.id} variant="default" padding="lg" className="participation-card">
              <div className="participation-header">
                <div className="participation-type">
                  {participation.type === 'bazaar' ? (
                    <Icons.bazaar size={24} />
                  ) : (
                    <Icons.storefront size={24} />
                  )}
                  <span className="type-label">
                    {participation.type === 'bazaar' ? 'Bazaar' : 'Booth Setup'}
                  </span>
                </div>
                {participation.type === 'bazaar' && participation.bazaar && (
                  getStatusBadge(participation.bazaar.status)
                )}
              </div>

              <div className="participation-content">
                {participation.type === 'bazaar' && participation.bazaar ? (
                  <>
                    <h3 className="participation-title">{participation.bazaar.name}</h3>
                    <div className="participation-details">
                      <div className="detail-item">
                        <Icons.location size={16} />
                        <span>{participation.bazaar.location}</span>
                      </div>
                      <div className="detail-item">
                        <Icons.date size={16} />
                        <span>
                          {formatDateShort(participation.bazaar.startDate)} - {formatDateShort(participation.bazaar.endDate)}
                        </span>
                      </div>
                      <div className="detail-item">
                        <Icons.people size={16} />
                        <span>{participation.attendees?.length || 0} attendees</span>
                      </div>
                      <div className="detail-item">
                        <span>Booth Size: {participation.boothSize}</span>
                      </div>
                    </div>
                    {participation.bazaar.description && (
                      <p className="participation-description">{participation.bazaar.description}</p>
                    )}
                  </>
                ) : (
                  <>
                    <h3 className="participation-title">Booth Setup - {participation.location}</h3>
                    <div className="participation-details">
                      <div className="detail-item">
                        <Icons.location size={16} />
                        <span>Section: {participation.location}</span>
                      </div>
                      <div className="detail-item">
                        <Icons.date size={16} />
                        <span>
                          {formatDateShort(participation.startDate)} - {formatDateShort(participation.endDate)}
                        </span>
                      </div>
                      <div className="detail-item">
                        <span>Duration: {participation.duration} week(s)</span>
                      </div>
                      <div className="detail-item">
                        <span>Booth Size: {participation.boothSize}</span>
                      </div>
                      <div className="detail-item">
                        <Icons.people size={16} />
                        <span>{participation.attendees?.length || 0} attendees</span>
                      </div>
                    </div>
                  </>
                )}

                <div className="participation-footer">
                  <div className="payment-info">
                    <div className="payment-status">
                      {getPaymentStatusBadge(participation.paymentStatus, participation.paymentDeadline)}
                    </div>
                    {participation.participationFee > 0 && (
                      <div className="participation-fee">
                        <Icons.price size={16} />
                        <span>Fee: ${participation.participationFee.toFixed(2)}</span>
                      </div>
                    )}
                    {participation.paymentDeadline && (
                      <div className="payment-deadline">
                        <span>Deadline: {formatDateShort(participation.paymentDeadline)}</span>
                      </div>
                    )}
                  </div>
                  <div className="participation-actions">
                    <div className="action-buttons">
                      {canPay(participation) && (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleOpenPaymentModal(participation)}
                          className="pay-button"
                        >
                          <Icons.creditCard size={16} style={{ marginRight: '0.5rem' }} />
                          Pay Now
                        </Button>
                      )}
                      {canCancelParticipation(participation) && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleCancelParticipation(participation)}
                          disabled={cancellingId === participation.id}
                          className="cancel-button"
                        >
                          {cancellingId === participation.id ? (
                            <>
                              <Icons.loading size={14} style={{ marginRight: '0.5rem' }} />
                              Cancelling...
                            </>
                          ) : (
                            <>
                              <Icons.cancel size={14} style={{ marginRight: '0.5rem' }} />
                              Cancel
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                    {participation.approvedAt && (
                      <div className="approved-date">
                        <span>Approved: {formatDateShort(participation.approvedAt)}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {selectedParticipation && (
        <VendorPaymentModal
          isOpen={showPaymentModal}
          onClose={() => {
            setShowPaymentModal(false);
            setSelectedParticipation(null);
          }}
          applicationId={selectedParticipation.id}
          applicationType={selectedParticipation.type || 'bazaar'}
          bazaarName={selectedParticipation.type === 'bazaar' 
            ? (selectedParticipation.bazaar?.name || 'Bazaar')
            : `Booth Setup - ${selectedParticipation.location}`}
          amount={selectedParticipation.participationFee || 0}
          walletBalance={walletBalance}
          onPaymentSuccess={handlePaymentSuccess}
        />
      )}
    </div>
  );
};

export default MyParticipationsPage;

