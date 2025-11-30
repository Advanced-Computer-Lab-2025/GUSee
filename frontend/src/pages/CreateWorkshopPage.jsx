import React, { useState } from 'react';
import { Card, Input, Button, Select } from '../components/ui';
import { workshopAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './CreateWorkshopPage.css';

const CreateWorkshopPage = () => {
  const [formData, setFormData] = useState({
    name: '',
    location: 'GUC Cairo',
    description: '',
    fullAgenda: '',
    facultyResponsible: '',
    participatingProfessors: '',
    requiredBudget: '',
    fundingSource: 'GUC',
    extraRequiredResources: '',
    capacity: '',
    startDate: '',
    startTime: '',
    endDate: '',
    endTime: '',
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
      newErrors.name = 'Workshop name is required';
    }

    if (!formData.location) {
      newErrors.location = 'Location is required';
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

    if (!formData.facultyResponsible.trim()) {
      newErrors.facultyResponsible = 'Faculty responsible is required';
    }

    if (!formData.requiredBudget || parseFloat(formData.requiredBudget) < 0) {
      newErrors.requiredBudget = 'Required budget must be a positive number';
    }

    if (!formData.fundingSource) {
      newErrors.fundingSource = 'Funding source is required';
    }

    if (!formData.capacity || parseInt(formData.capacity) < 1) {
      newErrors.capacity = 'Capacity must be at least 1';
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
        newErrors.registrationDeadlineDate = 'Registration deadline must be before the workshop start date and time';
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

      // Process participating professors (split by comma or newline)
      const participatingProfessors = formData.participatingProfessors
        .split(/[,\n]/)
        .map(p => p.trim())
        .filter(p => p);

      const response = await workshopAPI.createWorkshop({
        name: formData.name.trim(),
        location: formData.location,
        description: formData.description.trim(),
        fullAgenda: formData.fullAgenda.trim(),
        facultyResponsible: formData.facultyResponsible.trim(),
        participatingProfessors: participatingProfessors,
        requiredBudget: parseFloat(formData.requiredBudget),
        fundingSource: formData.fundingSource,
        extraRequiredResources: formData.extraRequiredResources.trim(),
        capacity: parseInt(formData.capacity),
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        registrationDeadline: registrationDeadline.toISOString()
      });

      setMessage({
        type: 'success',
        text: response.message || 'Workshop created successfully and submitted for approval!'
      });

      // Reset form
      setFormData({
        name: '',
        location: 'GUC Cairo',
        description: '',
        fullAgenda: '',
        facultyResponsible: '',
        participatingProfessors: '',
        requiredBudget: '',
        fundingSource: 'GUC',
        extraRequiredResources: '',
        capacity: '',
        startDate: '',
        startTime: '',
        endDate: '',
        endTime: '',
        registrationDeadlineDate: '',
        registrationDeadlineTime: ''
      });
      setErrors({});

    } catch (error) {
      console.error('Error creating workshop:', error);
      setMessage({
        type: 'error',
        text: error.message || 'Failed to create workshop. Please try again.'
      });
    } finally {
      setLoading(false);
    }
  };

  // Get today's date in YYYY-MM-DD format for date input min attribute
  const today = new Date().toISOString().split('T')[0];

  return (
    <div className="create-workshop-page">
      <Card variant="default" padding="lg">
        <Card.Header>
          <Card.Title>Create New Workshop</Card.Title>
          <Card.Description>
            Fill in the details below to create a new workshop. The workshop will be submitted for approval.
          </Card.Description>
        </Card.Header>

        <Card.Content>
          <form onSubmit={handleSubmit} className="create-workshop-form">
            <Input
              label="Workshop Name"
              name="name"
              value={formData.name}
              onChange={handleChange}
              error={errors.name}
              placeholder="Enter workshop name"
              required
            />

            <div className="form-row">
              <Select
                label="Location"
                name="location"
                value={formData.location}
                onChange={handleChange}
                error={errors.location}
                options={[
                  { value: 'GUC Cairo', label: 'GUC Cairo' },
                  { value: 'GUC Berlin', label: 'GUC Berlin' }
                ]}
                required
              />
              <Input
                label="Faculty Responsible"
                name="facultyResponsible"
                value={formData.facultyResponsible}
                onChange={handleChange}
                error={errors.facultyResponsible}
                placeholder="e.g., MET, IET, etc."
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

            <div className="form-row">
              <Input
                label="Capacity"
                name="capacity"
                type="number"
                min="1"
                value={formData.capacity}
                onChange={handleChange}
                error={errors.capacity}
                placeholder="Enter maximum number of participants"
                hint="Maximum number of participants"
                required
              />
            </div>

            <div className="form-group">
              <label className="input-label">Participating Professor(s)</label>
              <textarea
                name="participatingProfessors"
                value={formData.participatingProfessors}
                onChange={handleChange}
                placeholder="Enter professor names separated by commas or new lines..."
                rows={3}
                className="textarea"
              />
              <p className="input-hint">Separate multiple professors with commas or new lines</p>
            </div>

            <div className="form-group">
              <label className="input-label">Short Description</label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                placeholder="Enter a short description of the workshop..."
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
                placeholder="Enter the full agenda of the workshop..."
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
                placeholder="Enter any extra resources required for the workshop..."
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
                Create Workshop
              </Button>
            </div>
          </form>
        </Card.Content>
      </Card>
    </div>
  );
};

export default CreateWorkshopPage;

