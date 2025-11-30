import React, { useState } from 'react';
import { Card, Input, Button, Select } from '../components/ui';
import { bazaarAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './CreateConferencePage.css';

const CreateConferencePage = () => {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    fullAgenda: '',
    websiteLink: '',
    requiredBudget: '',
    fundingSource: 'GUC',
    extraRequiredResources: '',
    startDate: '',
    startTime: '',
    endDate: '',
    endTime: ''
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
      newErrors.name = 'Conference name is required';
    }

    if (!formData.description.trim()) {
      newErrors.description = 'Description is required';
    } else if (formData.description.trim().length < 10) {
      newErrors.description = 'Description must be at least 10 characters';
    }

    if (!formData.fullAgenda.trim()) {
      newErrors.fullAgenda = 'Full agenda is required';
    } else if (formData.fullAgenda.trim().length < 20) {
      newErrors.fullAgenda = 'Full agenda must be at least 20 characters';
    }

    if (!formData.websiteLink.trim()) {
      newErrors.websiteLink = 'Conference website link is required';
    } else {
      // Validate URL format
      try {
        new URL(formData.websiteLink);
      } catch (e) {
        newErrors.websiteLink = 'Please enter a valid URL (e.g., https://example.com)';
      }
    }

    if (!formData.requiredBudget || parseFloat(formData.requiredBudget) < 0) {
      newErrors.requiredBudget = 'Required budget must be a positive number';
    }

    if (!formData.fundingSource) {
      newErrors.fundingSource = 'Funding source is required';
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

    // Validate date logic
    if (formData.startDate && formData.endDate) {
      const start = combineDateTime(formData.startDate, formData.startTime);
      const end = combineDateTime(formData.endDate, formData.endTime);

      if (start && end && end <= start) {
        newErrors.endDate = 'End date and time must be after start date and time';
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

      const response = await bazaarAPI.createConference({
        name: formData.name.trim(),
        description: formData.description.trim(),
        fullAgenda: formData.fullAgenda.trim(),
        websiteLink: formData.websiteLink.trim(),
        requiredBudget: parseFloat(formData.requiredBudget),
        fundingSource: formData.fundingSource,
        extraRequiredResources: formData.extraRequiredResources.trim(),
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString()
      });

      setMessage({
        type: 'success',
        text: response.message || 'Conference created successfully!'
      });

      // Reset form
      setFormData({
        name: '',
        description: '',
        fullAgenda: '',
        websiteLink: '',
        requiredBudget: '',
        fundingSource: 'GUC',
        extraRequiredResources: '',
        startDate: '',
        startTime: '',
        endDate: '',
        endTime: ''
      });
      setErrors({});

    } catch (error) {
      console.error('Error creating conference:', error);
      setMessage({
        type: 'error',
        text: error.message || 'Failed to create conference. Please try again.'
      });
    } finally {
      setLoading(false);
    }
  };

  // Get today's date in YYYY-MM-DD format for date input min attribute
  const today = new Date().toISOString().split('T')[0];

  return (
    <div className="create-conference-page">
      <Card variant="default" padding="lg">
        <Card.Header>
          <Card.Title>Create New Conference</Card.Title>
          <Card.Description>
            Fill in the details below to create a new conference. The conference website link should contain all detailed information.
          </Card.Description>
        </Card.Header>

        <Card.Content>
          <form onSubmit={handleSubmit} className="create-conference-form">
            <Input
              label="Conference Name"
              name="name"
              value={formData.name}
              onChange={handleChange}
              error={errors.name}
              placeholder="Enter conference name"
              required
            />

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
              <Input
                label="Required Budget"
                name="requiredBudget"
                type="number"
                step="0.01"
                min="0"
                value={formData.requiredBudget}
                onChange={handleChange}
                error={errors.requiredBudget}
                placeholder="0.00"
                hint="Enter budget amount"
                required
              />
              <Select
                label="Funding Source"
                name="fundingSource"
                value={formData.fundingSource}
                onChange={handleChange}
                error={errors.fundingSource}
                options={[
                  { value: 'GUC', label: 'GUC' },
                  { value: 'external', label: 'External' }
                ]}
                required
              />
            </div>

            <Input
              label="Conference Website Link"
              name="websiteLink"
              type="url"
              value={formData.websiteLink}
              onChange={handleChange}
              error={errors.websiteLink}
              placeholder="https://conference.example.com"
              hint="Link to the conference landing page with all details"
              required
            />

            <div className="form-group">
              <label className="input-label">Short Description</label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                placeholder="Enter a short description of the conference..."
                rows={4}
                className={`textarea ${errors.description ? 'textarea-error' : ''}`}
                required
              />
              {errors.description && (
                <span className="input-error-text">{errors.description}</span>
              )}
              <p className="input-hint">Minimum 10 characters</p>
            </div>

            <div className="form-group">
              <label className="input-label">Full Agenda</label>
              <textarea
                name="fullAgenda"
                value={formData.fullAgenda}
                onChange={handleChange}
                placeholder="Enter the full agenda of the conference..."
                rows={6}
                className={`textarea ${errors.fullAgenda ? 'textarea-error' : ''}`}
                required
              />
              {errors.fullAgenda && (
                <span className="input-error-text">{errors.fullAgenda}</span>
              )}
              <p className="input-hint">Minimum 20 characters</p>
            </div>

            <div className="form-group">
              <label className="input-label">Extra Required Resources (Optional)</label>
              <textarea
                name="extraRequiredResources"
                value={formData.extraRequiredResources}
                onChange={handleChange}
                placeholder="Enter any extra resources required for the conference..."
                rows={3}
                className="textarea"
              />
              <p className="input-hint">Optional: Specify any additional resources needed</p>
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
                Create Conference
              </Button>
            </div>
          </form>
        </Card.Content>
      </Card>
    </div>
  );
};

export default CreateConferencePage;

