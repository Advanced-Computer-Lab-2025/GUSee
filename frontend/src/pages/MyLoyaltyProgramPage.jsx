import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Button } from '../components/ui';
import { loyaltyProgramAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './MyLoyaltyProgramPage.css';

const MyLoyaltyProgramPage = () => {
  const navigate = useNavigate();
  const [loyaltyProgram, setLoyaltyProgram] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    fetchLoyaltyProgram();
  }, []);

  const fetchLoyaltyProgram = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await loyaltyProgramAPI.getMyLoyaltyProgram();
      if (response.success) {
        if (response.hasParticipation) {
          setLoyaltyProgram(response.loyaltyPartner);
        } else {
          setLoyaltyProgram(null);
        }
      } else {
        setError(response.message || 'Failed to fetch loyalty program');
      }
    } catch (err) {
      console.error('Error fetching loyalty program:', err);
      setError(err.message || 'Failed to fetch loyalty program');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!loyaltyProgram) return;

    const confirmed = window.confirm(
      'Are you sure you want to cancel your participation in the GUC loyalty program? This action cannot be undone.'
    );

    if (!confirmed) {
      return;
    }

    try {
      setCancelling(true);
      const response = await loyaltyProgramAPI.cancelLoyaltyProgram(loyaltyProgram.id);
      
      if (response.success) {
        alert('Loyalty program participation cancelled successfully');
        fetchLoyaltyProgram(); // Refresh
      } else {
        alert(response.message || 'Failed to cancel participation');
      }
    } catch (err) {
      console.error('Error cancelling loyalty program:', err);
      alert(err.message || 'Failed to cancel participation. Please try again.');
    } finally {
      setCancelling(false);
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

  const getStatusBadge = (status) => {
    const badges = {
      pending: { text: 'Pending Approval', className: 'status-pending' },
      active: { text: 'Active', className: 'status-active' },
      inactive: { text: 'Inactive', className: 'status-inactive' },
      cancelled: { text: 'Cancelled', className: 'status-cancelled' },
      rejected: { text: 'Rejected', className: 'status-rejected' }
    };
    const badge = badges[status] || badges.active;
    return <span className={`status-badge ${badge.className}`}>{badge.text}</span>;
  };

  if (loading) {
    return (
      <div className="my-loyalty-program-page">
        <div className="loading-state">
          <p>Loading loyalty program...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="my-loyalty-program-page">
        <div className="error-state">
          <p>{error}</p>
          <Button onClick={fetchLoyaltyProgram} variant="primary">Retry</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="my-loyalty-program-page">
      <div className="page-header">
        <h1>My Loyalty Program</h1>
        <p>Manage your participation in the GUC loyalty program</p>
      </div>

      {!loyaltyProgram ? (
        <Card variant="default" padding="lg" className="no-participation-card">
          <div className="empty-state">
            <Icons.star size={64} />
            <h3>Not Participating</h3>
            <p>You are not currently participating in the GUC loyalty program.</p>
            <Button
              variant="primary"
              onClick={() => navigate('/vendor/loyalty-program/apply')}
              className="apply-button"
            >
              <Icons.add size={16} style={{ marginRight: '0.5rem' }} />
              Apply to Join
            </Button>
          </div>
        </Card>
      ) : (
        <Card variant="default" padding="lg" className="loyalty-program-card">
          <div className="loyalty-program-header">
            <div className="loyalty-program-title">
              <Icons.star size={24} />
              <h2>GUC Loyalty Program Participation</h2>
            </div>
            {getStatusBadge(loyaltyProgram.status)}
          </div>

          <div className="loyalty-program-content">
            <div className="loyalty-program-details">
              <div className="detail-item">
                <strong>Promo Code:</strong>
                <span className="promo-code">{loyaltyProgram.promoCode}</span>
              </div>
              <div className="detail-item">
                <strong>Discount Rate:</strong>
                <span>{loyaltyProgram.discountRate}%</span>
              </div>
              <div className="detail-item">
                <strong>Status:</strong>
                <span>{loyaltyProgram.status.charAt(0).toUpperCase() + loyaltyProgram.status.slice(1)}</span>
              </div>
              <div className="detail-item">
                <strong>Joined:</strong>
                <span>{formatDate(loyaltyProgram.createdAt)}</span>
              </div>
              {loyaltyProgram.cancelledAt && (
                <div className="detail-item">
                  <strong>Cancelled:</strong>
                  <span>{formatDate(loyaltyProgram.cancelledAt)}</span>
                </div>
              )}
            </div>

            {loyaltyProgram.termsAndConditions && (
              <div className="terms-section">
                <h3>Terms and Conditions</h3>
                <p className="terms-text">{loyaltyProgram.termsAndConditions}</p>
              </div>
            )}

            {loyaltyProgram.status === 'pending' && (
              <div className="loyalty-program-message">
                <Icons.info size={20} style={{ marginRight: '0.5rem' }} />
                <p>Your application is pending approval from the Events Office. You will be notified once a decision is made.</p>
              </div>
            )}
            {loyaltyProgram.status === 'rejected' && loyaltyProgram.rejectionReason && (
              <div className="loyalty-program-message rejection-message">
                <Icons.error size={20} style={{ marginRight: '0.5rem' }} />
                <div>
                  <p><strong>Rejection Reason:</strong></p>
                  <p>{loyaltyProgram.rejectionReason}</p>
                </div>
              </div>
            )}
            {(loyaltyProgram.status === 'active' || loyaltyProgram.status === 'inactive') && (
              <div className="loyalty-program-actions">
                <Button
                  variant="danger"
                  onClick={handleCancel}
                  disabled={cancelling}
                  className="cancel-button"
                >
                  {cancelling ? (
                    <>
                      <Icons.loading size={14} style={{ marginRight: '0.5rem' }} />
                      Cancelling...
                    </>
                  ) : (
                    <>
                      <Icons.cancel size={14} style={{ marginRight: '0.5rem' }} />
                      Cancel Participation
                    </>
                  )}
                </Button>
              </div>
            )}
            {loyaltyProgram.status === 'pending' && (
              <div className="loyalty-program-actions">
                <Button
                  variant="danger"
                  onClick={handleCancel}
                  disabled={cancelling}
                  className="cancel-button"
                >
                  {cancelling ? (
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
              </div>
            )}
          </div>
        </Card>
      )}
    </div>
  );
};

export default MyLoyaltyProgramPage;

