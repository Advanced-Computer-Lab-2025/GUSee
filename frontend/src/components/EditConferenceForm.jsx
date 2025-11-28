import React, { useEffect, useState } from 'react';
import { eventAPI } from '../services/api';
import { resolveConferenceLocation } from '../utils/conferenceLocation';

const formatDateTimeForInput = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 16);
};

const EditConferenceForm = ({ conference, onSuccess, onCancel }) => {
  const [formData, setFormData] = useState({
    name: '',
    startDate: '',
    endDate: '',
    description: '',
    agenda: '',
    websiteLink: '',
    requiredBudget: '',
    fundingSource: 'GUC',
    extraResources: '',
    location: '',
    capacity: '',
    registrationDeadline: ''
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!conference) return;
    setFormData({
      name: conference.name || '',
      startDate: formatDateTimeForInput(conference.startDate),
      endDate: formatDateTimeForInput(conference.endDate),
      description: conference.description || '',
      agenda: conference.agenda || '',
      websiteLink: conference.websiteLink || '',
      requiredBudget: conference.requiredBudget !== undefined && conference.requiredBudget !== null
        ? String(conference.requiredBudget)
        : '',
      fundingSource: conference.fundingSource || 'GUC',
      extraResources: conference.extraResources || '',
      location: conference.venue || conference.location || '',
      capacity: conference.capacity ? String(conference.capacity) : '',
      registrationDeadline: formatDateTimeForInput(conference.registrationDeadline || conference.endDate)
    });
  }, [conference]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!conference?._id) return;

    setLoading(true);
    setMessage('');

    const payload = {
      name: formData.name.trim(),
      startDate: formData.startDate,
      endDate: formData.endDate,
      description: formData.description.trim(),
      agenda: formData.agenda.trim(),
      websiteLink: formData.websiteLink?.trim(),
      requiredBudget: formData.requiredBudget ? parseFloat(formData.requiredBudget) : undefined,
      fundingSource: formData.fundingSource || 'GUC',
      extraResources: formData.extraResources?.trim(),
      location: formData.location?.trim(),
      capacity: formData.capacity ? parseInt(formData.capacity, 10) : undefined,
      registrationDeadline: formData.registrationDeadline || formData.endDate
    };

    const { location: normalizedLocation, venue } = resolveConferenceLocation(formData.location);
    payload.location = normalizedLocation;
    if (venue) {
      payload.venue = venue;
    } else {
      delete payload.venue;
    }

    try {
      await eventAPI.editConference(conference._id, payload);
      setMessage('Conference updated successfully!');
      if (onSuccess) {
        setTimeout(() => onSuccess(), 500);
      }
    } catch (error) {
      setMessage(error.message || 'Failed to update conference.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="form-container" style={{ padding: 20 }}>
      <h3 style={{ marginBottom: 16, color: '#111827' }}>Edit Conference: {conference?.name}</h3>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="form-group">
          <label className="form-label">Conference Name *</label>
          <input
            type="text"
            name="name"
            value={formData.name}
            onChange={handleChange}
            required
            placeholder="Conference name"
            className="form-input"
          />
        </div>

        <div className="form-row" style={{ display: 'flex', gap: 12 }}>
          <div className="form-group" style={{ flex: 1 }}>
            <label className="form-label">Start Date & Time *</label>
            <input
              type="datetime-local"
              name="startDate"
              value={formData.startDate}
              onChange={handleChange}
              required
              className="form-input"
            />
          </div>
          <div className="form-group" style={{ flex: 1 }}>
            <label className="form-label">End Date & Time *</label>
            <input
              type="datetime-local"
              name="endDate"
              value={formData.endDate}
              onChange={handleChange}
              required
              className="form-input"
            />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Location</label>
          <input
            type="text"
            name="location"
            value={formData.location}
            onChange={handleChange}
            placeholder="e.g. GUC Cairo"
            className="form-input"
          />
        </div>

        <div className="form-row" style={{ display: 'flex', gap: 12 }}>
          <div className="form-group" style={{ flex: 1 }}>
            <label className="form-label">Capacity</label>
            <input
              type="number"
              name="capacity"
              value={formData.capacity}
              onChange={handleChange}
              min="1"
              className="form-input"
              placeholder="Optional"
            />
          </div>
          <div className="form-group" style={{ flex: 1 }}>
            <label className="form-label">Registration Deadline</label>
            <input
              type="datetime-local"
              name="registrationDeadline"
              value={formData.registrationDeadline}
              onChange={handleChange}
              className="form-input"
            />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Short Description *</label>
          <textarea
            name="description"
            value={formData.description}
            onChange={handleChange}
            rows={3}
            required
            className="form-textarea"
            placeholder="Provide a short overview..."
          />
        </div>

        <div className="form-group">
          <label className="form-label">Full Agenda *</label>
          <textarea
            name="agenda"
            value={formData.agenda}
            onChange={handleChange}
            rows={4}
            required
            className="form-textarea"
            placeholder="Detail the full agenda..."
          />
        </div>

        <div className="form-group">
          <label className="form-label">Conference Website Link</label>
          <input
            type="url"
            name="websiteLink"
            value={formData.websiteLink}
            onChange={handleChange}
            className="form-input"
            placeholder="https://example.com"
          />
        </div>

        <div className="form-row" style={{ display: 'flex', gap: 12 }}>
          <div className="form-group" style={{ flex: 1 }}>
            <label className="form-label">Required Budget (EGP) *</label>
            <input
              type="number"
              name="requiredBudget"
              value={formData.requiredBudget}
              onChange={handleChange}
              min="0"
              step="0.01"
              required
              className="form-input"
            />
          </div>
          <div className="form-group" style={{ flex: 1 }}>
            <label className="form-label">Funding Source *</label>
            <select
              name="fundingSource"
              value={formData.fundingSource}
              onChange={handleChange}
              required
              className="form-input"
            >
              <option value="GUC">GUC</option>
              <option value="external">External</option>
            </select>
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Extra Required Resources</label>
          <textarea
            name="extraResources"
            value={formData.extraResources}
            onChange={handleChange}
            rows={3}
            className="form-textarea"
            placeholder="List any supporting resources..."
          />
        </div>

        {message && (
          <div
            style={{
              padding: 12,
              borderRadius: 8,
              backgroundColor: message.includes('successfully') ? '#D1FAE5' : '#FEE2E2',
              color: message.includes('successfully') ? '#065F46' : '#991B1B'
            }}
          >
            {message}
          </div>
        )}

        <div style={{ display: 'flex', gap: 12 }}>
          <button
            type="submit"
            disabled={loading}
            style={{
              flex: 1,
              padding: '12px 24px',
              borderRadius: 8,
              border: 'none',
              background: loading ? '#9CA3AF' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              color: '#fff',
              fontWeight: 600,
              cursor: loading ? 'not-allowed' : 'pointer'
            }}
          >
            {loading ? 'Saving...' : 'Save Changes'}
          </button>
          <button
            type="button"
            onClick={onCancel}
            style={{
              padding: '12px 24px',
              borderRadius: 8,
              border: '1px solid #D1D5DB',
              background: '#fff',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
};

export default EditConferenceForm;


