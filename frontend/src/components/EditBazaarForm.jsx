import React, { useState, useEffect } from 'react';
import { eventAPI } from '../services/api';

const EditBazaarForm = ({ bazaar, onSuccess, onCancel }) => {
  const [formData, setFormData] = useState({
    name: '',
    location: '',
    startDate: '',
    endDate: '',
    description: '',
    registrationDeadline: ''
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  // Pre-fill form with current bazaar data
  useEffect(() => {
    if (bazaar) {
      // Format dates for datetime-local input
      const formatDateForInput = (dateString) => {
        if (!dateString) return '';
        const date = new Date(dateString);
        return date.toISOString().slice(0, 16);
      };

      setFormData({
        name: bazaar.name || '',
        location: bazaar.location || '',
        startDate: formatDateForInput(bazaar.startDate),
        endDate: formatDateForInput(bazaar.endDate),
        description: bazaar.description || '',
        registrationDeadline: formatDateForInput(bazaar.registrationDeadline)
      });
    }
  }, [bazaar]);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Check if bazaar has already started - prevent editing
    if (bazaar && bazaar.startDate) {
      const bazaarStartDate = new Date(bazaar.startDate);
      const now = new Date();
      if (bazaarStartDate <= now) {
        setMessage('Error: Cannot edit bazaar that has already started');
        return;
      }
    }
    
    setLoading(true);
    setMessage('');

    try {
      await eventAPI.editBazaar(bazaar._id, {
        name: formData.name.trim(),
        location: formData.location.trim(),
        startDate: formData.startDate,
        endDate: formData.endDate,
        description: formData.description.trim(),
        registrationDeadline: formData.registrationDeadline
      });
      setMessage('Bazaar updated successfully!');
      if (onSuccess) {
        setTimeout(() => onSuccess(), 1000);
      }
    } catch (error) {
      setMessage(`Error: ${error.message || 'Failed to update bazaar'}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="form-container" style={{ padding: '20px' }}>
      <h3 style={{ marginBottom: '20px', color: '#111827' }}>Edit Bazaar: {bazaar?.name}</h3>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div className="form-group">
          <label style={{ display: 'block', marginBottom: '8px', fontWeight: 600, color: '#374151' }}>Bazaar Name</label>
          <input
            type="text"
            name="name"
            placeholder="Bazaar Name"
            value={formData.name}
            onChange={handleChange}
            required
            style={{
              width: '100%',
              padding: '12px',
              borderRadius: '8px',
              border: '1px solid #D1D5DB',
              fontSize: '14px'
            }}
          />
        </div>

        <div className="form-group">
          <label style={{ display: 'block', marginBottom: '8px', fontWeight: 600, color: '#374151' }}>Location</label>
          <select
            name="location"
            value={formData.location}
            onChange={handleChange}
            required
            style={{
              width: '100%',
              padding: '12px',
              borderRadius: '8px',
              border: '1px solid #D1D5DB',
              fontSize: '14px',
              background: 'white'
            }}
          >
            <option value="">Select Location</option>
            <option value="GUC Cairo">GUC Cairo</option>
            <option value="GUC Berlin">GUC Berlin</option>
          </select>
        </div>

        <div className="form-group">
          <label style={{ display: 'block', marginBottom: '8px', fontWeight: 600, color: '#374151' }}>Start Date & Time</label>
          <input
            type="datetime-local"
            name="startDate"
            value={formData.startDate}
            onChange={handleChange}
            required
            style={{
              width: '100%',
              padding: '12px',
              borderRadius: '8px',
              border: '1px solid #D1D5DB',
              fontSize: '14px'
            }}
          />
        </div>

        <div className="form-group">
          <label style={{ display: 'block', marginBottom: '8px', fontWeight: 600, color: '#374151' }}>End Date & Time</label>
          <input
            type="datetime-local"
            name="endDate"
            value={formData.endDate}
            onChange={handleChange}
            required
            style={{
              width: '100%',
              padding: '12px',
              borderRadius: '8px',
              border: '1px solid #D1D5DB',
              fontSize: '14px'
            }}
          />
        </div>

        <div className="form-group">
          <label style={{ display: 'block', marginBottom: '8px', fontWeight: 600, color: '#374151' }}>Description</label>
          <textarea
            name="description"
            placeholder="Description"
            value={formData.description}
            onChange={handleChange}
            required
            rows="4"
            style={{
              width: '100%',
              padding: '12px',
              borderRadius: '8px',
              border: '1px solid #D1D5DB',
              fontSize: '14px',
              fontFamily: 'inherit',
              resize: 'vertical'
            }}
          />
        </div>

        <div className="form-group">
          <label style={{ display: 'block', marginBottom: '8px', fontWeight: 600, color: '#374151' }}>Registration Deadline</label>
          <input
            type="datetime-local"
            name="registrationDeadline"
            value={formData.registrationDeadline}
            onChange={handleChange}
            required
            style={{
              width: '100%',
              padding: '12px',
              borderRadius: '8px',
              border: '1px solid #D1D5DB',
              fontSize: '14px'
            }}
          />
        </div>

        {message && (
          <div style={{
            padding: '12px',
            borderRadius: '8px',
            backgroundColor: message.includes('successfully') ? '#D1FAE5' : '#FEE2E2',
            color: message.includes('successfully') ? '#065F46' : '#991B1B',
            fontSize: '14px'
          }}>
            {message}
          </div>
        )}

        <div className="form-actions" style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
          <button 
            type="submit" 
            disabled={loading}
            style={{
              flex: 1,
              padding: '12px 24px',
              borderRadius: '8px',
              border: 'none',
              background: loading ? '#9CA3AF' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              color: 'white',
              fontWeight: 600,
              fontSize: '14px',
              cursor: loading ? 'not-allowed' : 'pointer',
              transition: 'all 0.2s'
            }}
          >
            {loading ? 'Updating...' : 'Update Bazaar'}
          </button>
          <button 
            type="button" 
            onClick={onCancel}
            style={{
              padding: '12px 24px',
              borderRadius: '8px',
              border: '1px solid #D1D5DB',
              background: 'white',
              color: '#374151',
              fontWeight: 600,
              fontSize: '14px',
              cursor: 'pointer',
              transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => e.target.style.background = '#F9FAFB'}
            onMouseLeave={(e) => e.target.style.background = 'white'}
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
};

export default EditBazaarForm;

