import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { vendorParticipationAPI } from '../services/api';
import { Button, Card, Select } from '../components/ui';
import { Icons } from '../utils/icons';
import './MyApplicationsPage.css';

const MyApplicationsPage = () => {
  const { t } = useTranslation();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const fetchApplications = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const response = await vendorParticipationAPI.getMyRequests();
      if (response.success) {
        setApplications(response.requests || []);
      } else {
        setError(response.message || t('common.error'));
      }
    } catch (err) {
      console.error('Error fetching applications:', err);
      setError(err.message || t('common.error'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);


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
      pending: { text: t('vendor.applications.pendingReview'), className: 'status-pending', icon: Icons.time },
      rejected: { text: t('vendor.applications.rejected'), className: 'status-rejected', icon: Icons.close },
      cancelled: { text: t('vendor.applications.cancelled'), className: 'status-cancelled', icon: Icons.close }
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
      alert(t('vendor.applications.cannotCancel'));
      return;
    }

    // Confirm cancellation
    const confirmed = window.confirm(
      t('vendor.applications.confirmCancel')
    );

    if (!confirmed) {
      return;
    }

    try {
      setCancellingId(application.id);
      const response = await vendorParticipationAPI.cancelApplication(application.id, application.type);
      
      if (response.success) {
        alert(t('common.success'));
        fetchApplications(); // Refresh the list
      } else {
        alert(response.message || t('common.error'));
      }
    } catch (err) {
      console.error('Error cancelling application:', err);
      alert(err.message || t('common.error'));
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
          <p>{t('vendor.applications.loading')}</p>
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
          <Button onClick={fetchApplications}>{t('vendor.applications.tryAgain')}</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="my-applications-page">
      <div className="page-header">
        <h1>{t('vendor.applications.title')}</h1>
        <p>{t('vendor.applications.subtitle')}</p>
      </div>

      <div className="filters-section">
        <div className="filter-group">
          <label className="filter-label">{t('vendor.applications.status')}</label>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'all', label: t('vendor.applications.allStatuses') },
              { value: 'pending', label: t('vendor.applications.pending') },
              { value: 'rejected', label: t('vendor.applications.rejected') }
            ]}
          />
        </div>
      </div>

      {filteredApplications.length === 0 ? (
        <div className="empty-state">
          <Icons.list size={64} />
          <p>{t('vendor.applications.noApplications')}</p>
          <p className="empty-hint">{t('vendor.applications.applyToBazaar')}</p>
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
                      <span>{t('vendor.applications.boothSize')}: {app.boothSize}</span>
                    </div>
                    <div className="detail-row">
                      <Icons.people size={16} />
                      <span>{app.attendees?.length || 0} {t('vendor.applications.attendees')}</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="detail-row">
                      <Icons.location size={16} />
                      <span>{t('common.location')}: {app.location}</span>
                    </div>
                    <div className="detail-row">
                      <Icons.calendar size={16} />
                      <span>
                        {formatDate(app.startDate)} - {formatDate(app.endDate)}
                      </span>
                    </div>
                    <div className="detail-row">
                      <span>{app.duration} week(s)</span>
                    </div>
                    <div className="detail-row">
                      <span>{t('vendor.applications.boothSize')}: {app.boothSize}</span>
                    </div>
                    <div className="detail-row">
                      <Icons.people size={16} />
                      <span>{app.attendees?.length || 0} {t('vendor.applications.attendees')}</span>
                    </div>
                  </>
                )}
              </div>


              {app.status === 'rejected' && app.rejectionReason && (
                <div className="rejection-info">
                  <div className="rejection-header">
                    <Icons.warning size={16} />
                    <strong>{t('vendor.applications.rejected')}:</strong>
                  </div>
                  <p className="rejection-reason">{app.rejectionReason}</p>
                  {app.rejectedAt && (
                    <p className="rejection-date">
                      {formatDate(app.rejectedAt)}
                    </p>
                  )}
                </div>
              )}

              <div className="application-footer">
                <span className="submitted-date">
                  {t('vendor.applications.applicationDate')}: {formatDate(app.createdAt)}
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
                        {t('vendor.applications.cancelling')}
                      </>
                    ) : (
                      <>
                        <Icons.cancel size={14} style={{ marginRight: '0.5rem' }} />
                        {t('vendor.applications.cancelApplication')}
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

