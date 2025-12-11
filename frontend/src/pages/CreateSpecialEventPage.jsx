import React, { useState } from 'react';
import { Card, Input, Button } from '../components/ui';
import { specialEventAPI } from '../services/api';
import './CreateSpecialEventPage.css';

const CreateSpecialEventPage = () => {
  const [formData, setFormData] = useState({
    name: '',
    type: '',
    date: '',
    time: '',
    location: '',
    description: '',
    capacity: '',
    registrationDeadlineDate: '',
    registrationDeadlineTime: ''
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
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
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
      newErrors.name = 'Event name is required';
    }

    if (!formData.type.trim()) {
      newErrors.type = 'Event type is required';
    }

    if (!formData.location.trim()) {
      newErrors.location = 'Location is required';
    }

    if (!formData.capacity || parseInt(formData.capacity) < 1) {
      newErrors.capacity = 'Capacity must be at least 1';
    }

    if (!formData.description.trim()) {
      newErrors.description = 'Description is required';
    } else if (formData.description.trim().length < 10) {
      newErrors.description = 'Description must be at least 10 characters';
    }

    if (!formData.date) {
      newErrors.date = 'Event date is required';
    }

    if (!formData.time) {
      newErrors.time = 'Event time is required';
    }

    if (!formData.registrationDeadlineDate) {
      newErrors.registrationDeadlineDate = 'Registration deadline date is required';
    }

    if (!formData.registrationDeadlineTime) {
      newErrors.registrationDeadlineTime = 'Registration deadline time is required';
    }

    // Validate date logic
    if (formData.date && formData.registrationDeadlineDate) {
      const eventDate = combineDateTime(formData.date, formData.time);
      const deadline = combineDateTime(formData.registrationDeadlineDate, formData.registrationDeadlineTime);

      if (eventDate && deadline && deadline >= eventDate) {
        newErrors.registrationDeadlineDate = 'Registration deadline must be before the event date and time';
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
      const eventDate = combineDateTime(formData.date, formData.time);
      const registrationDeadline = combineDateTime(
        formData.registrationDeadlineDate, 
        formData.registrationDeadlineTime
      );

      const response = await specialEventAPI.create({
        name: formData.name.trim(),
        type: formData.type.trim(),
        date: eventDate.toISOString(),
        time: formData.time.trim(),
        location: formData.location.trim(),
        description: formData.description.trim(),
        capacity: parseInt(formData.capacity),
        registrationDeadline: registrationDeadline.toISOString()
      });

      setMessage({
        type: 'success',
        text: response.message || 'Special Event created successfully!'
      });

      // Reset form
      setFormData({
        name: '',
        type: '',
        date: '',
        time: '',
        location: '',
        description: '',
        capacity: '',
        registrationDeadlineDate: '',
        registrationDeadlineTime: ''
      });
      setErrors({});

    } catch (error) {
      console.error('Error creating special event:', error);
      setMessage({
        type: 'error',
        text: error.message || 'Failed to create special event. Please try again.'
      });
    } finally {
      setLoading(false);
    }
  };

  const today = new Date().toISOString().split('T')[0];

  return (
    <div className="create-special-event-page">
      <Card variant="default" padding="lg">
        <Card.Header>
          <Card.Title>Create New Special Event</Card.Title>
          <Card.Description>
            Fill in the details below to create a new special event (e.g., concerts, theater shows).
          </Card.Description>
        </Card.Header>

        <Card.Content>
          <form onSubmit={handleSubmit} className="create-special-event-form">
            <Input
              label="Event Name"
              name="name"
              value={formData.name}
              onChange={handleChange}
              error={errors.name}
              placeholder="Enter event name"
              required
            />

            <Input
              label="Event Type"
              name="type"
              value={formData.type}
              onChange={handleChange}
              error={errors.type}
              placeholder="e.g., Concert, Theater Show, Performance"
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

            <div className="form-row">
              <div className="form-group">
                <label className="input-label">Event Date</label>
                <Input
                  type="date"
                  name="date"
                  value={formData.date}
                  onChange={handleChange}
                  error={errors.date}
                  min={today}
                  required
                />
              </div>
              <div className="form-group">
                <label className="input-label">Event Time</label>
                <Input
                  type="time"
                  name="time"
                  value={formData.time}
                  onChange={handleChange}
                  error={errors.time}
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
                  max={formData.date || ''}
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

            <div className="form-group">
              <label className="input-label">Description</label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                placeholder="Enter a description of the special event..."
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
                Create Special Event
              </Button>
            </div>
          </form>
        </Card.Content>
      </Card>
    </div>
  );
};

export default CreateSpecialEventPage;
