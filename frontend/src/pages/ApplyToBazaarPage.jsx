import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, Input, Button, Select } from '../components/ui';
import { bazaarAPI, bazaarApplicationAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './ApplyToBazaarPage.css';

const ApplyToBazaarPage = () => {
  const { bazaarId } = useParams();
  const navigate = useNavigate();
  
  const [bazaar, setBazaar] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState({ type: '', text: '' });

  const [formData, setFormData] = useState({
    boothSize: '',
    attendees: [
      { name: '', email: '' }
    ]
  });

  const [errors, setErrors] = useState({});

  useEffect(() => {
    fetchBazaarDetails();
  }, [bazaarId]);

  const fetchBazaarDetails = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await bazaarAPI.getUpcomingBazaars();
      if (response.success) {
        const foundBazaar = response.bazaars.find(b => (b._id || b.id) === bazaarId);
        if (foundBazaar) {
          setBazaar(foundBazaar);
        } else {
          setError('Bazaar not found');
        }
      } else {
        setError(response.message || 'Failed to fetch bazaar details');
      }
    } catch (err) {
      console.error('Error fetching bazaar details:', err);
      setError(err.message || 'Server error fetching bazaar details');
    } finally {
      setLoading(false);
    }
  };

  const handleBoothSizeChange = (e) => {
    setFormData(prev => ({
      ...prev,
      boothSize: e.target.value
    }));
    if (errors.boothSize) {
      setErrors(prev => ({
        ...prev,
        boothSize: ''
      }));
    }
  };

  const handleAttendeeChange = (index, field, value) => {
    setFormData(prev => ({
      ...prev,
      attendees: prev.attendees.map((att, i) => 
        i === index ? { ...att, [field]: value } : att
      )
    }));
    
    // Clear errors for this field
    if (errors[`attendee_${index}_${field}`]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[`attendee_${index}_${field}`];
        return newErrors;
      });
    }
  };

  const addAttendee = () => {
    if (formData.attendees.length >= 5) {
      setMessage({ type: 'error', text: 'Maximum 5 attendees allowed' });
      return;
    }
    setFormData(prev => ({
      ...prev,
      attendees: [...prev.attendees, { name: '', email: '' }]
    }));
  };

  const removeAttendee = (index) => {
    if (formData.attendees.length <= 1) {
      setMessage({ type: 'error', text: 'At least one attendee is required' });
      return;
    }
    setFormData(prev => ({
      ...prev,
      attendees: prev.attendees.filter((_, i) => i !== index)
    }));
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.boothSize) {
      newErrors.boothSize = 'Booth size is required';
    }

    if (formData.attendees.length === 0) {
      newErrors.attendees = 'At least one attendee is required';
    }

    formData.attendees.forEach((attendee, index) => {
      if (!attendee.name.trim()) {
        newErrors[`attendee_${index}_name`] = 'Name is required';
      }
      if (!attendee.email.trim()) {
        newErrors[`attendee_${index}_email`] = 'Email is required';
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(attendee.email)) {
        newErrors[`attendee_${index}_email`] = 'Invalid email format';
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      setMessage({ type: 'error', text: 'Please fix the errors in the form' });
      return;
    }

    setSubmitting(true);
    setMessage({ type: '', text: '' });

    try {
      const response = await bazaarApplicationAPI.applyToBazaar(bazaarId, {
        boothSize: formData.boothSize,
        attendees: formData.attendees.map(att => ({
          name: att.name.trim(),
          email: att.email.trim()
        }))
      });

      setMessage({
        type: 'success',
        text: response.message || 'Application submitted successfully!'
      });

      // Redirect after 2 seconds
      setTimeout(() => {
        navigate('/vendor/upcoming-bazaars');
      }, 2000);

    } catch (error) {
      console.error('Error submitting application:', error);
      setMessage({
        type: 'error',
        text: error.message || 'Failed to submit application. Please try again.'
      });
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="apply-bazaar-page">
        <div className="loading-state">
          <p>Loading bazaar details...</p>
        </div>
      </div>
    );
  }

  if (error || !bazaar) {
    return (
      <div className="apply-bazaar-page">
        <div className="error-state">
          <p>{error || 'Bazaar not found'}</p>
          <Button onClick={() => navigate('/vendor/upcoming-bazaars')} variant="primary">Go Back</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="apply-bazaar-page">
      <Card variant="default" padding="lg">
        <Card.Header>
          <div className="bazaar-header-info">
            <div className="bazaar-icon-wrapper">
              <Icons.bazaar size={32} />
            </div>
            <div>
              <Card.Title>Apply to Join Bazaar</Card.Title>
              <Card.Description>{bazaar.name}</Card.Description>
            </div>
          </div>
        </Card.Header>

        <Card.Content>
          <div className="bazaar-summary">
            <div className="bazaar-summary-item">
              <strong>Location:</strong>
              <span>{bazaar.location}</span>
            </div>
            <div className="bazaar-summary-item">
              <strong>Start Date:</strong>
              <span>{formatDate(bazaar.startDate)}</span>
            </div>
            <div className="bazaar-summary-item">
              <strong>End Date:</strong>
              <span>{formatDate(bazaar.endDate)}</span>
            </div>
            <div className="bazaar-summary-item">
              <strong>Registration Deadline:</strong>
              <span>{formatDate(bazaar.registrationDeadline)}</span>
            </div>
          </div>

          {bazaar.description && (
            <div className="bazaar-description">
              <strong>Description:</strong>
              <p>{bazaar.description}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="application-form">
            <div className="form-section">
              <h3 className="form-section-title">Booth Information</h3>
              
              <div className="form-field">
                <label className="form-label">Booth Size</label>
                <Select
                  value={formData.boothSize}
                  onChange={handleBoothSizeChange}
                  options={[
                    { value: '', label: 'Select booth size' },
                    { value: '2x2', label: '2x2 meters' },
                    { value: '4x4', label: '4x4 meters' }
                  ]}
                  error={errors.boothSize}
                />
                {errors.boothSize && (
                  <span className="form-error">{errors.boothSize}</span>
                )}
              </div>
            </div>

            <div className="form-section">
              <div className="form-section-header">
                <h3 className="form-section-title">Attendees (Maximum 5)</h3>
                {formData.attendees.length < 5 && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={addAttendee}
                  >
                    <Icons.add size={16} style={{ marginRight: '0.5rem' }} />
                    Add Attendee
                  </Button>
                )}
              </div>

              {errors.attendees && (
                <span className="form-error">{errors.attendees}</span>
              )}

              <div className="attendees-list">
                {formData.attendees.map((attendee, index) => (
                  <Card key={index} variant="default" padding="md" className="attendee-card">
                    <div className="attendee-card-header">
                      <h4>Attendee {index + 1}</h4>
                      {formData.attendees.length > 1 && (
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          onClick={() => removeAttendee(index)}
                        >
                          <Icons.remove size={16} />
                        </Button>
                      )}
                    </div>
                    <div className="attendee-fields">
                      <Input
                        label="Full Name"
                        name={`attendee_${index}_name`}
                        value={attendee.name}
                        onChange={(e) => handleAttendeeChange(index, 'name', e.target.value)}
                        placeholder="Enter attendee's full name"
                        error={errors[`attendee_${index}_name`]}
                        required
                      />
                      <Input
                        label="Email"
                        name={`attendee_${index}_email`}
                        type="email"
                        value={attendee.email}
                        onChange={(e) => handleAttendeeChange(index, 'email', e.target.value)}
                        placeholder="Enter attendee's email"
                        error={errors[`attendee_${index}_email`]}
                        required
                      />
                    </div>
                  </Card>
                ))}
              </div>
            </div>

            {message.text && (
              <div className={`form-message form-message-${message.type}`}>
                {message.text}
              </div>
            )}

            <div className="form-actions">
              <Button
                type="button"
                variant="secondary"
                onClick={() => navigate('/vendor/upcoming-bazaars')}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={submitting}
                disabled={submitting}
              >
                Submit Application
              </Button>
            </div>
          </form>
        </Card.Content>
      </Card>
    </div>
  );
};

export default ApplyToBazaarPage;

