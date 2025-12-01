import React, { useState } from 'react';
import { Card, Input, Button } from '../components/ui';
import { bazaarAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './CreateTripPage.css';

const CreateTripPage = () => {
  const [formData, setFormData] = useState({
    name: '',
    location: '',
    price: '',
    description: '',
    capacity: '',
    startDate: '',
    startTime: '',
    endDate: '',
    endTime: '',
    registrationDeadlineDate: '',
    registrationDeadlineTime: '',
    allowedRoles: [] // Array of allowed roles: ['student', 'staff', 'ta', 'professor']
  });

  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    // Clear error for this field when user starts typing
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
    // Clear message when user makes changes
    if (message.text) {
      setMessage({ type: '', text: '' });
    }
  };

  const combineDateTime = (date, time) => {
    if (!date || !time) return null;
    return new Date(`${date}T${time}`);
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Trip name is required';
    }

    if (!formData.location.trim()) {
      newErrors.location = 'Location is required';
    }

    if (!formData.price || parseFloat(formData.price) < 0) {
      newErrors.price = 'Price must be a positive number';
    }

    if (!formData.capacity || parseInt(formData.capacity) < 1) {
      newErrors.capacity = 'Capacity must be at least 1';
    }

    if (!formData.description.trim()) {
      newErrors.description = 'Description is required';
    } else if (formData.description.trim().length < 10) {
      newErrors.description = 'Description must be at least 10 characters';
    }

    if (!formData.startDate) {
      newErrors.startDate = 'Start date is required';
    }

    if (!formData.startTime) {
      newErrors.startTime = 'Start time is required';
    }

    if (!formData.endDate) {
      newErrors.endDate = 'End date is required';
    }

    if (!formData.endTime) {
      newErrors.endTime = 'End time is required';
    }

    if (!formData.registrationDeadlineDate) {
      newErrors.registrationDeadlineDate = 'Registration deadline date is required';
    }

    if (!formData.registrationDeadlineTime) {
      newErrors.registrationDeadlineTime = 'Registration deadline time is required';
    }

    // Validate date logic
    if (formData.startDate && formData.endDate) {
      const start = combineDateTime(formData.startDate, formData.startTime);
      const end = combineDateTime(formData.endDate, formData.endTime);
      const deadline = combineDateTime(formData.registrationDeadlineDate, formData.registrationDeadlineTime);

      if (start && end && end <= start) {
        newErrors.endDate = 'End date and time must be after start date and time';
      }

      if (start && deadline && deadline >= start) {
        newErrors.registrationDeadlineDate = 'Registration deadline must be before the trip start date and time';
      }

      if (deadline && deadline < new Date()) {
        newErrors.registrationDeadlineDate = 'Registration deadline cannot be in the past';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      const startDate = combineDateTime(formData.startDate, formData.startTime);
      const endDate = combineDateTime(formData.endDate, formData.endTime);
      const registrationDeadline = combineDateTime(
        formData.registrationDeadlineDate, 
        formData.registrationDeadlineTime
      );

      const response = await bazaarAPI.createTrip({
        name: formData.name.trim(),
        location: formData.location.trim(),
        price: parseFloat(formData.price),
        description: formData.description.trim(),
        capacity: parseInt(formData.capacity),
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        registrationDeadline: registrationDeadline.toISOString(),
        allowedRoles: formData.allowedRoles.length > 0 ? formData.allowedRoles : undefined
      });

      setMessage({
        type: 'success',
        text: response.message || 'Trip created successfully!'
      });

      // Reset form
      setFormData({
        name: '',
        location: '',
        price: '',
        description: '',
        capacity: '',
        startDate: '',
        startTime: '',
        endDate: '',
        endTime: '',
        registrationDeadlineDate: '',
        registrationDeadlineTime: '',
        allowedRoles: []
      });
      setErrors({});

    } catch (error) {
      console.error('Error creating trip:', error);
      setMessage({
        type: 'error',
        text: error.message || 'Failed to create trip. Please try again.'
      });
    } finally {
      setLoading(false);
    }
  };

  // Get today's date in YYYY-MM-DD format for date input min attribute
  const today = new Date().toISOString().split('T')[0];

  return (
    <div className="create-trip-page">
      <Card variant="default" padding="lg">
        <Card.Header>
          <Card.Title>Create New Trip</Card.Title>
          <Card.Description>
            Fill in the details below to create a new trip event.
          </Card.Description>
        </Card.Header>

        <Card.Content>
          <form onSubmit={handleSubmit} className="create-trip-form">
            <Input
              label="Trip Name"
              name="name"
              value={formData.name}
              onChange={handleChange}
              error={errors.name}
              placeholder="Enter trip name"
              required
            />

            <div className="form-row">
              <Input
                label="Location"
                name="location"
                value={formData.location}
                onChange={handleChange}
                error={errors.location}
                placeholder="Enter location"
                required
              />
              <Input
                label="Price"
                name="price"
                type="number"
                step="0.01"
                min="0"
                value={formData.price}
                onChange={handleChange}
                error={errors.price}
                placeholder="0.00"
                hint="Enter price in USD"
                required
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="input-label">Start Date</label>
                <Input
                  type="date"
                  name="startDate"
                  value={formData.startDate}
                  onChange={handleChange}
                  error={errors.startDate}
                  min={today}
                  required
                />
              </div>
              <div className="form-group">
                <label className="input-label">Start Time</label>
                <Input
                  type="time"
                  name="startTime"
                  value={formData.startTime}
                  onChange={handleChange}
                  error={errors.startTime}
                  required
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="input-label">End Date</label>
                <Input
                  type="date"
                  name="endDate"
                  value={formData.endDate}
                  onChange={handleChange}
                  error={errors.endDate}
                  min={formData.startDate || today}
                  required
                />
              </div>
              <div className="form-group">
                <label className="input-label">End Time</label>
                <Input
                  type="time"
                  name="endTime"
                  value={formData.endTime}
                  onChange={handleChange}
                  error={errors.endTime}
                  required
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="input-label">Registration Deadline Date</label>
                <Input
                  type="date"
                  name="registrationDeadlineDate"
                  value={formData.registrationDeadlineDate}
                  onChange={handleChange}
                  error={errors.registrationDeadlineDate}
                  min={today}
                  max={formData.startDate || ''}
                  required
                />
              </div>
              <div className="form-group">
                <label className="input-label">Registration Deadline Time</label>
                <Input
                  type="time"
                  name="registrationDeadlineTime"
                  value={formData.registrationDeadlineTime}
                  onChange={handleChange}
                  error={errors.registrationDeadlineTime}
                  required
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="input-label">Capacity</label>
                <Input
                  type="number"
                  name="capacity"
                  min="1"
                  value={formData.capacity}
                  onChange={handleChange}
                  error={errors.capacity}
                  placeholder="Enter maximum number of participants"
                  hint="Maximum number of participants"
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="input-label">Restrict to Specific Roles (Optional)</label>
              <p className="input-hint">Leave empty to allow all roles. Select specific roles to restrict registration.</p>
              <div className="checkbox-group" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.5rem' }}>
                {['student', 'staff', 'ta', 'professor'].map(role => (
                  <label key={role} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={formData.allowedRoles.includes(role)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setFormData(prev => ({
                            ...prev,
                            allowedRoles: [...prev.allowedRoles, role]
                          }));
                        } else {
                          setFormData(prev => ({
                            ...prev,
                            allowedRoles: prev.allowedRoles.filter(r => r !== role)
                          }));
                        }
                      }}
                      style={{ cursor: 'pointer' }}
                    />
                    <span style={{ textTransform: 'capitalize' }}>{role}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="form-group">
              <label className="input-label">Short Description</label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                placeholder="Enter a short description of the trip..."
                rows={4}
                className={`textarea ${errors.description ? 'textarea-error' : ''}`}
                required
              />
              {errors.description && (
                <span className="input-error-text">{errors.description}</span>
              )}
              <p className="input-hint">Minimum 10 characters</p>
            </div>

            {message.text && (
              <div className={`form-message form-message-${message.type}`}>
                {message.text}
              </div>
            )}

            <div className="form-actions">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                loading={loading}
                disabled={loading}
              >
                Create Trip
              </Button>
            </div>
          </form>
        </Card.Content>
      </Card>
    </div>
  );
};

export default CreateTripPage;

