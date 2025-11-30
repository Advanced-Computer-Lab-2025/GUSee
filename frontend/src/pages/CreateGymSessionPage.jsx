import React, { useState } from 'react';
import { Card, Input, Button, Select } from '../components/ui';
import { gymSessionAPI } from '../services/api';
import { Icons } from '../utils/icons';
import { useNavigate } from 'react-router-dom';
import './CreateGymSessionPage.css';

const CreateGymSessionPage = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    date: '',
    time: '',
    duration: '',
    type: '',
    maxParticipants: ''
  });

  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const gymSessionTypes = [
    { value: '', label: 'Select session type' },
    { value: 'yoga', label: 'Yoga' },
    { value: 'pilates', label: 'Pilates' },
    { value: 'aerobics', label: 'Aerobics' },
    { value: 'zumba', label: 'Zumba' },
    { value: 'crossCircuit', label: 'Cross Circuit' },
    { value: 'kickBoxing', label: 'Kick Boxing' }
  ];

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

  const validateForm = () => {
    const newErrors = {};

    if (!formData.date) {
      newErrors.date = 'Date is required';
    } else {
      const selectedDate = new Date(formData.date);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (selectedDate < today) {
        newErrors.date = 'Date cannot be in the past';
      }
    }

    if (!formData.time) {
      newErrors.time = 'Time is required';
    } else {
      // Validate time format (HH:MM)
      const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
      if (!timeRegex.test(formData.time)) {
        newErrors.time = 'Time must be in HH:MM format (24-hour format, e.g., 14:30)';
      } else {
        // Check if date and time combination is in the past
        if (formData.date) {
          const sessionDateTime = new Date(`${formData.date}T${formData.time}`);
          if (sessionDateTime < new Date()) {
            newErrors.time = 'Session date and time cannot be in the past';
          }
        }
      }
    }

    if (!formData.duration) {
      newErrors.duration = 'Duration is required';
    } else {
      const duration = parseInt(formData.duration);
      if (isNaN(duration) || duration < 1) {
        newErrors.duration = 'Duration must be at least 1 minute';
      }
    }

    if (!formData.type) {
      newErrors.type = 'Session type is required';
    }

    if (!formData.maxParticipants) {
      newErrors.maxParticipants = 'Max participants is required';
    } else {
      const maxParticipants = parseInt(formData.maxParticipants);
      if (isNaN(maxParticipants) || maxParticipants < 1) {
        newErrors.maxParticipants = 'Max participants must be at least 1';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      setMessage({ type: 'error', text: 'Please fix the errors in the form' });
      return;
    }

    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      const response = await gymSessionAPI.createGymSession({
        date: formData.date,
        time: formData.time,
        duration: parseInt(formData.duration),
        type: formData.type,
        maxParticipants: parseInt(formData.maxParticipants)
      });

      if (response.message) {
        setMessage({ type: 'success', text: response.message });
        // Reset form
        setFormData({
          date: '',
          time: '',
          duration: '',
          type: '',
          maxParticipants: ''
        });
        // Redirect to home after 2 seconds
        setTimeout(() => {
          navigate('/event-office');
        }, 2000);
      }
    } catch (err) {
      console.error('Error creating gym session:', err);
      setMessage({ 
        type: 'error', 
        text: err.message || 'Failed to create gym session. Please try again.' 
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="create-gym-session-page">
      <div className="page-header">
        <h1>Create Gym Session</h1>
        <p>Create a new gym session with date, time, duration, type, and capacity</p>
      </div>

      <Card variant="default" padding="lg" className="form-card">
        {message.text && (
          <div className={`message message-${message.type}`}>
            {message.type === 'success' ? <Icons.success size={20} /> : <Icons.error size={20} />}
            <span>{message.text}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="gym-session-form">
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="date">
                Date <span className="required">*</span>
              </label>
              <Input
                type="date"
                id="date"
                name="date"
                value={formData.date}
                onChange={handleChange}
                error={errors.date}
                min={new Date().toISOString().split('T')[0]}
              />
              {errors.date && <span className="error-text">{errors.date}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="time">
                Time <span className="required">*</span>
                <span className="hint">(24-hour format, e.g., 14:30)</span>
              </label>
              <Input
                type="time"
                id="time"
                name="time"
                value={formData.time}
                onChange={handleChange}
                error={errors.time}
              />
              {errors.time && <span className="error-text">{errors.time}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="duration">
                Duration (minutes) <span className="required">*</span>
              </label>
              <Input
                type="number"
                id="duration"
                name="duration"
                value={formData.duration}
                onChange={handleChange}
                error={errors.duration}
                min="1"
                placeholder="e.g., 60"
              />
              {errors.duration && <span className="error-text">{errors.duration}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="type">
                Session Type <span className="required">*</span>
              </label>
              <Select
                id="type"
                name="type"
                value={formData.type}
                onChange={handleChange}
                options={gymSessionTypes}
                error={errors.type}
              />
              {errors.type && <span className="error-text">{errors.type}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="maxParticipants">
                Max Participants <span className="required">*</span>
              </label>
              <Input
                type="number"
                id="maxParticipants"
                name="maxParticipants"
                value={formData.maxParticipants}
                onChange={handleChange}
                error={errors.maxParticipants}
                min="1"
                placeholder="e.g., 20"
              />
              {errors.maxParticipants && <span className="error-text">{errors.maxParticipants}</span>}
            </div>
          </div>

          <div className="form-actions">
            <Button
              type="button"
              variant="secondary"
              onClick={() => navigate('/event-office')}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={loading}
              disabled={loading}
            >
              Create Gym Session
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};

export default CreateGymSessionPage;

