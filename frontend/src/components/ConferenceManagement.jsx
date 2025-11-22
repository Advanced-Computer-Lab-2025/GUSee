import React, { useState, useEffect } from 'react';
import { eventAPI } from '../services/api';
import RoleSelectionModal from './RoleSelectionModal';
import NotificationBell from './NotificationBell';

const ConferenceManagement = () => {
  const [conferences, setConferences] = useState([]);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingConference, setEditingConference] = useState(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [deletingIds, setDeletingIds] = useState(new Set());
  const [qrCodeModal, setQrCodeModal] = useState({ 
    isOpen: false, 
    qrCode: null, 
    eventName: '' 
  });

  // Fetch all conferences
  const fetchConferences = async () => {
    try {
      setLoading(true);
      const response = await eventAPI.getConferences();
      const activeConferences = (response.conferences || []).filter(
      conf => !conf.deleted
    );
      setConferences(activeConferences);
      setMessage('');
    } catch (error) {
      console.error('Error fetching conferences:', error);
      setMessage('Error loading conferences: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConferences();
  }, []);

  // Create conference (Req 45)
  const createConference = async (conferenceData) => {
    try {
      console.log('📦 Sending conference data:', conferenceData);
      const result = await eventAPI.createConference(conferenceData);
      console.log('✅ Conference creation response:', result);
      setMessage('Conference created successfully!');
      setShowCreateForm(false);
      fetchConferences();
    } catch (error) {
      console.error('❌ Error creating conference:', error);
      setMessage(`Error creating conference: ${error.message}`);
    }
  };

  // Edit conference (Req 46)
  const editConference = async (conferenceId, updates) => {
    try {
      await eventAPI.editConference(conferenceId, updates);
      setMessage('Conference updated successfully!');
      setEditingConference(null);
      fetchConferences();
    } catch (error) {
      console.error('Error updating conference:', error);
      setMessage('Error updating conference: ' + error.message);
    }
  };

    const deleteConference = async (conferenceId) => {
  if (window.confirm('Are you sure you want to delete this conference? This action cannot be undone.')) {
    setDeletingIds(prev => new Set(prev).add(conferenceId));
    
    try {
      await eventAPI.deleteConference(conferenceId);
      setMessage('Conference deleted successfully!');
      
      // 🚨 IMPORTANT: Update the state to remove the deleted conference
      setConferences(prevConferences => 
        prevConferences.filter(conf => conf._id !== conferenceId)
      );
      
    } catch (error) {
      console.error('Error deleting conference:', error);
      setMessage(`Error deleting conference: ${error.message}`);
    } finally {
      setDeletingIds(prev => {
        const newSet = new Set(prev);
        newSet.delete(conferenceId);
        return newSet;
      });
    }
  }
};

const handleExportRegistrations = async (eventId, eventName) => {
    try {
      await eventAPI.exportRegistrations(eventId);
      alert(`Registrations for ${eventName} exported successfully!`);
    } catch (error) {
      console.error('Error exporting registrations:', error);
      alert(`Error exporting registrations: ${error.message}`);
    }
  };

  const handleGenerateQRCode = async (conferenceId, conferenceName) => {
    try {
      setLoading(true);
      console.log('🔄 Generating QR code for conference:', conferenceId, conferenceName);
      
      const response = await eventAPI.generateConferenceQRCode(conferenceId);
      console.log('📦 Conference QR Code response:', response);
      
      const qrCodeData = response.qrCode;
      
      if (!qrCodeData) {
        throw new Error('No QR code data received from server');
      }
      
      setQrCodeModal({
        isOpen: true,
        qrCode: qrCodeData,
        eventName: conferenceName
      });
      
    } catch (error) {
      console.error('❌ Error generating conference QR code:', error);
      alert(`❌ Error generating QR code: ${error.message}`);
      
      setQrCodeModal({
        isOpen: false,
        qrCode: null,
        eventName: ''
      });
    } finally {
      setLoading(false);
    }
  };

  // Test functions for debugging
  const testBackendConnection = async () => {
    try {
      console.log('🧪 Testing backend connection...');
      
      // Test simple GET first
      const testResponse = await eventAPI.getConferences();
      console.log('✅ Backend connection test - GET works:', testResponse);
      
      // Test conference creation with minimal data
      const minimalData = {
        name: "Minimal Test Conference",
        startDate: new Date('2024-12-20').toISOString(),
        endDate: new Date('2024-12-21').toISOString(),
        description: "Minimal test",
        agenda: "Test agenda",
        requiredBudget: 1000,
        fundingSource: "GUC"
      };
      
      console.log('🧪 Testing with minimal data:', minimalData);
      const result = await eventAPI.createConference(minimalData);
      console.log('✅ Minimal test successful:', result);
      setMessage('Minimal test conference created successfully!');
      fetchConferences();
      
    } catch (error) {
      console.error('❌ Backend test failed:', error);
      setMessage(`Backend test failed: ${error.message}`);
    }
  };

  const testConferenceAPI = async () => {
    try {
      console.log('🧪 Testing conference API endpoint...');
      const result = await eventAPI.testConference();
      console.log('✅ Conference API test successful:', result);
      setMessage('Conference API test successful!');
      fetchConferences();
    } catch (error) {
      console.error('❌ Conference API test failed:', error);
      setMessage(`Conference API test failed: ${error.message}`);
    }
  };

  if (loading) {
    return <div className="loading">Loading conferences...</div>;
  }

  return (
    <div className="conference-management">
      <h2>🎪 Conference Management</h2>
      <NotificationBell />
      <p>Create and manage university conferences</p>
      
      {message && (
        <div className={`message ${message.includes('Error') || message.includes('failed') ? 'error' : 'success'}`}>
          {message}
        </div>
      )}

      <div className="conference-actions">
        <button 
          className="btn-primary"
          onClick={() => setShowCreateForm(true)}
        >
          ➕ Create New Conference
        </button>
      </div>

      {/* Create Conference Form (Req 45) */}
      {showCreateForm && (
        <ConferenceForm
          onSubmit={createConference}
          onCancel={() => setShowCreateForm(false)}
        />
      )}

      {/* Edit Conference Form (Req 46) */}
      {editingConference && (
        <ConferenceForm
          conference={editingConference}
          onSubmit={(data) => editConference(editingConference._id, data)}
          onCancel={() => setEditingConference(null)}
          isEditing={true}
        />
      )}

      <div className="conferences-list">
        <h3>All Conferences ({conferences.length})</h3>
        
        {conferences.length === 0 ? (
          <p>No conferences created yet</p>
        ) : (
          conferences.map((conference) => (
            <ConferenceCard 
              key={conference._id}
              conference={conference}
              onEdit={() => setEditingConference(conference)}
              onDelete={deleteConference}
              onGenerateQRCode={handleGenerateQRCode}
              isDeleting={deletingIds.has(conference._id)}
            />
          ))
        )}
      </div>
      {/* QR Code Modal */}
      {qrCodeModal.isOpen && (
        <div className="modal-overlay" onClick={() => setQrCodeModal({ isOpen: false, qrCode: null, eventName: '' })}>
          <div className="modal-content qr-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>QR Code for {qrCodeModal.eventName}</h3>
              <button
                className="close-btn"
                onClick={() => setQrCodeModal({ isOpen: false, qrCode: null, eventName: '' })}
              >
                ×
              </button>
            </div>
            <div className="modal-body">
              {qrCodeModal.qrCode ? (
                <div className="qr-code-container">
                  <img
                    src={qrCodeModal.qrCode}
                    alt={`QR Code for ${qrCodeModal.eventName}`}
                    className="qr-code-image"
                    style={{ 
                      maxWidth: '300px', 
                      maxHeight: '300px',
                      border: '1px solid #ddd',
                      borderRadius: '8px'
                    }}
                  />
                  <p>Scan this QR code to access the conference details</p>
                  <div className="qr-actions">
                    <button 
                      onClick={() => {
                        const link = document.createElement('a');
                        link.href = qrCodeModal.qrCode;
                        link.download = `qr-code-${qrCodeModal.eventName.replace(/\s+/g, '-')}.png`;
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                      }}
                      className="action-btn primary"
                    >
                      📥 Download QR Code
                    </button>
                  </div>
                </div>
              ) : (
                <p>Failed to generate QR code.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Conference Form Component (Used for both create and edit)
const ConferenceForm = ({ conference, onSubmit, onCancel, isEditing = false }) => {
  const [formData, setFormData] = useState({
    name: conference?.name || '',
    startDate: conference?.startDate ? new Date(conference.startDate).toISOString().split('T')[0] : '',
    endDate: conference?.endDate ? new Date(conference.endDate).toISOString().split('T')[0] : '',
    description: conference?.description || '',
    agenda: conference?.agenda || '',
    websiteLink: conference?.websiteLink || '',
    requiredBudget: conference?.requiredBudget || '',
    fundingSource: conference?.fundingSource || 'GUC',
    extraResources: conference?.extraResources || '',
    location: conference?.location || 'GUC Cairo',
    capacity: conference?.capacity || '',
    registrationDeadline: conference?.registrationDeadline ? new Date(conference.registrationDeadline).toISOString().split('T')[0] : '',
    allowedRoles: conference?.allowedRoles || []
  });
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    
    // Format dates properly for the backend
    const formattedData = {
      ...formData,
      startDate: new Date(formData.startDate).toISOString(),
      endDate: new Date(formData.endDate).toISOString(),
      registrationDeadline: formData.registrationDeadline 
        ? new Date(formData.registrationDeadline).toISOString()
        : undefined,
      capacity: formData.capacity ? parseInt(formData.capacity) : undefined,
      requiredBudget: parseFloat(formData.requiredBudget)
    };
    
    console.log('📦 Formatted conference data:', formattedData);
    onSubmit(formattedData);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value
    });
  };

  const handleRolesSave = (selectedRoles) => {
  setFormData({
    ...formData,
    allowedRoles: selectedRoles
  });
  // No API call needed here since it will be saved when the form is submitted
};

  return (
    <div className="conference-form-overlay">
      <div className="conference-form">
        <h3>{isEditing ? 'Edit Conference' : 'Create New Conference'}</h3>
        
        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group">
              <label>Conference Name *</label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Start Date *</label>
              <input
                type="date"
                name="startDate"
                value={formData.startDate}
                onChange={handleChange}
                required
              />
            </div>
            <div className="form-group">
              <label>End Date *</label>
              <input
                type="date"
                name="endDate"
                value={formData.endDate}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label>Description *</label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              required
              rows="3"
            />
          </div>

          <div className="form-group">
            <label>Agenda *</label>
            <textarea
              name="agenda"
              value={formData.agenda}
              onChange={handleChange}
              required
              rows="3"
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Required Budget *</label>
              <input
                type="number"
                name="requiredBudget"
                value={formData.requiredBudget}
                onChange={handleChange}
                required
                min="0"
                step="0.01"
              />
            </div>
            <div className="form-group">
              <label>Funding Source *</label>
              <select
                name="fundingSource"
                value={formData.fundingSource}
                onChange={handleChange}
                required
              >
                <option value="GUC">GUC</option>
                <option value="external">External</option>
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Website Link</label>
              <input
                type="url"
                name="websiteLink"
                value={formData.websiteLink}
                onChange={handleChange}
                placeholder="https://example.com"
              />
            </div>
            <div className="form-group">
              <label>Location</label>
              <select
                name="location"
                value={formData.location}
                onChange={handleChange}
              >
                <option value="GUC Cairo">GUC Cairo</option>
                <option value="GUC Berlin">GUC Berlin</option>
                <option value="Online">Online</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label>Extra Resources</label>
            <textarea
              name="extraResources"
              value={formData.extraResources}
              onChange={handleChange}
              rows="2"
              placeholder="Any additional resources or requirements..."
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Capacity</label>
              <input
                type="number"
                name="capacity"
                value={formData.capacity}
                onChange={handleChange}
                min="1"
              />
            </div>
            <div className="form-group">
              <label>Registration Deadline</label>
              <input
                type="date"
                name="registrationDeadline"
                value={formData.registrationDeadline}
                onChange={handleChange}
              />
            </div>
          </div>

          <div className="form-group">
            <label>Allowed Roles</label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={formData.allowedRoles.length > 0 ? formData.allowedRoles.map(role => role.charAt(0).toUpperCase() + role.slice(1)).join(', ') : 'No roles selected'}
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
            <small>Select roles that can register for this conference</small>
          </div>

          <div className="form-actions">
            <button type="submit" className="btn-primary">
              {isEditing ? 'Update Conference' : 'Create Conference'}
            </button>
            <button type="button" onClick={onCancel} className="btn-secondary">
              Cancel
            </button>
          </div>
        </form>

        {isModalOpen && (
          <RoleSelectionModal
            isOpen={isModalOpen}
            onClose={() => setIsModalOpen(false)}
            selectedRoles={formData.allowedRoles}
            onSave={handleRolesSave}
          />
        )}
      </div>
    </div>
  );
};

// Conference Card Component
const ConferenceCard = ({ conference, onEdit, onDelete, onGenerateQRCode, isDeleting = false }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [allowedRoles, setAllowedRoles] = useState(conference.allowedRoles || []);

  // Determine event status based on dates
  const getEventStatus = () => {
    const now = new Date();
    const startDate = new Date(conference.startDate);
    const endDate = new Date(conference.endDate);

    if (now >= startDate && now <= endDate) {
      return 'Live';
    } else if (now < startDate) {
      return 'Upcoming';
    } else {
      return 'Archived';
    }
  };

  const eventStatus = getEventStatus();

  const handleRolesSave = async (selectedRoles) => {
  try {
    // Update local state immediately for better UX
    setAllowedRoles(selectedRoles);
    
    // Call API to update conference roles in backend
    await eventAPI.updateConferenceRoles(conference._id, { allowedRoles: selectedRoles });
    
    console.log('Successfully updated allowed roles for conference:', conference._id, selectedRoles);
    
    // Show success message
    alert(`✅ Roles updated successfully for "${conference.name}"!\n\nSelected roles: ${selectedRoles.join(', ') || 'None'}`);
    
  } catch (error) {
    console.error('Error updating conference roles:', error);
    
    // Revert local state if API call fails
    setAllowedRoles(conference.allowedRoles || []);
    
    alert(`❌ Error updating roles: ${error.message}`);
  }
};

  return (
    <div className="conference-card">
      <div className="event-status-label">
        <span className={`event-status ${eventStatus.toLowerCase()}`}>
          {eventStatus}
        </span>
      </div>
      <div className="conference-header">
        <h4>{conference.name}</h4>
        <span className={`status-badge ${conference.status.toLowerCase()}`}>
          {conference.status}
        </span>
      </div>
      
      <div className="conference-details">
        <p><strong>Dates:</strong> {new Date(conference.startDate).toLocaleDateString()} - {new Date(conference.endDate).toLocaleDateString()}</p>
        <p><strong>Location:</strong> {conference.location}</p>
        <p><strong>Budget:</strong> ${conference.requiredBudget} ({conference.fundingSource})</p>
        {conference.capacity && <p><strong>Capacity:</strong> {conference.capacity}</p>}
        <p><strong>Description:</strong> {conference.description}</p>
        {conference.allowedRoles && conference.allowedRoles.length > 0 && (
          <p><strong>👥 Allowed Roles:</strong> {conference.allowedRoles.map(role => role.charAt(0).toUpperCase() + role.slice(1)).join(', ')}</p>
        )}
        {conference.websiteLink && (
          <p><strong>Website:</strong> <a href={conference.websiteLink} target="_blank" rel="noopener noreferrer">{conference.websiteLink}</a></p>
        )}
      </div>

      <div className="conference-actions">
        <button
          className="btn-edit"
          onClick={onEdit}
          disabled={isDeleting}
        >
          ✏️ Edit
        </button>

        {/* Export Registrations Button */}
        <button
          className="export-btn"
          onClick={() => handleExportRegistrations(conference._id, conference.name)}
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
          onClick={() => onGenerateQRCode(conference._id, conference.name)}
          className="qr-btn"
          title="Generate QR code for this conference"
        >
          📱 Generate QR Code
        </button>

          <button
          className="btn-delete"
          onClick={() => onDelete(conference._id)}
          disabled={isDeleting}
          style={{
            backgroundColor: isDeleting ? '#6c757d' : '#dc3545',
            color: 'white',
            border: 'none',
            padding: '8px 12px',
            borderRadius: '4px',
            cursor: isDeleting ? 'not-allowed' : 'pointer',
            marginLeft: '8px'
          }}
        >
          {isDeleting ? '⏳ Deleting...' : '🗑️ Delete'}
        </button>
      </div>
    </div>
  );
};

export default ConferenceManagement;