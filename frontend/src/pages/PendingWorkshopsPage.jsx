import React, { useState, useEffect } from 'react';
import { Card, Button, Input } from '../components/ui';
import { workshopAPI } from '../services/api';
import { Icons } from '../utils/icons';
import { Modal } from '../components/ui';
import './PendingWorkshopsPage.css';

const PendingWorkshopsPage = () => {
  const [workshops, setWorkshops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedWorkshop, setSelectedWorkshop] = useState(null);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showRequestEditsModal, setShowRequestEditsModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [editRequestReason, setEditRequestReason] = useState('');
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    fetchPendingWorkshops();
  }, []);

  const fetchPendingWorkshops = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await workshopAPI.getPendingWorkshops();
      setWorkshops(response.workshops || []);
    } catch (err) {
      console.error('Error fetching pending workshops:', err);
      setError(err.message || 'Failed to fetch pending workshops');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async () => {
    if (!selectedWorkshop) return;

    const workshopId = selectedWorkshop._id || selectedWorkshop.id;
    if (!workshopId) {
      alert('Invalid workshop ID');
      return;
    }

    try {
      setProcessing(true);
      await workshopAPI.approveWorkshop(workshopId);
      setShowApproveModal(false);
      setSelectedWorkshop(null);
      await fetchPendingWorkshops(); // Refresh list
    } catch (err) {
      console.error('Error approving workshop:', err);
      alert(err.message || 'Failed to approve workshop');
    } finally {
      setProcessing(false);
    }
  };

  const handleReject = async () => {
    if (!selectedWorkshop) return;

    const workshopId = selectedWorkshop._id || selectedWorkshop.id;
    if (!workshopId) {
      alert('Invalid workshop ID');
      return;
    }

    try {
      setProcessing(true);
      await workshopAPI.rejectWorkshop(workshopId, rejectionReason);
      setShowRejectModal(false);
      setSelectedWorkshop(null);
      setRejectionReason('');
      await fetchPendingWorkshops(); // Refresh list
    } catch (err) {
      console.error('Error rejecting workshop:', err);
      alert(err.message || 'Failed to reject workshop');
    } finally {
      setProcessing(false);
    }
  };

  const handleRequestEdits = async () => {
    if (!selectedWorkshop) return;

    const workshopId = selectedWorkshop._id || selectedWorkshop.id;
    if (!workshopId) {
      alert('Invalid workshop ID');
      return;
    }

    try {
      setProcessing(true);
      await workshopAPI.requestEdits(workshopId, editRequestReason);
      setShowRequestEditsModal(false);
      setSelectedWorkshop(null);
      setEditRequestReason('');
      await fetchPendingWorkshops(); // Refresh list
    } catch (err) {
      console.error('Error requesting edits:', err);
      alert(err.message || 'Failed to request edits');
    } finally {
      setProcessing(false);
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

  const formatDateOnly = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getCreatorName = (createdBy) => {
    if (!createdBy) return 'Unknown';
    if (typeof createdBy === 'object') {
      return `${createdBy.firstName || ''} ${createdBy.lastName || ''}`.trim() || createdBy.email || 'Unknown';
    }
    return createdBy;
  };

  if (loading) {
    return (
      <div className="pending-workshops-page">
        <div className="loading-state">
          <p>Loading pending workshops...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="pending-workshops-page">
        <div className="error-state">
          <p>{error}</p>
          <Button onClick={fetchPendingWorkshops} variant="primary">Retry</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="pending-workshops-page">
      <div className="page-header">
        <h1>Pending Workshop Approvals</h1>
        <p>Review and approve or reject workshops created by professors</p>
      </div>

      <div className="workshops-stats">
        <p>Found {workshops.length} pending workshop{workshops.length !== 1 ? 's' : ''}</p>
      </div>

      {workshops.length === 0 ? (
        <div className="empty-state">
          <Icons.workshop size={64} />
          <p>No pending workshops to review</p>
        </div>
      ) : (
        <div className="workshops-grid">
          {workshops.map(workshop => (
            <Card key={workshop._id || workshop.id} variant="default" padding="lg" className="workshop-card">
              <div className="workshop-header">
                <div className="workshop-icon-wrapper">
                  <Icons.workshop size={32} />
                </div>
                <div className="workshop-title-section">
                  <h3 className="workshop-name">{workshop.name}</h3>
                  <div className="workshop-meta">
                    <span className="workshop-status status-pending">Pending Approval</span>
                  </div>
                </div>
              </div>

              <div className="workshop-content">
                <div className="workshop-field">
                  <strong>Created By:</strong>
                  <p>{getCreatorName(workshop.createdBy)}</p>
                </div>

                <div className="workshop-field">
                  <strong>Location:</strong>
                  <p>{workshop.location}</p>
                </div>

                <div className="workshop-field">
                  <strong>Faculty Responsible:</strong>
                  <p>{workshop.facultyResponsible}</p>
                </div>

                {workshop.participatingProfessors && workshop.participatingProfessors.length > 0 && (
                  <div className="workshop-field">
                    <strong>Participating Professors:</strong>
                    <p>{workshop.participatingProfessors.join(', ')}</p>
                  </div>
                )}

                <div className="workshop-details-grid">
                  <div className="workshop-detail">
                    <strong>Start Date:</strong>
                    <span>{formatDate(workshop.startDate)}</span>
                  </div>
                  <div className="workshop-detail">
                    <strong>End Date:</strong>
                    <span>{formatDate(workshop.endDate)}</span>
                  </div>
                  <div className="workshop-detail">
                    <strong>Registration Deadline:</strong>
                    <span>{formatDate(workshop.registrationDeadline)}</span>
                  </div>
                  <div className="workshop-detail">
                    <strong>Capacity:</strong>
                    <span>{workshop.capacity}</span>
                  </div>
                  <div className="workshop-detail">
                    <strong>Required Budget:</strong>
                    <span>${workshop.requiredBudget?.toFixed(2) || '0.00'}</span>
                  </div>
                  <div className="workshop-detail">
                    <strong>Funding Source:</strong>
                    <span>{workshop.fundingSource === 'GUC' ? 'GUC' : 'External'}</span>
                  </div>
                </div>

                {workshop.description && (
                  <div className="workshop-field">
                    <strong>Description:</strong>
                    <p>{workshop.description}</p>
                  </div>
                )}

                {workshop.fullAgenda && (
                  <div className="workshop-field">
                    <strong>Full Agenda:</strong>
                    <p className="workshop-agenda">{workshop.fullAgenda}</p>
                  </div>
                )}

                {workshop.extraRequiredResources && (
                  <div className="workshop-field">
                    <strong>Extra Required Resources:</strong>
                    <p>{workshop.extraRequiredResources}</p>
                  </div>
                )}

                <div className="workshop-field">
                  <strong>Submitted:</strong>
                  <p>{formatDate(workshop.createdAt)}</p>
                </div>
              </div>

              <div className="workshop-actions">
                <Button
                  variant="primary"
                  onClick={() => {
                    setSelectedWorkshop(workshop);
                    setShowApproveModal(true);
                  }}
                >
                  <Icons.check size={16} style={{ marginRight: '0.5rem' }} />
                  Approve & Publish
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSelectedWorkshop(workshop);
                    setShowRequestEditsModal(true);
                  }}
                >
                  <Icons.edit size={16} style={{ marginRight: '0.5rem' }} />
                  Request Edits
                </Button>
                <Button
                  variant="danger"
                  onClick={() => {
                    setSelectedWorkshop(workshop);
                    setShowRejectModal(true);
                  }}
                >
                  <Icons.close size={16} style={{ marginRight: '0.5rem' }} />
                  Reject
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Approve Modal */}
      <Modal
        isOpen={showApproveModal}
        onClose={() => {
          setShowApproveModal(false);
          setSelectedWorkshop(null);
        }}
        title="Approve Workshop"
      >
        <div className="modal-content">
          <p>Are you sure you want to approve and publish this workshop?</p>
          {selectedWorkshop && (
            <div className="modal-workshop-info">
              <strong>{selectedWorkshop.name}</strong>
              <p>Location: {selectedWorkshop.location}</p>
              <p>Start Date: {formatDate(selectedWorkshop.startDate)}</p>
            </div>
          )}
          <div className="modal-actions">
            <Button
              variant="secondary"
              onClick={() => {
                setShowApproveModal(false);
                setSelectedWorkshop(null);
              }}
              disabled={processing}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={handleApprove}
              loading={processing}
              disabled={processing}
            >
              Approve & Publish
            </Button>
          </div>
        </div>
      </Modal>

      {/* Reject Modal */}
      <Modal
        isOpen={showRejectModal}
        onClose={() => {
          setShowRejectModal(false);
          setSelectedWorkshop(null);
          setRejectionReason('');
        }}
        title="Reject Workshop"
      >
        <div className="modal-content">
          <p>Are you sure you want to reject this workshop?</p>
          {selectedWorkshop && (
            <div className="modal-workshop-info">
              <strong>{selectedWorkshop.name}</strong>
            </div>
          )}
          <div className="form-group">
            <label className="input-label">Rejection Reason (Optional)</label>
            <textarea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Enter reason for rejection..."
              rows={4}
              className="textarea"
            />
          </div>
          <div className="modal-actions">
            <Button
              variant="secondary"
              onClick={() => {
                setShowRejectModal(false);
                setSelectedWorkshop(null);
                setRejectionReason('');
              }}
              disabled={processing}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={handleReject}
              loading={processing}
              disabled={processing}
            >
              Reject Workshop
            </Button>
          </div>
        </div>
      </Modal>

      {/* Request Edits Modal */}
      <Modal
        isOpen={showRequestEditsModal}
        onClose={() => {
          setShowRequestEditsModal(false);
          setSelectedWorkshop(null);
          setEditRequestReason('');
        }}
        title="Request Edits"
      >
        <div className="modal-content">
          <p>Please provide feedback on what needs to be edited in this workshop.</p>
          {selectedWorkshop && (
            <div className="modal-workshop-info">
              <strong>{selectedWorkshop.name}</strong>
              <p>Location: {selectedWorkshop.location}</p>
              <p>Start Date: {formatDate(selectedWorkshop.startDate)}</p>
            </div>
          )}
          <div className="form-group">
            <label className="input-label">Edit Request Details <span className="required">*</span></label>
            <textarea
              value={editRequestReason}
              onChange={(e) => setEditRequestReason(e.target.value)}
              placeholder="Please specify what needs to be edited (e.g., budget too high, dates conflict, missing information, etc.)..."
              rows={5}
              className="textarea"
              required
            />
            {!editRequestReason.trim() && (
              <p className="error-text" style={{ fontSize: '0.75rem', marginTop: '0.25rem', color: '#ef4444' }}>
                Please provide details about what needs to be edited
              </p>
            )}
          </div>
          <div className="modal-actions">
            <Button
              variant="secondary"
              onClick={() => {
                setShowRequestEditsModal(false);
                setSelectedWorkshop(null);
                setEditRequestReason('');
              }}
              disabled={processing}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={handleRequestEdits}
              loading={processing}
              disabled={processing || !editRequestReason.trim()}
            >
              Request Edits
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default PendingWorkshopsPage;

