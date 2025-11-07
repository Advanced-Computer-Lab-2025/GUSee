import React, { useState } from 'react';
import { eventAPI } from '../services/api';
import RoleSelectionModal from './RoleSelectionModal';

const CreateBazaarForm = ({ onSuccess, onCancel }) => {
  const [formData, setFormData] = useState({
    name: '',
    startDate: '',
    endDate: '',
    location: '',
    description: '',
    registrationDeadline: '',
    allowedRoles: []
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);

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
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      await eventAPI.createBazaar({
        ...formData,
        allowedRoles: formData.allowedRoles
      });
      setMessage('Bazaar created successfully!');
      if (onSuccess) {
        setTimeout(() => onSuccess(), 1000);
      }
    } catch (error) {
      setMessage(error.message || 'Failed to create bazaar');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="form-container">
      <h3>Create New Bazaar</h3>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <input
            type="text"
            name="name"
            placeholder="Bazaar Name"
            value={formData.name}
            onChange={handleChange}
            required
          />
        </div>

        <div className="form-group">
          <label>Start Date & Time</label>
          <input
            type="datetime-local"
            name="startDate"
            value={formData.startDate}
            onChange={handleChange}
            required
          />
        </div>

        <div className="form-group">
          <label>End Date & Time</label>
          <input
            type="datetime-local"
            name="endDate"
            value={formData.endDate}
            onChange={handleChange}
            required
          />
        </div>

        <div className="form-group">
          <input
            type="text"
            name="location"
            placeholder="Location"
            value={formData.location}
            onChange={handleChange}
            required
          />
        </div>

        <div className="form-group">
          <textarea
            name="description"
            placeholder="Description"
            value={formData.description}
            onChange={handleChange}
            required
            rows="3"
          />
        </div>

        <div className="form-group">
          <label>Registration Deadline</label>
          <input
            type="datetime-local"
            name="registrationDeadline"
            value={formData.registrationDeadline}
            onChange={handleChange}
            required
          />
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
          <small>Select roles that can register for this bazaar</small>
        </div>

        <div className="form-actions">
          <button type="submit" disabled={loading}>
            {loading ? 'Creating...' : 'Create Bazaar'}
          </button>
          <button type="button" onClick={onCancel} className="cancel-btn">
            Cancel
          </button>
        </div>

        {message && (
          <div className={`message ${message.includes('successfully') ? 'success' : 'error'}`}>
            {message}
          </div>
        )}
      </form>

      <RoleSelectionModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleRolesSave}
        initialSelectedRoles={formData.allowedRoles}
      />
    </div>
  );
};

export default CreateBazaarForm;