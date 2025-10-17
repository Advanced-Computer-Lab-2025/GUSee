import React, { useState, useEffect } from 'react';
import { eventAPI } from '../services/api';
import '../styles/GymSessions.css';

const CreateGymSession = ({ onSuccess, onCancel }) => {
  const [formData, setFormData] = useState({
    name: '',
    type: 'yoga',
    date: '',
    startTime: '',
    endTime: '',
    duration: '',
    maxParticipants: '',
    location: 'GUC Gym - Main Hall',
    instructor: '',
    description: ''
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState({});

  const sessionTypes = [
    { value: 'yoga', label: '🧘 Yoga', emoji: '🧘' },
    { value: 'pilates', label: '💪 Pilates', emoji: '💪' },
    { value: 'aerobics', label: '🏃 Aerobics', emoji: '🏃' },
    { value: 'zumba', label: '💃 Zumba', emoji: '💃' },
    { value: 'cross_circuit', label: '⚡ Cross Circuit', emoji: '⚡' },
    { value: 'kick_boxing', label: '🥊 Kick Boxing', emoji: '🥊' }
  ];

  const locations = [
    'GUC Gym - Main Hall',
    'GUC Gym - Studio A',
    'GUC Gym - Studio B',
    'GUC Outdoor Area',
    'GUC Sports Complex'
  ];

  // Calculate duration automatically when start/end times change
  useEffect(() => {
    if (formData.startTime && formData.endTime) {
      const start = new Date(`2000-01-01T${formData.startTime}`);
      const end = new Date(`2000-01-01T${formData.endTime}`);
      const durationMinutes = (end - start) / (1000 * 60);
      
      if (durationMinutes > 0) {
        // Round to nearest 15 minutes
        const roundedDuration = Math.round(durationMinutes / 15) * 15;
        setFormData(prev => ({ 
          ...prev, 
          duration: roundedDuration.toString() 
        }));
        
        // Clear duration error if it exists
        if (errors.duration) {
          setErrors(prev => ({
            ...prev,
            duration: ''
          }));
        }
      }
    }
  }, [formData.startTime, formData.endTime]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    
    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};
    const now = new Date();
    const sessionDateTime = new Date(`${formData.date}T${formData.startTime}`);

    // Required fields
    if (!formData.name.trim()) newErrors.name = 'Session name is required';
    if (!formData.date) newErrors.date = 'Date is required';
    if (!formData.startTime) newErrors.startTime = 'Start time is required';
    if (!formData.endTime) newErrors.endTime = 'End time is required';
    if (!formData.maxParticipants) newErrors.maxParticipants = 'Maximum participants is required';

    // Date validation
    if (formData.date && sessionDateTime < now) {
      newErrors.date = 'Session cannot be scheduled in the past';
    }

    // Time validation
    if (formData.startTime && formData.endTime) {
      const start = new Date(`2000-01-01T${formData.startTime}`);
      const end = new Date(`2000-01-01T${formData.endTime}`);
      const durationMinutes = (end - start) / (1000 * 60);
      
      if (formData.startTime >= formData.endTime) {
        newErrors.endTime = 'End time must be after start time';
      }
      
      // ✅ ENFORCE MINIMUM 15-MINUTE DURATION
      if (durationMinutes < 15) {
        newErrors.duration = 'Session must be at least 15 minutes long';
        newErrors.endTime = 'Session too short - extend end time';
      }
    }

    // Duration validation (additional check)
    if (formData.duration && parseInt(formData.duration) < 15) {
      newErrors.duration = 'Session must be at least 15 minutes long';
    }

    // Capacity validation
    if (formData.maxParticipants && parseInt(formData.maxParticipants) < 1) {
      newErrors.maxParticipants = 'Must have at least 1 participant';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');

    // Debug: Check authentication status
    const sessionId = localStorage.getItem('sessionId');
    const userRole = localStorage.getItem('userRole');
    console.log('🔐 Auth Debug:', { 
      hasSessionId: !!sessionId, 
      userRole,
      sessionIdPreview: sessionId ? sessionId.substring(0, 10) + '...' : 'No session ID'
    });

    if (!sessionId) {
      setMessage('❌ Error: You are not logged in. Please log in first.');
      return;
    }

    // Final duration check before submission
    if (formData.startTime && formData.endTime) {
      const start = new Date(`2000-01-01T${formData.startTime}`);
      const end = new Date(`2000-01-01T${formData.endTime}`);
      const durationMinutes = (end - start) / (1000 * 60);
      
      if (durationMinutes < 15) {
        setMessage('❌ Error: Session must be at least 15 minutes long');
        return;
      }
    }

    if (!validateForm()) {
      setMessage('Please fix the errors below');
      return;
    }

    setLoading(true);

    try {
      const sessionData = {
        ...formData,
        duration: parseInt(formData.duration),
        maxParticipants: parseInt(formData.maxParticipants),
        status: 'scheduled'
      };

      console.log('📤 Creating gym session with data:', sessionData);
      console.log('🔑 Using session-id:', sessionId);
      
      const result = await eventAPI.createGymSession(sessionData);
      console.log('✅ Gym session created:', result);
      
      setMessage('🎉 Gym session created successfully!');
      
      // Reset form
      setFormData({
        name: '',
        type: 'yoga',
        date: '',
        startTime: '',
        endTime: '',
        duration: '',
        maxParticipants: '',
        location: 'GUC Gym - Main Hall',
        instructor: '',
        description: ''
      });

      // Call success callback
      setTimeout(() => {
        if (onSuccess) onSuccess();
      }, 1500);
      
    } catch (error) {
      console.error('❌ Gym session creation failed:', error);
      
      // Enhanced error handling
      let errorMessage = error.message || 'Failed to create session';
      
      if (errorMessage.includes('401') || errorMessage.includes('Unauthorized')) {
        errorMessage = 'Your session has expired. Please log in again.';
        setTimeout(() => {
          window.location.href = '/auth';
        }, 3000);
      } else if (errorMessage.includes('404')) {
        errorMessage = 'Server endpoint not found. Please check the API configuration.';
      }
      
      setMessage(`❌ Error: ${errorMessage}`);
    } finally {
      setLoading(false);
    }
  };

  const getSessionTypeEmoji = (type) => {
    return sessionTypes.find(t => t.value === type)?.emoji || '🏋️';
  };

  // Calculate real-time duration for display
  const getRealTimeDuration = () => {
    if (formData.startTime && formData.endTime) {
      const start = new Date(`2000-01-01T${formData.startTime}`);
      const end = new Date(`2000-01-01T${formData.endTime}`);
      const durationMinutes = (end - start) / (1000 * 60);
      return durationMinutes > 0 ? Math.round(durationMinutes) : 0;
    }
    return 0;
  };

  const realTimeDuration = getRealTimeDuration();

  return (
    <div className="gym-session-form">
      <div className="form-header">
        <h2>🏋️ Create New Gym Session</h2>
        <p>Schedule a new fitness session for students and staff</p>
        <div className="duration-requirement">
          ⚡ <strong>Requirement:</strong> Sessions must be at least 15 minutes long
        </div>
        
        {/* Debug info */}
        <div style={{ 
          backgroundColor: '#f0f8ff', 
          padding: '10px', 
          borderRadius: '4px', 
          marginTop: '10px',
          fontSize: '12px',
          border: '1px solid #d1ecf1'
        }}>
          <strong>Session Debug:</strong> 
          Logged in as: {localStorage.getItem('userRole') || 'Not logged in'} | 
          Session ID: {localStorage.getItem('sessionId') ? 'Present' : 'Missing'}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="session-form">
        {/* Session Name */}
        <div className="form-group">
          <label htmlFor="name">Session Name *</label>
          <input
            type="text"
            id="name"
            name="name"
            placeholder="e.g., Morning Yoga Flow, Intense Cardio, etc."
            value={formData.name}
            onChange={handleChange}
            className={errors.name ? 'error' : ''}
          />
          {errors.name && <span className="error-text">{errors.name}</span>}
        </div>

        {/* Session Type and Location */}
        <div className="form-row">
          <div className="form-group">
            <label htmlFor="type">Session Type *</label>
            <select 
              name="type" 
              value={formData.type} 
              onChange={handleChange}
            >
              {sessionTypes.map(type => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="location">Location *</label>
            <select 
              name="location" 
              value={formData.location} 
              onChange={handleChange}
            >
              {locations.map(location => (
                <option key={location} value={location}>
                  {location}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Date */}
        <div className="form-group">
          <label htmlFor="date">Session Date *</label>
          <input
            type="date"
            id="date"
            name="date"
            value={formData.date}
            onChange={handleChange}
            min={new Date().toISOString().split('T')[0]}
            className={errors.date ? 'error' : ''}
          />
          {errors.date && <span className="error-text">{errors.date}</span>}
        </div>

        {/* Time Row */}
        <div className="form-row">
          <div className="form-group">
            <label htmlFor="startTime">Start Time *</label>
            <input
              type="time"
              id="startTime"
              name="startTime"
              value={formData.startTime}
              onChange={handleChange}
              className={errors.startTime ? 'error' : ''}
            />
            {errors.startTime && <span className="error-text">{errors.startTime}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="endTime">End Time *</label>
            <input
              type="time"
              id="endTime"
              name="endTime"
              value={formData.endTime}
              onChange={handleChange}
              className={errors.endTime ? 'error' : ''}
            />
            {errors.endTime && <span className="error-text">{errors.endTime}</span>}
          </div>
        </div>

        {/* Duration Display */}
        <div className="duration-display">
          <div className="duration-info">
            <span className="duration-label">Calculated Duration:</span>
            <span className={`duration-value ${realTimeDuration < 15 ? 'invalid' : 'valid'}`}>
              {realTimeDuration} minutes
              {realTimeDuration > 0 && realTimeDuration < 15 && (
                <span className="duration-warning"> ❌ Too short!</span>
              )}
              {realTimeDuration >= 15 && (
                <span className="duration-ok"> ✅ Meets requirement</span>
              )}
            </span>
          </div>
        </div>

        {/* Duration and Capacity */}
        <div className="form-row">
          <div className="form-group">
            <label htmlFor="duration">Duration (minutes) *</label>
            <input
              type="number"
              id="duration"
              name="duration"
              placeholder="Auto-calculated"
              value={formData.duration}
              onChange={handleChange}
              min="15"
              step="15"
              readOnly
              className={`readonly-input ${errors.duration ? 'error' : ''}`}
            />
            <small>Automatically calculated from start/end times (15-min increments)</small>
            {errors.duration && <span className="error-text">{errors.duration}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="maxParticipants">Max Participants *</label>
            <input
              type="number"
              id="maxParticipants"
              name="maxParticipants"
              placeholder="e.g., 20"
              value={formData.maxParticipants}
              onChange={handleChange}
              min="1"
              max="100"
              className={errors.maxParticipants ? 'error' : ''}
            />
            {errors.maxParticipants && <span className="error-text">{errors.maxParticipants}</span>}
          </div>
        </div>

        {/* Instructor */}
        <div className="form-group">
          <label htmlFor="instructor">Instructor (Optional)</label>
          <input
            type="text"
            id="instructor"
            name="instructor"
            placeholder="Instructor name"
            value={formData.instructor}
            onChange={handleChange}
          />
        </div>

        {/* Description */}
        <div className="form-group">
          <label htmlFor="description">Description (Optional)</label>
          <textarea
            id="description"
            name="description"
            placeholder="Describe the session, intensity level, required equipment, etc."
            value={formData.description}
            onChange={handleChange}
            rows="3"
          />
        </div>

        {/* Session Preview */}
        {formData.name && formData.date && (
          <div className="session-preview">
            <h4>Session Preview</h4>
            <div className="preview-card">
              <div className="preview-header">
                <span className="preview-emoji">{getSessionTypeEmoji(formData.type)}</span>
                <strong>{formData.name}</strong>
              </div>
              <div className="preview-details">
                <p><strong>Type:</strong> {sessionTypes.find(t => t.value === formData.type)?.label}</p>
                <p><strong>When:</strong> {formData.date} at {formData.startTime} - {formData.endTime}</p>
                <p><strong>Where:</strong> {formData.location}</p>
                <p><strong>Duration:</strong> 
                  <span className={realTimeDuration < 15 ? 'text-danger' : 'text-success'}>
                    {realTimeDuration} minutes
                    {realTimeDuration < 15 && ' (MINIMUM 15 MINUTES REQUIRED)'}
                  </span>
                </p>
                <p><strong>Capacity:</strong> {formData.maxParticipants || '0'} participants</p>
                {formData.instructor && <p><strong>Instructor:</strong> {formData.instructor}</p>}
              </div>
            </div>
          </div>
        )}

        {/* Form Actions */}
        <div className="form-actions">
          <button 
            type="submit" 
            disabled={loading || realTimeDuration < 15}
            className="btn-primary"
            title={realTimeDuration < 15 ? 'Session must be at least 15 minutes long' : ''}
          >
            {loading ? (
              <>
                <span className="spinner"></span>
                Creating Session...
              </>
            ) : (
              realTimeDuration < 15 ? '❌ Minimum 15 Minutes Required' : '✅ Create Gym Session'
            )}
          </button>
          <button 
            type="button" 
            onClick={onCancel} 
            className="btn-secondary"
            disabled={loading}
          >
            Cancel
          </button>
        </div>

        {/* Message */}
        {message && (
          <div className={`message ${message.includes('❌') ? 'error' : message.includes('🎉') ? 'success' : 'info'}`}>
            {message}
          </div>
        )}
      </form>
    </div>
  );
};

export default CreateGymSession;