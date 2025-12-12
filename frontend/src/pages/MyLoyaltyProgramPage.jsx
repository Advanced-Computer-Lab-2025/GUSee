import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Card, Button } from '../components/ui';
import { loyaltyProgramAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './MyLoyaltyProgramPage.css';

const MyLoyaltyProgramPage = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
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
        setError(response.message || t('common.error'));
      }
    } catch (err) {
      console.error('Error fetching loyalty program:', err);
      setError(err.message || t('common.error'));
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!loyaltyProgram) return;

    const confirmed = window.confirm(
      t('vendor.loyalty.confirmCancel')
    );

    if (!confirmed) {
      return;
    }

    try {
      setCancelling(true);
      const response = await loyaltyProgramAPI.cancelLoyaltyProgram(loyaltyProgram.id);
      
      if (response.success) {
        alert(t('vendor.loyalty.cancelSuccess'));
        fetchLoyaltyProgram(); // Refresh
      } else {
        alert(response.message || t('common.error'));
      }
    } catch (err) {
      console.error('Error cancelling loyalty program:', err);
      alert(err.message || t('common.error'));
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
      pending: { text: t('vendor.loyalty.pendingApproval'), className: 'status-pending' },
      active: { text: t('vendor.loyalty.active'), className: 'status-active' },
      inactive: { text: t('vendor.loyalty.inactive'), className: 'status-inactive' },
      cancelled: { text: t('vendor.loyalty.cancelled'), className: 'status-cancelled' },
      rejected: { text: t('vendor.loyalty.rejected'), className: 'status-rejected' }
    };
    const badge = badges[status] || badges.active;
    return <span className={`status-badge ${badge.className}`}>{badge.text}</span>;
  };

  if (loading) {
    return (
      <div className="my-loyalty-program-page">
        <div className="loading-state">
          <p>{t('vendor.loyalty.loading')}</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="my-loyalty-program-page">
        <div className="error-state">
          <p>{error}</p>
          <Button onClick={fetchLoyaltyProgram} variant="primary">{t('common.retry')}</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="my-loyalty-program-page">
      <div className="page-header">
        <h1>{t('vendor.loyalty.title')}</h1>
        <p>{t('vendor.loyalty.subtitle')}</p>
      </div>

      {!loyaltyProgram ? (
        <Card variant="default" padding="lg" className="no-participation-card">
          <div className="empty-state">
            <Icons.star size={64} />
            <h3>{t('vendor.loyalty.notParticipating')}</h3>
            <p>{t('vendor.loyalty.notParticipatingMessage')}</p>
            <Button
              variant="primary"
              onClick={() => navigate('/vendor/loyalty-program/apply')}
              className="apply-button"
            >
              <Icons.add size={16} style={{ marginRight: '0.5rem' }} />
              {t('vendor.loyalty.applyToJoin')}
            </Button>
          </div>
        </Card>
      ) : (
        <Card variant="default" padding="lg" className="loyalty-program-card">
          <div className="loyalty-program-header">
            <div className="loyalty-program-title">
              <Icons.star size={24} />
              <h2>{t('vendor.loyalty.participation')}</h2>
            </div>
            {getStatusBadge(loyaltyProgram.status)}
          </div>

          <div className="loyalty-program-content">
            <div className="loyalty-program-details">
              <div className="detail-item">
                <strong>{t('vendor.loyalty.promoCode')}:</strong>
                <span className="promo-code">{loyaltyProgram.promoCode}</span>
              </div>
              <div className="detail-item">
                <strong>{t('vendor.loyalty.discountRate')}:</strong>
                <span>{loyaltyProgram.discountRate}%</span>
              </div>
              <div className="detail-item">
                <strong>{t('vendor.loyalty.status')}:</strong>
                <span>{loyaltyProgram.status.charAt(0).toUpperCase() + loyaltyProgram.status.slice(1)}</span>
              </div>
              <div className="detail-item">
                <strong>{t('vendor.loyalty.joined')}:</strong>
                <span>{formatDate(loyaltyProgram.createdAt)}</span>
              </div>
              {loyaltyProgram.cancelledAt && (
                <div className="detail-item">
                  <strong>{t('vendor.loyalty.cancelled')}:</strong>
                  <span>{formatDate(loyaltyProgram.cancelledAt)}</span>
                </div>
              )}
            </div>

            {loyaltyProgram.termsAndConditions && (
              <div className="terms-section">
                <h3>{t('vendor.loyalty.termsAndConditions')}</h3>
                <p className="terms-text">{loyaltyProgram.termsAndConditions}</p>
              </div>
            )}

            {loyaltyProgram.status === 'pending' && (
              <div className="loyalty-program-message">
                <Icons.info size={20} style={{ marginRight: '0.5rem' }} />
                <p>{t('vendor.loyalty.pendingApproval')}</p>
              </div>
            )}
            {loyaltyProgram.status === 'rejected' && loyaltyProgram.rejectionReason && (
              <div className="loyalty-program-message rejection-message">
                <Icons.error size={20} style={{ marginRight: '0.5rem' }} />
                <div>
                  <p><strong>{t('common.description')}:</strong></p>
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
                      {t('vendor.loyalty.cancelling')}
                    </>
                  ) : (
                    <>
                      <Icons.cancel size={14} style={{ marginRight: '0.5rem' }} />
                      {t('vendor.loyalty.cancelParticipation')}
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
                      {t('vendor.loyalty.cancelling')}
                    </>
                  ) : (
                    <>
                      <Icons.cancel size={14} style={{ marginRight: '0.5rem' }} />
                      {t('common.cancel')}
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

