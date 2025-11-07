import React, { useState, useEffect } from 'react';
import { eventAPI } from '../services/api';
import RoleSelectionModal from './RoleSelectionModal';

const handleExportRegistrations = async (eventId, eventName) => {
  try {
    await eventAPI.exportRegistrations(eventId);
    alert(`Registrations for ${eventName} exported successfully!`);
  } catch (error) {
    console.error('Error exporting registrations:', error);
    alert(`Error exporting registrations: ${error.message}`);
  }
};

const WorkshopApprovalDashboard = () => {
  const [pendingWorkshops, setPendingWorkshops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  // Fetch pending workshops
  const fetchPendingWorkshops = async () => {
    try {
      setLoading(true);
      const response = await eventAPI.getPendingWorkshops();
      setPendingWorkshops(response.workshops || []);
      setMessage('');
    } catch (error) {
      console.error('Error fetching workshops:', error);
      setMessage('Error loading workshops: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPendingWorkshops();
  }, []);

  // Approve workshop (Req 40)
  const approveWorkshop = async (workshopId) => {
    try {
      await eventAPI.acceptWorkshop(workshopId);
      setMessage('Workshop approved successfully!');
      fetchPendingWorkshops(); // Refresh the list
    } catch (error) {
      console.error('Error approving workshop:', error);
      setMessage('Error approving workshop: ' + error.message);
    }
  };

  // Reject workshop (Req 41)
  const rejectWorkshop = async (workshopId, rejectionReason) => {
    if (!rejectionReason) {
      setMessage('Please provide a rejection reason');
      return;
    }
    
    try {
      await eventAPI.rejectWorkshop(workshopId, rejectionReason);
      setMessage('Workshop rejected successfully!');
      fetchPendingWorkshops(); // Refresh the list
    } catch (error) {
      console.error('Error rejecting workshop:', error);
      setMessage('Error rejecting workshop: ' + error.message);
    }
  };

  // Request edits (Req 42)
  const requestEdits = async (workshopId, revisionNotes) => {
    if (!revisionNotes) {
      setMessage('Please provide revision notes');
      return;
    }
    
    try {
      await eventAPI.requestWorkshopEdits(workshopId, revisionNotes);
      setMessage('Edit request sent successfully!');
      fetchPendingWorkshops(); // Refresh the list
    } catch (error) {
      console.error('Error requesting edits:', error);
      setMessage('Error requesting edits: ' + error.message);
    }
  };

  if (loading) {
    return <div className="loading">Loading workshops...</div>;
  }

  return (
    <div className="workshop-approval-dashboard">
      <h2>📋 Workshop Approval Dashboard</h2>
      <p>Manage workshop submissions from professors</p>
      
      {message && (
        <div className={`message ${message.includes('Error') ? 'error' : 'success'}`}>
          {message}
        </div>
      )}

      <div className="workshops-list">
        <h3>Pending Workshops ({pendingWorkshops.length})</h3>
        
        {pendingWorkshops.length === 0 ? (
          <p>No pending workshops for review</p>
        ) : (
          pendingWorkshops.map((workshop) => (
            <WorkshopCard 
              key={workshop._id}
              workshop={workshop}
              onApprove={approveWorkshop}
              onReject={rejectWorkshop}
              onRequestEdits={requestEdits}
            />
          ))
        )}
      </div>
    </div>
  );
};

// Individual workshop card component
const WorkshopCard = ({ workshop, onApprove, onReject, onRequestEdits }) => {
  const [rejectionReason, setRejectionReason] = useState('');
  const [revisionNotes, setRevisionNotes] = useState('');
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [allowedRoles, setAllowedRoles] = useState(workshop.allowedRoles || []);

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
    // TODO: Implement API call to update workshop allowedRoles
    console.log('Updating allowed roles for workshop:', workshop._id, selectedRoles);
  };

  return (
    <div className="workshop-card">
      <div className="event-status-label">
        <span className={`event-status ${eventStatus.toLowerCase()}`}>
          {eventStatus}
        </span>
      </div>
      <div className="workshop-header">
        <h4>{workshop.name}</h4>
        <span className={`status-badge ${workshop.status.toLowerCase()}`}>
          {workshop.status}
        </span>
      </div>

      <div className="workshop-details">
        <p><strong>Professor:</strong> {workshop.createdBy?.name || 'Unknown'}</p>
        <p><strong>Location:</strong> {workshop.location}</p>
        <p><strong>Dates:</strong> {new Date(workshop.startDate).toLocaleDateString()} - {new Date(workshop.endDate).toLocaleDateString()}</p>
        <p><strong>Budget:</strong> ${workshop.requiredBudget} ({workshop.fundingSource})</p>
        <p><strong>Capacity:</strong> {workshop.capacity} participants</p>
        <p><strong>Description:</strong> {workshop.description}</p>
        <p><strong>Agenda:</strong> {workshop.agenda}</p>

        <div className="allowed-roles-section">
          <p><strong>Allowed Roles:</strong></p>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={allowedRoles.length > 0 ? allowedRoles.map(role => role.charAt(0).toUpperCase() + role.slice(1)).join(', ') : 'No roles selected'}
              readOnly
              className="form-input flex-1"
            />
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
            >
              Role selection
            </button>
          </div>
        </div>

        {workshop.rejectionReason && (
          <p className="rejection-reason">
            <strong>Rejection Reason:</strong> {workshop.rejectionReason}
          </p>
        )}

        {workshop.revisionNotes && (
          <p className="revision-notes">
            <strong>Revision Notes:</strong> {workshop.revisionNotes}
          </p>
        )}
      </div>

      <div className="workshop-actions">
        {/* Approve Button (Req 40) */}
        <button
          className="btn-approve"
          onClick={() => onApprove(workshop._id)}
        >
          ✅ Approve & Publish
        </button>

        {/* Reject Button (Req 41) */}
        <button
          className="btn-reject"
          onClick={() => setShowRejectForm(!showRejectForm)}
        >
          ❌ Reject
        </button>

        {/* Request Edits Button (Req 42) */}
        <button
          className="btn-edit"
          onClick={() => setShowEditForm(!showEditForm)}
        >
          ✏️ Request Edits
        </button>

        {/* Export Registrations Button */}
        <button
          className="export-btn"
          onClick={() => handleExportRegistrations(workshop._id, workshop.name)}
        >
          📊 Export Registrations
        </button>
      </div>

      {/* Reject Form */}
      {showRejectForm && (
        <div className="action-form">
          <textarea
            placeholder="Enter rejection reason..."
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            rows="3"
          />
          <button
            onClick={() => {
              onReject(workshop._id, rejectionReason);
              setRejectionReason('');
              setShowRejectForm(false);
            }}
            disabled={!rejectionReason.trim()}
          >
            Confirm Reject
          </button>
          <button onClick={() => setShowRejectForm(false)}>Cancel</button>
        </div>
      )}

      {/* Request Edits Form */}
      {showEditForm && (
        <div className="action-form">
          <textarea
            placeholder="Enter revision notes for the professor..."
            value={revisionNotes}
            onChange={(e) => setRevisionNotes(e.target.value)}
            rows="3"
          />
          <button
            onClick={() => {
              onRequestEdits(workshop._id, revisionNotes);
              setRevisionNotes('');
              setShowEditForm(false);
            }}
            disabled={!revisionNotes.trim()}
          >
            Send Edit Request
          </button>
          <button onClick={() => setShowEditForm(false)}>Cancel</button>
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