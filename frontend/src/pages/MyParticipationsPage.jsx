import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Button } from '../components/ui';
import { vendorParticipationAPI, vendorPaymentAPI } from '../services/api';
import { Icons } from '../utils/icons';
import VendorPaymentModal from '../components/VendorPaymentModal';
import './MyParticipationsPage.css';

const MyParticipationsPage = () => {
  const { t } = useTranslation();
  const [participations, setParticipations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedParticipation, setSelectedParticipation] = useState(null);
  const [walletBalance, setWalletBalance] = useState(0);
  const [cancellingId, setCancellingId] = useState(null);

  useEffect(() => {
    fetchParticipations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchParticipations = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await vendorParticipationAPI.getMyUpcomingParticipations();
      if (response.success) {
        setParticipations(response.participations || []);
      } else {
        setError(response.message || t('common.error'));
      }
    } catch (err) {
      console.error('Error fetching participations:', err);
      setError(err.message || t('common.error'));
    } finally {
      setLoading(false);
    }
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
      upcoming: { text: t('registrations.upcoming'), className: 'status-upcoming' },
      ongoing: { text: t('common.ongoing'), className: 'status-ongoing' },
      completed: { text: t('events.completed'), className: 'status-completed' },
      cancelled: { text: t('vendor.applications.cancelled'), className: 'status-cancelled' }
    };
    const badge = badges[status] || badges.upcoming;
    return <span className={`status-badge ${badge.className}`}>{badge.text}</span>;
  };

  const getPaymentStatusBadge = (status, deadline) => {
    const now = new Date();
    const isOverdue = deadline && new Date(deadline) < now && status === 'pending';
    const actualStatus = isOverdue ? 'overdue' : status;

    const badges = {
      pending: { text: t('vendor.participations.paymentPending'), className: 'payment-status-pending' },
      paid: { text: t('vendor.participations.paid'), className: 'payment-status-paid' },
      overdue: { text: t('vendor.participations.paymentOverdue'), className: 'payment-status-overdue' },
      refunded: { text: t('vendor.participations.refunded'), className: 'payment-status-refunded' }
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
      alert(t('vendor.participations.cannotCancel'));
      return;
    }

    // Confirm cancellation
    const confirmed = window.confirm(
      t('vendor.participations.confirmCancel')
    );

    if (!confirmed) {
      return;
    }

    try {
      setCancellingId(participation.id);
      const response = await vendorParticipationAPI.cancelApplication(participation.id, participation.type);
      
      if (response.success) {
        alert(t('common.success'));
        fetchParticipations(); // Refresh the list
      } else {
        alert(response.message || t('common.error'));
      }
    } catch (err) {
      console.error('Error cancelling participation:', err);
      alert(err.message || t('common.error'));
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
          <p>{t('vendor.participations.loading')}</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="my-participations-page">
        <div className="error-state">
          <p>{error}</p>
          <Button onClick={fetchParticipations} variant="primary">{t('vendor.participations.tryAgain')}</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="my-participations-page">
      <div className="page-header">
        <h1>{t('vendor.participations.title')}</h1>
        <p>{t('vendor.participations.subtitle')}</p>
      </div>

      {participations.length === 0 ? (
        <div className="empty-state">
          <Icons.calendar size={64} />
          <p>{t('vendor.participations.noParticipations')}</p>
          <p className="empty-hint">{t('vendor.participations.applyMessage')}</p>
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
                    {participation.type === 'bazaar' ? t('vendor.participations.bazaarName') : t('vendor.participations.boothSetup')}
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
                        <span>{participation.attendees?.length || 0} {t('vendor.participations.attendees')}</span>
                      </div>
                      <div className="detail-item">
                        <span>{t('vendor.participations.boothSize')}: {participation.boothSize}</span>
                      </div>
                    </div>
                    {participation.bazaar.description && (
                      <p className="participation-description">{participation.bazaar.description}</p>
                    )}
                  </>
                ) : (
                  <>
                    <h3 className="participation-title">{t('vendor.participations.boothSetup')} - {participation.location}</h3>
                    <div className="participation-details">
                      <div className="detail-item">
                        <Icons.location size={16} />
                        <span>{t('common.section')}: {participation.location}</span>
                      </div>
                      <div className="detail-item">
                        <Icons.date size={16} />
                        <span>
                          {formatDateShort(participation.startDate)} - {formatDateShort(participation.endDate)}
                        </span>
                      </div>
                      <div className="detail-item">
                        <span>{t('common.duration')}: {participation.duration} {t('common.weeks')}</span>
                      </div>
                      <div className="detail-item">
                        <span>{t('vendor.participations.boothSize')}: {participation.boothSize}</span>
                      </div>
                      <div className="detail-item">
                        <Icons.people size={16} />
                        <span>{participation.attendees?.length || 0} {t('vendor.participations.attendees')}</span>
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
                        <span>{t('vendor.participations.participationFee')}: ${participation.participationFee.toFixed(2)}</span>
                      </div>
                    )}
                    {participation.paymentDeadline && (
                      <div className="payment-deadline">
                        <span>{t('vendor.participations.paymentDeadline')}: {formatDateShort(participation.paymentDeadline)}</span>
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
                          {t('vendor.participations.payNow')}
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
                              {t('vendor.participations.cancelling')}
                            </>
                          ) : (
                            <>
                              <Icons.cancel size={14} style={{ marginRight: '0.5rem' }} />
                              {t('common.cancel')}
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                    {participation.approvedAt && (
                      <div className="approved-date">
                        <span>{t('common.approved')}: {formatDateShort(participation.approvedAt)}</span>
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

