import React, { useState, useEffect } from 'react';
import { bazaarApplicationAPI, vendorPaymentAPI } from '../services/api';
import { Button, Card } from '../components/ui';
import { Icons } from '../utils/icons';
import VendorPaymentModal from '../components/VendorPaymentModal';
import './MyApplicationsPage.css';

const MyApplicationsPage = () => {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedApplication, setSelectedApplication] = useState(null);

  useEffect(() => {
    fetchApplications();
  }, []);

  const fetchApplications = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await bazaarApplicationAPI.getMyApplications();
      if (response.success) {
        setApplications(response.applications || []);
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

  const handleOpenPaymentModal = async (application) => {
    // Fetch latest payment status
    try {
      const statusResponse = await vendorPaymentAPI.getPaymentStatus(application.id);
      if (statusResponse.success) {
        setSelectedApplication({
          ...application,
          paymentStatus: statusResponse.paymentStatus,
          participationFee: statusResponse.participationFee,
          paymentDeadline: statusResponse.paymentDeadline
        });
        setShowPaymentModal(true);
      } else {
        setSelectedApplication(application);
        setShowPaymentModal(true);
      }
    } catch (err) {
      console.error('Error fetching payment status:', err);
      setSelectedApplication(application);
      setShowPaymentModal(true);
    }
  };

  const handlePaymentSuccess = () => {
    fetchApplications();
    setShowPaymentModal(false);
    setSelectedApplication(null);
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

  const getPaymentStatusBadge = (status, deadline) => {
    const now = new Date();
    const isOverdue = deadline && new Date(deadline) < now && status === 'pending';
    const actualStatus = isOverdue ? 'overdue' : status;

    const badges = {
      pending: { text: 'Payment Pending', className: 'status-pending' },
      paid: { text: 'Paid', className: 'status-paid' },
      overdue: { text: 'Payment Overdue', className: 'status-overdue' },
      refunded: { text: 'Refunded', className: 'status-refunded' }
    };

    const badge = badges[actualStatus] || badges.pending;
    return <span className={`payment-status-badge ${badge.className}`}>{badge.text}</span>;
  };

  const canPay = (application) => {
    return application.status === 'approved' && 
           application.paymentStatus !== 'paid' && 
           (application.participationFee || 0) > 0;
  };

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
        <p>View and manage your bazaar applications</p>
      </div>

      {applications.length === 0 ? (
        <div className="empty-state">
          <Icons.bazaar size={64} />
          <p>You haven't applied to any bazaars yet.</p>
        </div>
      ) : (
        <div className="applications-grid">
          {applications.map((app) => (
            <Card key={app.id} className="application-card">
              <div className="application-header">
                <h3>{app.bazaar?.name || 'Unknown Bazaar'}</h3>
                <span className={`status-badge status-${app.status}`}>
                  {app.status.charAt(0).toUpperCase() + app.status.slice(1)}
                </span>
              </div>

              <div className="application-details">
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
                  <Icons.box size={16} />
                  <span>Booth Size: {app.boothSize}</span>
                </div>
                <div className="detail-row">
                  <Icons.users size={16} />
                  <span>{app.attendees?.length || 0} Attendee(s)</span>
                </div>
              </div>

              {app.status === 'approved' && (
                <div className="payment-section">
                  <div className="payment-info">
                    <p><strong>Participation Fee:</strong> ${(app.participationFee || 0).toFixed(2)}</p>
                    {app.paymentDeadline && (
                      <p><strong>Payment Deadline:</strong> {formatDate(app.paymentDeadline)}</p>
                    )}
                    {getPaymentStatusBadge(app.paymentStatus, app.paymentDeadline)}
                  </div>
                  {canPay(app) && (
                    <Button
                      variant="primary"
                      onClick={() => handleOpenPaymentModal(app)}
                      className="pay-button"
                    >
                      <Icons.creditCard size={16} />
                      Pay Now
                    </Button>
                  )}
                </div>
              )}

              {app.status === 'rejected' && app.rejectionReason && (
                <div className="rejection-section">
                  <p><strong>Rejection Reason:</strong></p>
                  <p>{app.rejectionReason}</p>
                </div>
              )}

              <div className="application-footer">
                <span className="submitted-date">
                  Applied: {formatDate(app.createdAt)}
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}

      {selectedApplication && (
        <VendorPaymentModal
          isOpen={showPaymentModal}
          onClose={() => {
            setShowPaymentModal(false);
            setSelectedApplication(null);
          }}
          applicationId={selectedApplication.id}
          bazaarName={selectedApplication.bazaar?.name || 'Bazaar'}
          amount={selectedApplication.participationFee || 0}
          onPaymentSuccess={handlePaymentSuccess}
        />
      )}
    </div>
  );
};

export default MyApplicationsPage;

