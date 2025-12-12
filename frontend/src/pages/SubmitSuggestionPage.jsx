import React, { useState } from 'react';
import { Card, Input, Button } from '../components/ui';
import { specialEventSuggestionAPI } from '../services/api';
import './SubmitSuggestionPage.css';

const SubmitSuggestionPage = () => {
  const [formData, setFormData] = useState({
    name: '',
    type: '',
    artistName: '',
    additionalNotes: ''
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

  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Event name is required';
    }

    if (!formData.type.trim()) {
      newErrors.type = 'Event type is required';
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
      const payload = {
        name: formData.name.trim(),
        type: formData.type.trim(),
        artistName: formData.artistName.trim(),
        additionalNotes: formData.additionalNotes.trim()
      };

      const response = await specialEventSuggestionAPI.submit(payload);

      setMessage({
        type: 'success',
        text: response.message || 'Suggestion submitted successfully!'
      });

      // Reset form
      setFormData({
        name: '',
        type: '',
        artistName: '',
        additionalNotes: ''
      });
      setErrors({});

    } catch (error) {
      console.error('Error submitting suggestion:', error);
      setMessage({
        type: 'error',
        text: error.message || 'Failed to submit suggestion. Please try again.'
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="submit-suggestion-page">
      <Card variant="default" padding="lg">
        <Card.Header>
          <Card.Title>Submit Special Event Suggestion</Card.Title>
          <Card.Description>
            Have an idea for a special event? Submit your suggestion for concerts, theater shows, or other collaborations!
          </Card.Description>
        </Card.Header>

        <Card.Content>
          <form onSubmit={handleSubmit} className="submit-suggestion-form">
            <Input
              label="Event Name"
              name="name"
              value={formData.name}
              onChange={handleChange}
              error={errors.name}
              placeholder="e.g., Spring Concert, Jazz Night"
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

            <Input
              label="Artist Name / Performer Name"
              name="artistName"
              value={formData.artistName}
              onChange={handleChange}
              error={errors.artistName}
              placeholder="e.g., Taylor Swift, Local Jazz Band"
              hint="Optional: Name of the artist or performer for the event"
            />

            <div className="form-group">
              <label className="input-label">Additional Notes</label>
              <textarea
                name="additionalNotes"
                value={formData.additionalNotes}
                onChange={handleChange}
                placeholder="Any additional information, requirements, or ideas you'd like to share..."
                rows={3}
                className="textarea"
              />
              <p className="input-hint">Optional: Share any additional thoughts or requirements</p>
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
                Submit Suggestion
              </Button>
            </div>
          </form>
        </Card.Content>
      </Card>
    </div>
  );
};

export default SubmitSuggestionPage;
