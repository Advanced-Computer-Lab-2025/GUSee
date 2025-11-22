import React, { useState, useEffect } from 'react';
import { eventAPI } from '../services/api';
import RoleSelectionModal from './RoleSelectionModal';
import NotificationBell from './NotificationBell';
import '../styles/WorkshopApproval.css';

const WorkshopApprovalDashboard = () => {
  const [workshops, setWorkshops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [activeTab, setActiveTab] = useState('pending');

  // Fetch all workshops and filter by status
  const fetchWorkshops = async () => {
    try {
      setLoading(true);
      const response = await eventAPI.getAllWorkshops();
      const allWorkshops = response.workshops || [];
      setWorkshops(allWorkshops);
      setMessage('');
    } catch (error) {
      console.error('Error fetching workshops:', error);
      setMessage('Error loading workshops: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWorkshops();
  }, []);

  // Filter workshops based on active tab
  const filteredWorkshops = workshops.filter(workshop => {
    const status = workshop.status?.toString().toLowerCase();
    if (activeTab === 'pending') {
      return status === 'pending' || status === 'under review';
    } else {
      return status === 'approved' || status === 'accepted' || status === 'published';
    }
  });

  // Approve workshop
  const approveWorkshop = async (workshopId) => {
    try {
      await eventAPI.acceptWorkshop(workshopId);
      setMessage('Workshop approved successfully!');
      fetchWorkshops();
    } catch (error) {
      console.error('Error approving workshop:', error);
      setMessage('Error approving workshop: ' + error.message);
    }
  };

  // Reject workshop
  const rejectWorkshop = async (workshopId, rejectionReason) => {
    if (!rejectionReason) {
      setMessage('Please provide a rejection reason');
      return;
    }
    
    try {
      await eventAPI.rejectWorkshop(workshopId, rejectionReason);
      setMessage('Workshop rejected successfully!');
      fetchWorkshops();
    } catch (error) {
      console.error('Error rejecting workshop:', error);
      setMessage('Error rejecting workshop: ' + error.message);
    }
  };

  // Request edits
  const requestEdits = async (workshopId, revisionNotes) => {
    if (!revisionNotes) {
      setMessage('Please provide revision notes');
      return;
    }
    
    try {
      await eventAPI.requestWorkshopEdits(workshopId, revisionNotes);
      setMessage('Edit request sent successfully!');
      fetchWorkshops();
    } catch (error) {
      console.error('Error requesting edits:', error);
      setMessage('Error requesting edits: ' + error.message);
    }
  };

  // Export registrations
  const handleExportRegistrations = async (workshopId, workshopName) => {
    try {
      await eventAPI.exportRegistrations(workshopId);
      alert(`Registrations for ${workshopName} exported successfully!`);
    } catch (error) {
      console.error('Error exporting registrations:', error);
      alert(`Error exporting registrations: ${error.message}`);
    }
  };

  // Update workshop roles
  const updateWorkshopRoles = async (workshopId, selectedRoles) => {
    try {
      await eventAPI.updateWorkshopRoles(workshopId, { allowedRoles: selectedRoles });
      setMessage('Roles updated successfully!');
      fetchWorkshops();
    } catch (error) {
      console.error('Error updating roles:', error);
      setMessage('Error updating roles: ' + error.message);
    }
  };

  // Archive workshop
  const handleArchiveWorkshop = async (workshopId, workshopName) => {
    try {
      await eventAPI.archiveWorkshop(workshopId);
      setMessage(`Workshop "${workshopName}" archived successfully!`);
      fetchWorkshops();
    } catch (error) {
      console.error('Error archiving workshop:', error);
      setMessage('Error archiving workshop: ' + error.message);
    }
  };

  // Delete workshop
  const handleDeleteWorkshop = async (workshopId, workshopName) => {
    if (!window.confirm(`Are you sure you want to delete "${workshopName}"? This action cannot be undone.`)) {
      return;
    }

    try {
      await eventAPI.deleteWorkshop(workshopId);
      setMessage(`Workshop "${workshopName}" deleted successfully!`);
      fetchWorkshops();
    } catch (error) {
      console.error('Error deleting workshop:', error);
      setMessage('Error deleting workshop: ' + error.message);
    }
  };

  if (loading && workshops.length === 0) {
    return <div className="loading">Loading workshops...</div>;
  }

  const pendingCount = workshops.filter(w => 
    w.status?.toString().toLowerCase() === 'pending' || 
    w.status?.toString().toLowerCase() === 'under review'
  ).length;

  const approvedCount = workshops.filter(w => 
    w.status?.toString().toLowerCase() === 'approved' || 
    w.status?.toString().toLowerCase() === 'accepted' ||
    w.status?.toString().toLowerCase() === 'published'
  ).length;

  return (
    <div className="workshop-approval-dashboard">
      <div className="dashboard-header">
        <h2>📋 Workshop Approval Dashboard</h2>
        <NotificationBell />
        <p>Manage workshop submissions from professors</p>
      </div>
      
      {message && (
        <div className={`message ${message.includes('Error') ? 'error' : 'success'}`}>
          {message}
        </div>
      )}

      <div className="tab-navigation">
        <button 
          className={`tab-button ${activeTab === 'pending' ? 'active' : ''}`}
          onClick={() => setActiveTab('pending')}
        >
          Pending Review ({pendingCount})
        </button>
        <button 
          className={`tab-button ${activeTab === 'approved' ? 'active' : ''}`}
          onClick={() => setActiveTab('approved')}
        >
          Approved Workshops ({approvedCount})
        </button>
      </div>

      <div className="workshops-list">
        {filteredWorkshops.length === 0 ? (
          <div className="empty-state">
            <p>No {activeTab} workshops found</p>
          </div>
        ) : (
          filteredWorkshops.map((workshop) => (
            <WorkshopCard 
              key={workshop._id}
              workshop={workshop}
              onApprove={approveWorkshop}
              onReject={rejectWorkshop}
              onRequestEdits={requestEdits}
              onExportRegistrations={handleExportRegistrations}
              onUpdateRoles={updateWorkshopRoles}
              onArchive={handleArchiveWorkshop}
              onDelete={handleDeleteWorkshop}
              isPendingTab={activeTab === 'pending'}
            />
          ))
        )}
      </div>
    </div>
  );
};

// Individual workshop card component
const WorkshopCard = ({ 
  workshop, 
  onApprove, 
  onReject, 
  onRequestEdits, 
  onExportRegistrations,
  onUpdateRoles,
  onArchive,
  onDelete,
  isPendingTab
}) => {
  const [rejectionReason, setRejectionReason] = useState('');
  const [revisionNotes, setRevisionNotes] = useState('');
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [allowedRoles, setAllowedRoles] = useState(workshop.allowedRoles || []);

  // Robust status detection
  const getWorkshopStatus = () => {
    const status = workshop.status?.toString().toLowerCase().trim();
    return status;
  };

  const workshopStatus = getWorkshopStatus();
  const isPending = workshopStatus === 'pending' || workshopStatus === 'under review';
  const isApproved = workshopStatus === 'approved' || workshopStatus === 'accepted' || workshopStatus === 'published';

  // Determine event status based on dates
  const getEventStatus = () => {
    const now = new Date();
    const startDate = new Date(workshop.startDate);
    const endDate = new Date(workshop.endDate);

    if (now >= startDate && now <= endDate) {
      return 'Live';
    } else if (now < startDate) {
      return 'Upcoming';
    } else {
      return 'Archived';
    }
  };

  const eventStatus = getEventStatus();

  const handleRolesSave = (selectedRoles) => {
    setAllowedRoles(selectedRoles);
    onUpdateRoles(workshop._id, selectedRoles);
    setIsModalOpen(false);
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
  };

  const canEdit = eventStatus === 'Upcoming';
  const canDelete = eventStatus === 'Archived';

  return (
    <div className="workshop-card">
      <div className="workshop-header">
        <div className="workshop-title-section">
          <h4>{workshop.name}</h4>
          <div className="status-badges">
            <span className={`event-status ${eventStatus.toLowerCase()}`}>
              {eventStatus}
            </span>
            <span className={`approval-status ${workshopStatus}`}>
              {workshop.status}
            </span>
          </div>
        </div>
      </div>

      <div className="workshop-details">
        <div className="detail-row">
          <span className="detail-label">Professor:</span>
          <span className="detail-value">
            {workshop.createdBy?.name || workshop.createdBy?.firstName || 'Unknown'}
          </span>
        </div>
        <div className="detail-row">
          <span className="detail-label">Location:</span>
          <span className="detail-value">{workshop.location}</span>
        </div>
        <div className="detail-row">
          <span className="detail-label">Dates:</span>
          <span className="detail-value">
            {formatDate(workshop.startDate)} - {formatDate(workshop.endDate)}
          </span>
        </div>
        <div className="detail-row">
          <span className="detail-label">Budget:</span>
          <span className="detail-value">${workshop.requiredBudget} ({workshop.fundingSource})</span>
        </div>
        <div className="detail-row">
          <span className="detail-label">Capacity:</span>
          <span className="detail-value">{workshop.capacity} participants</span>
        </div>
        <div className="detail-row">
          <span className="detail-label">Description:</span>
          <span className="detail-value">{workshop.description}</span>
        </div>
        {workshop.agenda && (
          <div className="detail-row">
            <span className="detail-label">Agenda:</span>
            <span className="detail-value">{workshop.agenda}</span>
          </div>
        )}

        <div className="allowed-roles-section">
          <div className="detail-row">
            <span className="detail-label">Allowed Roles:</span>
            <div className="roles-input-section">
              <input
                type="text"
                value={allowedRoles.length > 0 ? 
                  allowedRoles.map(role => role.charAt(0).toUpperCase() + role.slice(1)).join(', ') : 
                  'All roles allowed'
                }
                readOnly
                className="roles-display"
              />
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="role-selection-btn"
                disabled={!isApproved} // Only enable for approved workshops
              >
                Manage Roles
              </button>
            </div>
          </div>
        </div>

        {workshop.rejectionReason && (
          <div className="detail-row warning">
            <span className="detail-label">Rejection Reason:</span>
            <span className="detail-value">{workshop.rejectionReason}</span>
          </div>
        )}

        {workshop.revisionNotes && (
          <div className="detail-row info">
            <span className="detail-label">Revision Notes:</span>
            <span className="detail-value">{workshop.revisionNotes}</span>
          </div>
        )}
      </div>

      {/* PENDING WORKSHOPS - Show only approval buttons */}
      {isPending && (
        <div className="workshop-actions">
          <button
            className="btn btn-approve"
            onClick={() => onApprove(workshop._id)}
          >
            ✅ Approve & Publish
          </button>

          <button
            className="btn btn-reject"
            onClick={() => setShowRejectForm(!showRejectForm)}
          >
            ❌ Reject
          </button>

          <button
            className="btn btn-edit"
            onClick={() => setShowEditForm(!showEditForm)}
          >
            ✏️ Request Edits
          </button>
        </div>
      )}

      {/* APPROVED WORKSHOPS - Show management buttons */}
      {isApproved && (
        <div className="workshop-actions">
          <button
            className="btn btn-export"
            onClick={() => onExportRegistrations(workshop._id, workshop.name)}
          >
            📊 Export Registrations
          </button>

          <button
            className="btn btn-roles"
            onClick={() => setIsModalOpen(true)}
          >
            👥 Manage Roles
          </button>

          <button
            className="btn btn-archive"
            onClick={() => onArchive(workshop._id, workshop.name)}
            disabled={eventStatus === 'Live'}
          >
            {eventStatus === 'Live' ? '📁 Cannot Archive (Live)' : '📁 Archive'}
          </button>

          <button
            className="btn btn-delete"
            onClick={() => onDelete(workshop._id, workshop.name)}
            disabled={!canDelete}
          >
            {canDelete ? '🗑️ Delete' : '🗑️ Cannot Delete'}
          </button>
        </div>
      )}

      {/* Reject Form - Only show for pending workshops */}
      {showRejectForm && isPending && (
        <div className="action-form">
          <h5>Rejection Reason</h5>
          <textarea
            placeholder="Enter rejection reason for the professor..."
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            rows="3"
            className="form-textarea"
          />
          <div className="form-actions">
            <button
              onClick={() => {
                onReject(workshop._id, rejectionReason);
                setRejectionReason('');
                setShowRejectForm(false);
              }}
              disabled={!rejectionReason.trim()}
              className="btn btn-confirm-reject"
            >
              Confirm Rejection
            </button>
            <button 
              onClick={() => setShowRejectForm(false)}
              className="btn btn-cancel"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Request Edits Form - Only show for pending workshops */}
      {showEditForm && isPending && (
        <div className="action-form">
          <h5>Revision Notes</h5>
          <textarea
            placeholder="Enter revision notes for the professor..."
            value={revisionNotes}
            onChange={(e) => setRevisionNotes(e.target.value)}
            rows="3"
            className="form-textarea"
          />
          <div className="form-actions">
            <button
              onClick={() => {
                onRequestEdits(workshop._id, revisionNotes);
                setRevisionNotes('');
                setShowEditForm(false);
              }}
              disabled={!revisionNotes.trim()}
              className="btn btn-confirm-edit"
            >
              Send Edit Request
            </button>
            <button 
              onClick={() => setShowEditForm(false)}
              className="btn btn-cancel"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <RoleSelectionModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleRolesSave}
        initialSelectedRoles={allowedRoles}
      />
    </div>
  );
};

export default WorkshopApprovalDashboard;