import React, { useState, useEffect } from 'react';
import { Card, Button, Input } from '../components/ui';
import { loyaltyProgramAPI } from '../services/api';
import { Icons } from '../utils/icons';
import { Modal } from '../components/ui';
import './LoyaltyPartnerApplicationsPage.css';

const LoyaltyPartnerApplicationsPage = () => {
  const [allPartners, setAllPartners] = useState([]);
  const [pendingPartners, setPendingPartners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedPartner, setSelectedPartner] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [processing, setProcessing] = useState(false);
  const [activeTab, setActiveTab] = useState('pending'); // 'pending' or 'all'

  useEffect(() => {
    fetchPartners();
  }, []);

  const fetchPartners = async () => {
    try {
      setLoading(true);
      setError('');
      
      const [allResponse, pendingResponse] = await Promise.all([
        loyaltyProgramAPI.getAllLoyaltyPartnersForAdmin(),
        loyaltyProgramAPI.getPendingLoyaltyPartners()
      ]);

      if (allResponse.success) {
        setAllPartners(allResponse.partners || []);
      }
      if (pendingResponse.success) {
        setPendingPartners(pendingResponse.partners || []);
      }
    } catch (err) {
      console.error('Error fetching loyalty partners:', err);
      setError(err.message || 'Failed to fetch loyalty partner applications');
    } finally {
      setLoading(false);
    }
  };

  const handleViewDetails = (partner) => {
    setSelectedPartner(partner);
    setShowDetailsModal(true);
  };

  const handleApprove = async (partner) => {
    if (!window.confirm(`Are you sure you want to approve ${partner.vendor?.companyName || partner.name}'s loyalty program application?`)) {
      return;
    }

    try {
      setProcessing(true);
      const response = await loyaltyProgramAPI.approveLoyaltyPartner(partner.id);

      if (response.success) {
        alert('Loyalty partner application approved successfully!');
        await fetchPartners(); // Refresh the list
        setShowDetailsModal(false);
      } else {
        alert(response.message || 'Failed to approve application');
      }
    } catch (err) {
      console.error('Error approving loyalty partner:', err);
      alert(err.message || 'Failed to approve application');
    } finally {
      setProcessing(false);
    }
  };

  const handleRejectClick = (partner) => {
    setSelectedPartner(partner);
    setRejectionReason('');
    setShowRejectModal(true);
  };

  const handleReject = async () => {
    if (!selectedPartner) return;
    
    if (!rejectionReason.trim()) {
      alert('Please provide a rejection reason');
      return;
    }

    try {
      setProcessing(true);
      const response = await loyaltyProgramAPI.rejectLoyaltyPartner(selectedPartner.id, rejectionReason);

      if (response.success) {
        alert('Loyalty partner application rejected successfully!');
        await fetchPartners(); // Refresh the list
        setShowRejectModal(false);
        setSelectedPartner(null);
      } else {
        alert(response.message || 'Failed to reject application');
      }
    } catch (err) {
      console.error('Error rejecting loyalty partner:', err);
      alert(err.message || 'Failed to reject application');
    } finally {
      setProcessing(false);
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
      pending: { text: 'Pending', className: 'status-pending', icon: Icons.warning },
      active: { text: 'Active', className: 'status-active', icon: Icons.success },
      rejected: { text: 'Rejected', className: 'status-rejected', icon: Icons.error },
      cancelled: { text: 'Cancelled', className: 'status-cancelled', icon: Icons.cancel },
      inactive: { text: 'Inactive', className: 'status-inactive', icon: Icons.info }
    };
    const badge = badges[status] || badges.pending;
    const IconComponent = badge.icon;
    return (
      <span className={`status-badge ${badge.className}`}>
        {IconComponent && <IconComponent size={14} style={{ marginRight: '0.25rem' }} />}
        {badge.text}
      </span>
    );
  };

  const displayPartners = activeTab === 'pending' ? pendingPartners : allPartners;

  if (loading) {
    return (
      <div className="loyalty-partner-applications-page">
        <div className="loading-state">
          <Icons.loading size={32} />
          <p>Loading loyalty partner applications...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="loyalty-partner-applications-page">
        <div className="error-state">
          <Icons.error size={32} />
          <p>{error}</p>
          <Button onClick={fetchPartners} variant="primary">Retry</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="loyalty-partner-applications-page">
      <div className="page-header">
        <div className="header-content">
          <div className="header-icon">
            <Icons.star size={32} />
          </div>
          <div>
            <h1>Loyalty Partner Applications</h1>
            <p>Manage vendor loyalty program applications</p>
          </div>
        </div>
      </div>

      <div className="tabs">
        <button
          className={`tab ${activeTab === 'pending' ? 'active' : ''}`}
          onClick={() => setActiveTab('pending')}
        >
          <Icons.bell size={18} />
          Pending ({pendingPartners.length})
        </button>
        <button
          className={`tab ${activeTab === 'all' ? 'active' : ''}`}
          onClick={() => setActiveTab('all')}
        >
          <Icons.list size={18} />
          All Partners ({allPartners.length})
        </button>
      </div>

      {displayPartners.length === 0 ? (
        <Card variant="default" padding="lg" className="empty-state-card">
          <div className="empty-state">
            <Icons.star size={64} />
            <h3>No {activeTab === 'pending' ? 'Pending' : ''} Applications</h3>
            <p>
              {activeTab === 'pending' 
                ? 'There are currently no pending loyalty partner applications.'
                : 'No loyalty partner applications found.'}
            </p>
          </div>
        </Card>
      ) : (
        <div className="partners-grid">
          {displayPartners.map((partner) => (
            <Card key={partner.id} variant="default" padding="lg" className="partner-card">
              <div className="partner-header">
                {partner.vendor?.logo ? (
                  <img 
                    src={partner.vendor.logo} 
                    alt={partner.vendor.companyName || partner.name}
                    className="partner-logo"
                  />
                ) : (
                  <div className="partner-logo-placeholder">
                    <Icons.storefront size={32} />
                  </div>
                )}
                <div className="partner-title-section">
                  <h3 className="partner-name">
                    {partner.vendor?.companyName || partner.name}
                  </h3>
                  {getStatusBadge(partner.status)}
                </div>
              </div>

              <div className="partner-content">
                <div className="partner-info">
                  <div className="info-item">
                    <strong>Promo Code:</strong>
                    <span className="promo-code">{partner.promoCode}</span>
                  </div>
                  <div className="info-item">
                    <strong>Discount Rate:</strong>
                    <span>{partner.discountRate}%</span>
                  </div>
                  <div className="info-item">
                    <strong>Category:</strong>
                    <span className="category">{partner.category || 'Other'}</span>
                  </div>
                  <div className="info-item">
                    <strong>Applied:</strong>
                    <span>{formatDate(partner.createdAt)}</span>
                  </div>
                  {partner.approvedAt && (
                    <div className="info-item">
                      <strong>Approved:</strong>
                      <span>{formatDate(partner.approvedAt)}</span>
                    </div>
                  )}
                  {partner.rejectedAt && (
                    <div className="info-item">
                      <strong>Rejected:</strong>
                      <span>{formatDate(partner.rejectedAt)}</span>
                    </div>
                  )}
                  {partner.rejectionReason && (
                    <div className="info-item">
                      <strong>Rejection Reason:</strong>
                      <span className="rejection-reason">{partner.rejectionReason}</span>
                    </div>
                  )}
                </div>

                {partner.termsAndConditions && (
                  <div className="partner-terms">
                    <h4>Terms & Conditions</h4>
                    <p>{partner.termsAndConditions}</p>
                  </div>
                )}

                <div className="partner-actions">
                  <Button
                    variant="secondary"
                    onClick={() => handleViewDetails(partner)}
                    size="sm"
                  >
                    <Icons.eye size={14} style={{ marginRight: '0.5rem' }} />
                    View Details
                  </Button>
                  {partner.status === 'pending' && (
                    <>
                      <Button
                        variant="primary"
                        onClick={() => handleApprove(partner)}
                        disabled={processing}
                        size="sm"
                      >
                        <Icons.check size={14} style={{ marginRight: '0.5rem' }} />
                        Approve
                      </Button>
                      <Button
                        variant="danger"
                        onClick={() => handleRejectClick(partner)}
                        disabled={processing}
                        size="sm"
                      >
                        <Icons.close size={14} style={{ marginRight: '0.5rem' }} />
                        Reject
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Details Modal */}
      {showDetailsModal && selectedPartner && (
        <Modal
          isOpen={showDetailsModal}
          onClose={() => setShowDetailsModal(false)}
          title="Loyalty Partner Details"
        >
          <div className="modal-content">
            <div className="detail-section">
              <h3>Vendor Information</h3>
              <p><strong>Company Name:</strong> {selectedPartner.vendor?.companyName || selectedPartner.name}</p>
              <p><strong>Email:</strong> {selectedPartner.vendor?.email || 'N/A'}</p>
            </div>
            <div className="detail-section">
              <h3>Program Details</h3>
              <p><strong>Promo Code:</strong> <span className="promo-code">{selectedPartner.promoCode}</span></p>
              <p><strong>Discount Rate:</strong> {selectedPartner.discountRate}%</p>
              <p><strong>Category:</strong> {selectedPartner.category || 'Other'}</p>
              <p><strong>Status:</strong> {getStatusBadge(selectedPartner.status)}</p>
            </div>
            {selectedPartner.termsAndConditions && (
              <div className="detail-section">
                <h3>Terms & Conditions</h3>
                <p className="terms-text">{selectedPartner.termsAndConditions}</p>
              </div>
            )}
            {selectedPartner.status === 'pending' && (
              <div className="modal-actions">
                <Button
                  variant="primary"
                  onClick={() => {
                    setShowDetailsModal(false);
                    handleApprove(selectedPartner);
                  }}
                  disabled={processing}
                >
                  <Icons.check size={14} style={{ marginRight: '0.5rem' }} />
                  Approve
                </Button>
                <Button
                  variant="danger"
                  onClick={() => {
                    setShowDetailsModal(false);
                    handleRejectClick(selectedPartner);
                  }}
                  disabled={processing}
                >
                  <Icons.close size={14} style={{ marginRight: '0.5rem' }} />
                  Reject
                </Button>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* Reject Modal */}
      {showRejectModal && selectedPartner && (
        <Modal
          isOpen={showRejectModal}
          onClose={() => setShowRejectModal(false)}
          title="Reject Loyalty Partner Application"
        >
          <div className="modal-content">
            <p>Are you sure you want to reject <strong>{selectedPartner.vendor?.companyName || selectedPartner.name}</strong>'s loyalty program application?</p>
            <div className="form-field">
              <label>Rejection Reason <span className="required">*</span></label>
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Please provide a reason for rejection..."
                rows={4}
                className="form-textarea"
              />
            </div>
            <div className="modal-actions">
              <Button
                variant="secondary"
                onClick={() => setShowRejectModal(false)}
                disabled={processing}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={handleReject}
                disabled={processing || !rejectionReason.trim()}
              >
                {processing ? 'Rejecting...' : 'Reject Application'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default LoyaltyPartnerApplicationsPage;

