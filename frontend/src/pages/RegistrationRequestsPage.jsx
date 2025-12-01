import React, { useState, useEffect } from 'react';
import { Card, Button, Select, Input, Modal } from '../components/ui';
import { adminAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './RegistrationRequestsPage.css';

const RegistrationRequestsPage = () => {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [assignedRole, setAssignedRole] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    fetchRequests();
  }, []);

  const fetchRequests = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await adminAPI.getPendingRegistrationRequests();
      setRequests(response.requests || []);
    } catch (err) {
      console.error('Error fetching requests:', err);
      setError(err.message || 'Failed to fetch registration requests');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = (request) => {
    setSelectedRequest(request);
    setAssignedRole(request.requestedRole); // Default to requested role
    setShowApproveModal(true);
  };

  const handleReject = (request) => {
    setSelectedRequest(request);
    setRejectionReason('');
    setShowRejectModal(true);
  };

  const confirmApprove = async () => {
    if (!selectedRequest) return;

    // Handle vendor approval differently
    if (selectedRequest.isVendor) {
      try {
        setProcessing(true);
        setMessage({ type: '', text: '' });
        await adminAPI.approveVendor(selectedRequest._id);
        setMessage({ 
          type: 'success', 
          text: `Vendor approved successfully. ${selectedRequest.companyName} can now log in.` 
        });
        setShowApproveModal(false);
        setSelectedRequest(null);
        setAssignedRole('');
        fetchRequests(); // Refresh the list
      } catch (err) {
        setMessage({ 
          type: 'error', 
          text: err.message || 'Failed to approve vendor' 
        });
      } finally {
        setProcessing(false);
      }
      return;
    }

    // Handle registration request approval for other roles
    if (!assignedRole) {
      setMessage({ type: 'error', text: 'Please select a role' });
      return;
    }

    try {
      setProcessing(true);
      setMessage({ type: '', text: '' });
      await adminAPI.approveRegistrationRequest(selectedRequest._id, assignedRole);
      setMessage({ 
        type: 'success', 
        text: `Request approved successfully. Verification email sent to ${selectedRequest.email}.` 
      });
      setShowApproveModal(false);
      setSelectedRequest(null);
      setAssignedRole('');
      fetchRequests(); // Refresh the list
    } catch (err) {
      setMessage({ 
        type: 'error', 
        text: err.message || 'Failed to approve request' 
      });
    } finally {
      setProcessing(false);
    }
  };

  const confirmReject = async () => {
    try {
      setProcessing(true);
      setMessage({ type: '', text: '' });
      
      // Handle vendor rejection differently
      if (selectedRequest.isVendor) {
        await adminAPI.rejectVendor(
          selectedRequest._id, 
          rejectionReason || 'No reason provided'
        );
      } else {
        await adminAPI.rejectRegistrationRequest(
          selectedRequest._id, 
          rejectionReason || 'No reason provided'
        );
      }
      
      setMessage({ 
        type: 'success', 
        text: 'Request rejected successfully.' 
      });
      setShowRejectModal(false);
      setSelectedRequest(null);
      setRejectionReason('');
      fetchRequests(); // Refresh the list
    } catch (err) {
      setMessage({ 
        type: 'error', 
        text: err.message || 'Failed to reject request' 
      });
    } finally {
      setProcessing(false);
    }
  };

  const getRoleLabel = (role) => {
    const roleMap = {
      'student': 'Student',
      'staff': 'Staff',
      'ta': 'TA',
      'professor': 'Professor',
      'vendor': 'Vendor'
    };
    return roleMap[role] || role;
  };

  const getRoleOptionsForRequest = (request) => {
    if (!request) return [];
    if (request.requestedRole === 'student') {
      return [{ value: 'student', label: 'Student' }];
    }
    if (request.requestedRole === 'vendor') {
      return [{ value: 'vendor', label: 'Vendor' }];
    }
    return [
      { value: 'staff', label: 'Staff' },
      { value: 'ta', label: 'TA' },
      { value: 'professor', label: 'Professor' }
    ];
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

  if (loading) {
    return (
      <div className="registration-requests-loading">
        <p>Loading registration requests...</p>
      </div>
    );
  }

  return (
    <div className="registration-requests-page">
      <div className="requests-header">
        <h2>Pending Registration Requests</h2>
        <Button
          variant="secondary"
          size="sm"
          icon={<Icons.refresh size={16} />}
          onClick={fetchRequests}
        >
          Refresh
        </Button>
      </div>

      {message.text && (
        <div className={`message message-${message.type}`}>
          {message.text}
        </div>
      )}

      {error && (
        <div className="message message-error">
          {error}
        </div>
      )}

      {requests.length === 0 ? (
        <Card variant="default" padding="lg">
          <div className="no-requests">
            <Icons.info size={48} />
            <p>No pending registration requests</p>
            <p className="no-requests-subtitle">All registration requests have been processed.</p>
          </div>
        </Card>
      ) : (
        <div className="requests-grid">
          {requests.map((request) => (
            <Card key={request._id} variant="default" padding="lg" className="request-card">
              <div className="request-header">
                <div className="request-user-info">
                  <h3>{request.firstName} {request.lastName}</h3>
                  <p className="request-email">{request.email}</p>
                </div>
                <div className="request-badge request-badge-pending">
                  {getRoleLabel(request.requestedRole)}
                </div>
              </div>

              <div className="request-details">
                <div className="request-detail-item">
                  <span className="detail-label">Requested Role:</span>
                  <span className="detail-value">{getRoleLabel(request.requestedRole)}</span>
                </div>
                <div className="request-detail-item">
                  <span className="detail-label">Submitted:</span>
                  <span className="detail-value">{formatDate(request.createdAt)}</span>
                </div>
                {request.idNumber && (
                  <div className="request-detail-item">
                    <span className="detail-label">ID Number:</span>
                    <span className="detail-value">{request.idNumber}</span>
                  </div>
                )}
                {request.companyName && (
                  <div className="request-detail-item">
                    <span className="detail-label">Company Name:</span>
                    <span className="detail-value">{request.companyName}</span>
                  </div>
                )}
              </div>

              <div className="request-actions">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => handleApprove(request)}
                  icon={<Icons.check size={16} />}
                >
                  Approve
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleReject(request)}
                  icon={<Icons.close size={16} />}
                >
                  Reject
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Approve Modal */}
      {showApproveModal && selectedRequest && (
        <Modal
          isOpen={showApproveModal}
          onClose={() => {
            setShowApproveModal(false);
            setSelectedRequest(null);
            setAssignedRole('');
          }}
          title={selectedRequest.isVendor ? 'Approve Vendor Application' : 'Approve Registration Request'}
        >
          {selectedRequest.isVendor ? (
            <p>Approve vendor application for <strong>{selectedRequest.companyName}</strong> ({selectedRequest.email})?</p>
          ) : (
            <p>Approve registration for <strong>{selectedRequest.firstName} {selectedRequest.lastName}</strong> ({selectedRequest.email})?</p>
          )}
          
          {!selectedRequest.isVendor && (
            <div className="modal-form-group">
              <label>Assign Role:</label>
              <Select
                value={assignedRole}
                onChange={(e) => setAssignedRole(e.target.value)}
                options={getRoleOptionsForRequest(selectedRequest)}
                required
              />
              <p className="form-hint">The user will receive a verification email after approval.</p>
            </div>
          )}
          
          {selectedRequest.isVendor && (
            <div className="modal-form-group">
              <p className="form-hint">The vendor will be able to log in immediately after approval.</p>
            </div>
          )}

          <Modal.Footer>
            <Button
              variant="secondary"
              onClick={() => {
                setShowApproveModal(false);
                setSelectedRequest(null);
                setAssignedRole('');
              }}
              disabled={processing}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={confirmApprove}
              loading={processing}
              disabled={processing || (!selectedRequest.isVendor && !assignedRole)}
            >
              {selectedRequest.isVendor ? 'Approve Vendor' : 'Approve & Send Email'}
            </Button>
          </Modal.Footer>
        </Modal>
      )}

      {/* Reject Modal */}
      {showRejectModal && selectedRequest && (
        <Modal
          isOpen={showRejectModal}
          onClose={() => {
            setShowRejectModal(false);
            setSelectedRequest(null);
            setRejectionReason('');
          }}
          title="Reject Registration Request"
        >
          <p>Reject registration for <strong>{selectedRequest.firstName} {selectedRequest.lastName}</strong> ({selectedRequest.email})?</p>
          
          <div className="modal-form-group">
            <label>Rejection Reason (optional):</label>
            <Input
              type="text"
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Enter reason for rejection..."
            />
          </div>

          <Modal.Footer>
            <Button
              variant="secondary"
              onClick={() => {
                setShowRejectModal(false);
                setSelectedRequest(null);
                setRejectionReason('');
              }}
              disabled={processing}
            >
              Cancel
            </Button>
            <Button
              variant="secondary"
              onClick={confirmReject}
              loading={processing}
              disabled={processing}
            >
              Reject
            </Button>
          </Modal.Footer>
        </Modal>
      )}
    </div>
  );
};

export default RegistrationRequestsPage;

