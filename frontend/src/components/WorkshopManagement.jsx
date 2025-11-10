import React, { useState, useEffect } from 'react';
import { eventAPI } from '../services/api';
import RoleSelectionModal from './RoleSelectionModal';
import axios from "axios";


const WorkshopManagement = () => {
  const [workshops, setWorkshops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [registrations, setRegistrations] = useState([]);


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
  fetchWorkshops(); // Fetch all workshops when component mounts
  axios.get('/api/secure/registrations/mine', { withCredentials: true })
    .then(res => setRegistrations(res.data.registrations || []))
    .catch(err => console.error("Failed to fetch registrations", err));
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
              registrations={registrations}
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



// Individual workshop card component
const WorkshopCard = ({ workshop, registrations, onExport, onDelete, onArchive }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [allowedRoles, setAllowedRoles] = useState(workshop.allowedRoles || []);

// --- Requirement 1: Cancel & Refund ---
const handleCancel = async (registrationId, workshopStartDate) => {
  const daysUntilStart = (new Date(workshopStartDate) - new Date()) / (1000 * 60 * 60 * 24);
  if (daysUntilStart < 14) {
    alert("❌ Cancellation is only allowed if there are at least 2 weeks until the event.");
    return;
  }

  if (!window.confirm("Are you sure you want to cancel this workshop registration? The amount will be refunded to your wallet.")) return;

  try {
    const res = await axios.post(`/api/secure/registrations/cancel/${registrationId}`, {}, { withCredentials: true });
    alert(`✅ ${res.data.message}\nNew wallet balance: $${res.data.wallet}`);
    window.location.reload();
  } catch (err) {
    alert(err.response?.data?.message || "Cancellation failed");
  }
};


// --- Requirement 3: Request Certificate ---
function handleCertificate(registrationId) {
  axios
    .post(`/api/secure/registrations/send-certificate/${registrationId}`, {}, { withCredentials: true })
    .then((res) => {
      alert("🎓 Certificate request sent! Check your email.");
    })
    .catch((err) => {
      alert(err.response?.data?.message || "Failed to request certificate");
    });
}

  // --- Calculate how many days until the workshop starts (for 2-week cancel rule)
  const daysUntilStart = (new Date(workshop.startDate) - new Date()) / (1000 * 60 * 60 * 24);
  const canCancel = daysUntilStart >= 14; // true if 14+ days left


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

        {/* --- Requirement 1 & 3: Cancel & Certificate --- */}
    {(() => {
      // find the logged-in student's registration for this workshop
      const registration = registrations.find(reg => reg.eventId === workshop._id);
      if (!registration) return null; // not registered, show nothing

      return (
        <>
          {/* Cancel & Refund */}
          <button
            className="btn-cancel bg-red-500 text-white rounded px-3 py-1 mt-2"
            onClick={() => handleCancel(registration._id, workshop.startDate)}
            disabled={!canCancel}
            title={!canCancel ? "❌ Cannot cancel within 2 weeks of the event" : ""}
          >
            Cancel & Refund
          </button>


          {/* Get Certificate */}
          {new Date(workshop.endDate) < new Date() && (
            <button
              className="btn-certificate bg-green-500 text-white rounded px-3 py-1 mt-2"
              onClick={() => handleCertificate(registration._id)}
            >
              🎓 Get Certificate
            </button>
          )}
        </>
      );
    })()}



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
