import React, { useState, useEffect } from 'react';
import { Card, Button, Input } from '../components/ui';
import { bazaarApplicationAPI, boothApplicationAPI } from '../services/api';
import { Icons } from '../utils/icons';
import { Modal } from '../components/ui';
import './VendorApplicationsPage.css';

const VendorApplicationsPage = () => {
  const [bazaarApplications, setBazaarApplications] = useState([]);
  const [boothApplications, setBoothApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedApplication, setSelectedApplication] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [processing, setProcessing] = useState(false);
  const [filterType, setFilterType] = useState('all'); // 'all', 'bazaar', 'booth'
  const [filterStatus, setFilterStatus] = useState('all'); // 'all', 'pending', 'approved', 'rejected'

  useEffect(() => {
    fetchApplications();
  }, []);

  const fetchApplications = async () => {
    try {
      setLoading(true);
      setError('');
      
      const [bazaarResponse, boothResponse] = await Promise.all([
        bazaarApplicationAPI.getAllApplications(),
        boothApplicationAPI.getAllApplications()
      ]);

      setBazaarApplications(bazaarResponse.applications || []);
      setBoothApplications(boothResponse.applications || []);
    } catch (err) {
      console.error('Error fetching applications:', err);
      setError(err.message || 'Failed to fetch vendor applications');
    } finally {
      setLoading(false);
    }
  };

  const handleViewDetails = (application, type) => {
    setSelectedApplication({ ...application, applicationType: type });
    setShowDetailsModal(true);
  };

  const handleApprove = async (application) => {
    if (!window.confirm(`Are you sure you want to approve this ${application.type} application?`)) {
      return;
    }

    try {
      setProcessing(true);
      let response;
      
      if (application.type === 'bazaar') {
        response = await bazaarApplicationAPI.approveApplication(application.id);
      } else {
        response = await boothApplicationAPI.approveApplication(application.id);
      }

      if (response.success) {
        alert('Application approved successfully!');
        await fetchApplications(); // Refresh the list
      }
    } catch (err) {
      console.error('Error approving application:', err);
      alert(err.message || 'Failed to approve application');
    } finally {
      setProcessing(false);
    }
  };

  const handleRejectClick = (application) => {
    setSelectedApplication(application);
    setRejectionReason('');
    setShowRejectModal(true);
  };

  const handleReject = async () => {
    if (!selectedApplication) return;
    
    if (!rejectionReason.trim()) {
      alert('Please provide a rejection reason');
      return;
    }

    try {
      setProcessing(true);
      let response;
      
      if (selectedApplication.type === 'bazaar') {
        response = await bazaarApplicationAPI.rejectApplication(selectedApplication.id, rejectionReason);
      } else {
        response = await boothApplicationAPI.rejectApplication(selectedApplication.id, rejectionReason);
      }

      if (response.success) {
        alert('Application rejected successfully!');
        setShowRejectModal(false);
        setSelectedApplication(null);
        setRejectionReason('');
        await fetchApplications(); // Refresh the list
      }
    } catch (err) {
      console.error('Error rejecting application:', err);
      alert(err.message || 'Failed to reject application');
    } finally {
      setProcessing(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'approved':
        return 'status-badge-approved';
      case 'rejected':
        return 'status-badge-rejected';
      case 'pending':
        return 'status-badge-pending';
      default:
        return 'status-badge-default';
    }
  };

  const getPaymentStatusBadgeClass = (status) => {
    switch (status) {
      case 'paid':
        return 'status-badge-approved';
      case 'pending':
        return 'status-badge-pending';
      default:
        return 'status-badge-default';
    }
  };

  // Filter applications
  const filteredBazaarApps = bazaarApplications.filter(app => {
    if (filterType !== 'all' && filterType !== 'bazaar') return false;
    if (filterStatus !== 'all' && app.status !== filterStatus) return false;
    return true;
  });

  const filteredBoothApps = boothApplications.filter(app => {
    if (filterType !== 'all' && filterType !== 'booth') return false;
    if (filterStatus !== 'all' && app.status !== filterStatus) return false;
    return true;
  });

  const allApplications = [
    ...filteredBazaarApps.map(app => ({ ...app, type: 'bazaar' })),
    ...filteredBoothApps.map(app => ({ ...app, type: 'booth' }))
  ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  if (loading) {
    return (
      <div className="vendor-applications-page">
        <div className="loading-container">
          <Icons.loading size={48} />
          <p>Loading vendor applications...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="vendor-applications-page">
        <div className="error-container">
          <Icons.alertCircle size={48} />
          <p>{error}</p>
          <Button onClick={fetchApplications}>Retry</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="vendor-applications-page">
      <div className="page-header">
        <h1>Vendor Participation Requests</h1>
        <p>View and manage vendor applications for bazaars and booths</p>
      </div>

      {/* Filters */}
      <div className="applications-filters">
        <div className="filter-group">
          <label>Type</label>
          <select 
            value={filterType} 
            onChange={(e) => setFilterType(e.target.value)}
            className="filter-select"
          >
            <option value="all">All Types</option>
            <option value="bazaar">Bazaars</option>
            <option value="booth">Booths</option>
          </select>
        </div>
        <div className="filter-group">
          <label>Status</label>
          <select 
            value={filterStatus} 
            onChange={(e) => setFilterStatus(e.target.value)}
            className="filter-select"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
        <div className="filter-summary">
          <span>Total: {allApplications.length} applications</span>
        </div>
      </div>

      {/* Applications List */}
      {allApplications.length === 0 ? (
        <Card className="empty-state">
          <Icons.inbox size={64} />
          <h3>No applications found</h3>
          <p>No vendor applications match the selected filters.</p>
        </Card>
      ) : (
        <div className="applications-grid">
          {allApplications.map((application) => (
            <Card key={application.id} className="application-card">
              <div className="application-card-header">
                <div className="application-type-badge">
                  {application.type === 'bazaar' ? (
                    <><Icons.bazaar size={20} /> Bazaar</>
                  ) : (
                    <><Icons.storefront size={20} /> Booth</>
                  )}
                </div>
                <span className={`status-badge ${getStatusBadgeClass(application.status)}`}>
                  {application.status}
                </span>
              </div>

              <div className="application-card-body">
                {application.type === 'bazaar' && application.bazaar && (
                  <>
                    <h3>{application.bazaar.name}</h3>
                    <p className="application-location">
                      <Icons.mapPin size={16} /> {application.bazaar.location}
                    </p>
                    <p className="application-dates">
                      <Icons.calendar size={16} /> {formatDate(application.bazaar.startDate)} - {formatDate(application.bazaar.endDate)}
                    </p>
                  </>
                )}

                {application.type === 'booth' && (
                  <>
                    <h3>Platform Booth</h3>
                    <p className="application-location">
                      <Icons.mapPin size={16} /> {application.location || 'N/A'}
                    </p>
                    <p className="application-dates">
                      <Icons.calendar size={16} /> {formatDate(application.startDate)} - {formatDate(application.endDate)}
                    </p>
                    <p className="application-duration">
                      <Icons.clock size={16} /> Duration: {application.duration} week(s)
                    </p>
                  </>
                )}

                <div className="application-vendor-info">
                  <p><strong>Vendor:</strong> {application.vendor?.companyName || 'N/A'}</p>
                  <p><strong>Email:</strong> {application.vendor?.email || 'N/A'}</p>
                </div>

                <div className="application-details">
                  <p><strong>Booth Size:</strong> {application.boothSize || 'N/A'}</p>
                  <p><strong>Attendees:</strong> {application.attendees?.length || 0}</p>
                  {application.status === 'approved' && (
                    <>
                      <p><strong>Fee:</strong> ${application.participationFee || 0}</p>
                      <p className={`payment-status ${getPaymentStatusBadgeClass(application.paymentStatus)}`}>
                        Payment: {application.paymentStatus || 'pending'}
                      </p>
                    </>
                  )}
                </div>

                <p className="application-date">
                  <Icons.clock size={14} /> Applied: {formatDate(application.createdAt)}
                </p>
              </div>

              <div className="application-card-footer">
                <div className="footer-actions">
                  <Button
                    variant="outline"
                    onClick={() => handleViewDetails(application, application.type)}
                    className="view-details-btn"
                  >
                    <Icons.eye size={16} /> View Details
                  </Button>
                  {application.status === 'pending' && (
                    <>
                      <Button
                        variant="primary"
                        onClick={() => handleApprove(application)}
                        disabled={processing}
                        className="approve-btn"
                      >
                        <Icons.check size={16} /> Approve
                      </Button>
                      <Button
                        variant="danger"
                        onClick={() => handleRejectClick(application)}
                        disabled={processing}
                        className="reject-btn"
                      >
                        <Icons.close size={16} /> Reject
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
      {showDetailsModal && selectedApplication && (
        <Modal
          isOpen={showDetailsModal}
          onClose={() => {
            setShowDetailsModal(false);
            setSelectedApplication(null);
          }}
          title={`${selectedApplication.type === 'bazaar' ? 'Bazaar' : 'Booth'} Application Details`}
          size="large"
        >
          <div className="application-details-modal">
            {/* Application Info */}
            <div className="details-section">
              <h3>Application Information</h3>
              <div className="details-grid">
                <div>
                  <strong>Application ID:</strong>
                  <p>{selectedApplication.id}</p>
                </div>
                <div>
                  <strong>Type:</strong>
                  <p>{selectedApplication.type === 'bazaar' ? 'Bazaar' : 'Booth'}</p>
                </div>
                <div>
                  <strong>Status:</strong>
                  <p className={`status-badge ${getStatusBadgeClass(selectedApplication.status)}`}>
                    {selectedApplication.status}
                  </p>
                </div>
                <div>
                  <strong>Applied Date:</strong>
                  <p>{formatDate(selectedApplication.createdAt)}</p>
                </div>
              </div>
            </div>

            {/* Event/Booth Info */}
            <div className="details-section">
              <h3>{selectedApplication.type === 'bazaar' ? 'Bazaar' : 'Booth'} Information</h3>
              {selectedApplication.type === 'bazaar' && selectedApplication.bazaar && (
                <div className="details-grid">
                  <div>
                    <strong>Bazaar Name:</strong>
                    <p>{selectedApplication.bazaar.name}</p>
                  </div>
                  <div>
                    <strong>Location:</strong>
                    <p>{selectedApplication.bazaar.location}</p>
                  </div>
                  <div>
                    <strong>Start Date:</strong>
                    <p>{formatDate(selectedApplication.bazaar.startDate)}</p>
                  </div>
                  <div>
                    <strong>End Date:</strong>
                    <p>{formatDate(selectedApplication.bazaar.endDate)}</p>
                  </div>
                  {selectedApplication.bazaar.description && (
                    <div className="full-width">
                      <strong>Description:</strong>
                      <p>{selectedApplication.bazaar.description}</p>
                    </div>
                  )}
                </div>
              )}

              {selectedApplication.type === 'booth' && (
                <div className="details-grid">
                  <div>
                    <strong>Location:</strong>
                    <p>{selectedApplication.location || 'N/A'}</p>
                  </div>
                  <div>
                    <strong>Start Date:</strong>
                    <p>{formatDate(selectedApplication.startDate)}</p>
                  </div>
                  <div>
                    <strong>End Date:</strong>
                    <p>{formatDate(selectedApplication.endDate)}</p>
                  </div>
                  <div>
                    <strong>Duration:</strong>
                    <p>{selectedApplication.duration} week(s)</p>
                  </div>
                </div>
              )}
            </div>

            {/* Vendor Info */}
            <div className="details-section">
              <h3>Vendor Information</h3>
              <div className="details-grid">
                <div>
                  <strong>Company Name:</strong>
                  <p>{selectedApplication.vendor?.companyName || 'N/A'}</p>
                </div>
                <div>
                  <strong>Email:</strong>
                  <p>{selectedApplication.vendor?.email || 'N/A'}</p>
                </div>
              </div>
              
              {/* Vendor Documents */}
              {(selectedApplication.vendor?.taxCard || selectedApplication.vendor?.logo) && (
                <div className="vendor-documents">
                  <strong>Vendor Documents:</strong>
                  <div className="documents-list">
                    {selectedApplication.vendor?.taxCard && (
                      <div className="document-item">
                        <div className="document-preview">
                          {selectedApplication.vendor.taxCard.startsWith('data:image/') ? (
                            <img 
                              src={selectedApplication.vendor.taxCard} 
                              alt="Tax Card"
                              className="document-image"
                            />
                          ) : (
                            <div className="document-placeholder">
                              <Icons.document size={32} />
                              <span>Tax Card (PDF)</span>
                            </div>
                          )}
                        </div>
                        <div className="document-actions">
                          <Button
                            variant="outline"
                            onClick={() => {
                              const link = document.createElement('a');
                              link.href = selectedApplication.vendor.taxCard;
                              link.download = `tax-card-${selectedApplication.vendor.companyName || 'vendor'}.${selectedApplication.vendor.taxCard.startsWith('data:image/') ? 'png' : 'pdf'}`;
                              link.click();
                            }}
                          >
                            <Icons.download size={16} /> Download Tax Card
                          </Button>
                          {selectedApplication.vendor.taxCard.startsWith('data:image/') && (
                            <Button
                              variant="outline"
                              onClick={() => {
                                const newWindow = window.open();
                                if (newWindow) {
                                  newWindow.document.write(`<img src="${selectedApplication.vendor.taxCard}" style="max-width: 100%; height: auto;" />`);
                                }
                              }}
                            >
                              <Icons.eye size={16} /> View Tax Card
                            </Button>
                          )}
                        </div>
                      </div>
                    )}
                    {selectedApplication.vendor?.logo && (
                      <div className="document-item">
                        <div className="document-preview">
                          <img 
                            src={selectedApplication.vendor.logo} 
                            alt="Company Logo"
                            className="document-image"
                          />
                        </div>
                        <div className="document-actions">
                          <Button
                            variant="outline"
                            onClick={() => {
                              const link = document.createElement('a');
                              link.href = selectedApplication.vendor.logo;
                              link.download = `logo-${selectedApplication.vendor.companyName || 'vendor'}.png`;
                              link.click();
                            }}
                          >
                            <Icons.download size={16} /> Download Logo
                          </Button>
                          <Button
                            variant="outline"
                            onClick={() => {
                              const newWindow = window.open();
                              if (newWindow) {
                                newWindow.document.write(`<img src="${selectedApplication.vendor.logo}" style="max-width: 100%; height: auto;" />`);
                              }
                            }}
                          >
                            <Icons.eye size={16} /> View Logo
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Application Details */}
            <div className="details-section">
              <h3>Application Details</h3>
              <div className="details-grid">
                <div>
                  <strong>Booth Size:</strong>
                  <p>{selectedApplication.boothSize || 'N/A'}</p>
                </div>
                {selectedApplication.type === 'booth' && selectedApplication.locationCoordinates && (
                  <div>
                    <strong>Location Coordinates:</strong>
                    <p>{JSON.stringify(selectedApplication.locationCoordinates)}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Attendees */}
            <div className="details-section">
              <h3>Attendees ({selectedApplication.attendees?.length || 0})</h3>
              {selectedApplication.attendees && selectedApplication.attendees.length > 0 ? (
                <div className="attendees-list">
                  {selectedApplication.attendees.map((attendee, index) => (
                    <div key={index} className="attendee-item">
                      <div className="attendee-info">
                        <p><strong>Name:</strong> {attendee.name || 'N/A'}</p>
                        <p><strong>Email:</strong> {attendee.email || 'N/A'}</p>
                        {attendee.idDocument && (
                          <div className="attendee-id-document">
                            <strong>ID Document:</strong>
                            <div className="id-document-preview">
                              <img 
                                src={attendee.idDocument} 
                                alt={`ID Document for ${attendee.name}`}
                                className="id-document-image"
                              />
                            </div>
                            <div className="document-actions">
                              <Button
                                variant="outline"
                                onClick={() => {
                                  const link = document.createElement('a');
                                  link.href = attendee.idDocument;
                                  link.download = `id-document-${attendee.name || 'attendee'}-${index + 1}.png`;
                                  link.click();
                                }}
                              >
                                <Icons.download size={16} /> Download ID
                              </Button>
                              <Button
                                variant="outline"
                                onClick={() => {
                                  const newWindow = window.open();
                                  if (newWindow) {
                                    newWindow.document.write(`<img src="${attendee.idDocument}" style="max-width: 100%; height: auto;" />`);
                                  }
                                }}
                              >
                                <Icons.eye size={16} /> View ID
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p>No attendees listed</p>
              )}
            </div>

            {/* Payment Info (if approved) */}
            {selectedApplication.status === 'approved' && (
              <div className="details-section">
                <h3>Payment Information</h3>
                <div className="details-grid">
                  <div>
                    <strong>Participation Fee:</strong>
                    <p>${selectedApplication.participationFee || 0}</p>
                  </div>
                  <div>
                    <strong>Payment Status:</strong>
                    <p className={`payment-status ${getPaymentStatusBadgeClass(selectedApplication.paymentStatus)}`}>
                      {selectedApplication.paymentStatus || 'pending'}
                    </p>
                  </div>
                  {selectedApplication.paymentDeadline && (
                    <div>
                      <strong>Payment Deadline:</strong>
                      <p>{formatDate(selectedApplication.paymentDeadline)}</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Approval/Rejection Info */}
            {selectedApplication.status === 'approved' && selectedApplication.approvedBy && (
              <div className="details-section">
                <h3>Approval Information</h3>
                <div className="details-grid">
                  <div>
                    <strong>Approved By:</strong>
                    <p>{selectedApplication.approvedBy.name || selectedApplication.approvedBy.email || 'N/A'}</p>
                  </div>
                  {selectedApplication.approvedAt && (
                    <div>
                      <strong>Approved At:</strong>
                      <p>{formatDate(selectedApplication.approvedAt)}</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {selectedApplication.status === 'rejected' && (
              <div className="details-section">
                <h3>Rejection Information</h3>
                <div className="details-grid">
                  {selectedApplication.rejectedBy && (
                    <div>
                      <strong>Rejected By:</strong>
                      <p>{selectedApplication.rejectedBy.name || selectedApplication.rejectedBy.email || 'N/A'}</p>
                    </div>
                  )}
                  {selectedApplication.rejectedAt && (
                    <div>
                      <strong>Rejected At:</strong>
                      <p>{formatDate(selectedApplication.rejectedAt)}</p>
                    </div>
                  )}
                  {selectedApplication.rejectionReason && (
                    <div className="full-width">
                      <strong>Rejection Reason:</strong>
                      <p className="rejection-reason">{selectedApplication.rejectionReason}</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <Modal.Footer>
            <Button onClick={() => {
              setShowDetailsModal(false);
              setSelectedApplication(null);
            }}>
              Close
            </Button>
          </Modal.Footer>
        </Modal>
      )}

      {/* Reject Modal */}
      {showRejectModal && selectedApplication && (
        <Modal
          isOpen={showRejectModal}
          onClose={() => {
            setShowRejectModal(false);
            setSelectedApplication(null);
            setRejectionReason('');
          }}
          title={`Reject ${selectedApplication.type === 'bazaar' ? 'Bazaar' : 'Booth'} Application`}
        >
          <div className="reject-modal-content">
            <p>
              Are you sure you want to reject this application from{' '}
              <strong>{selectedApplication.vendor?.companyName || 'Unknown Vendor'}</strong>?
            </p>
            <div className="reject-reason-input">
              <label>
                Rejection Reason <span className="required-asterisk">*</span>
              </label>
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Please provide a reason for rejection..."
                rows={4}
                required
                className="reject-reason-textarea"
              />
            </div>
          </div>
          <Modal.Footer>
            <Button
              variant="outline"
              onClick={() => {
                setShowRejectModal(false);
                setSelectedApplication(null);
                setRejectionReason('');
              }}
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
          </Modal.Footer>
        </Modal>
      )}
    </div>
  );
};

export default VendorApplicationsPage;

