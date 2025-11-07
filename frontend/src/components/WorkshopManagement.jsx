import React, { useState, useEffect } from 'react';
import { eventAPI } from '../services/api';
import RoleSelectionModal from './RoleSelectionModal';

const WorkshopManagement = () => {
  const [workshops, setWorkshops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  // Fetch all workshops
  const fetchWorkshops = async () => {
    try {
      setLoading(true);
      const response = await eventAPI.getWorkshops();
      setWorkshops(response.workshops || []);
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

  const handleExportRegistrations = async (eventId, eventName) => {
    try {
      await eventAPI.exportRegistrations(eventId);
      alert(`Registrations for ${eventName} exported successfully!`);
    } catch (error) {
      console.error('Error exporting registrations:', error);
      alert(`Error exporting registrations: ${error.message}`);
    }
  };

  const handleDeleteWorkshop = async (workshopId, workshopName) => {
    if (!window.confirm(`Are you sure you want to delete the workshop "${workshopName}"? This action cannot be undone.`)) {
      return;
    }

    try {
      await eventAPI.deleteWorkshop(workshopId);
      alert('Workshop deleted successfully!');
      fetchWorkshops(); // Refresh the list
    } catch (error) {
      console.error('Error deleting workshop:', error);
      alert(`Error deleting workshop: ${error.message}`);
    }
  };

  const handleArchiveWorkshop = async (workshopId, workshopName) => {
    if (!window.confirm(`Are you sure you want to archive the workshop "${workshopName}"?`)) {
      return;
    }

    try {
      await eventAPI.archiveWorkshop(workshopId);
      alert('Workshop archived successfully!');
      fetchWorkshops(); // Refresh the list
    } catch (error) {
      console.error('Error archiving workshop:', error);
      alert(`Error archiving workshop: ${error.message}`);
    }
  };

  if (loading) {
    return <div className="loading">Loading workshops...</div>;
  }

  return (
    <div className="workshop-management">
      <h2>📋 Workshop Management</h2>
      <p>Manage all workshops in the system</p>

      {message && (
        <div className={`message ${message.includes('Error') ? 'error' : 'success'}`}>
          {message}
        </div>
      )}

      <div className="workshops-list">
        <h3>All Workshops ({workshops.length})</h3>

        {workshops.length === 0 ? (
          <p>No workshops found</p>
        ) : (
          workshops.map((workshop) => (
            <WorkshopCard
              key={workshop._id}
              workshop={workshop}
              onExport={handleExportRegistrations}
              onDelete={handleDeleteWorkshop}
              onArchive={handleArchiveWorkshop}
            />
          ))
        )}
      </div>
    </div>
  );
};

const handleRolesSave = async (selectedRoles) => {
  try {
    // Update local state immediately for better UX
    setAllowedRoles(selectedRoles);
    
    // Call API to update workshop roles in backend
    await eventAPI.updateWorkshopRoles(workshop._id, { allowedRoles: selectedRoles });
    
    console.log('Successfully updated allowed roles for workshop:', workshop._id, selectedRoles);
    
    // Show success message
    alert(`✅ Roles updated successfully for "${workshop.name}"!\n\nSelected roles: ${selectedRoles.join(', ') || 'None'}`);
    
  } catch (error) {
    console.error('Error updating workshop roles:', error);
    
    // Revert local state if API call fails
    setAllowedRoles(workshop.allowedRoles || []);
    
    alert(`❌ Error updating roles: ${error.message}`);
  }
};

// Individual workshop card component
const WorkshopCard = ({ workshop, onExport, onDelete, onArchive }) => {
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
        <button
          className="btn-export"
          onClick={() => onExport(workshop._id, workshop.name)}
        >
          📊 Export Registrations
        </button>

        <button
          onClick={() => setIsModalOpen(true)}
          className="role-btn"
        >
          👥 Manage Roles
        </button>

        <button
          className="btn-archive"
          onClick={() => onArchive(workshop._id, workshop.name)}
          disabled={new Date(workshop.startDate) <= new Date()}
        >
          Archive
        </button>

        <button
          className="btn-delete"
          onClick={() => onDelete(workshop._id, workshop.name)}
          disabled={new Date(workshop.startDate) <= new Date()}
        >
          Delete
        </button>
      </div>

      <RoleSelectionModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleRolesSave}
        initialSelectedRoles={allowedRoles}
      />
    </div>
  );
};

export default WorkshopManagement;
