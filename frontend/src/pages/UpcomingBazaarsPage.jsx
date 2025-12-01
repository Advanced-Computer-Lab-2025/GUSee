import React, { useState, useEffect } from 'react';
import { Card, Button, Input, Select, Modal } from '../components/ui';
import { bazaarAPI, bazaarApplicationAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './UpcomingBazaarsPage.css';

const UpcomingBazaarsPage = () => {
  const [bazaars, setBazaars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBazaar, setSelectedBazaar] = useState(null);
  const [showApplicationModal, setShowApplicationModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [applicationMessage, setApplicationMessage] = useState({ type: '', text: '' });
  
  const [formData, setFormData] = useState({
    boothSize: '',
    attendees: [{ name: '', email: '' }]
  });
  const [formErrors, setFormErrors] = useState({});

  useEffect(() => {
    fetchBazaars();
  }, []);

  const fetchBazaars = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await bazaarAPI.getUpcomingBazaars();
      if (response.success) {
        setBazaars(response.bazaars || []);
      } else {
        setError(response.message || 'Failed to fetch bazaars');
      }
    } catch (err) {
      console.error('Error fetching bazaars:', err);
      setError(err.message || 'Server error fetching bazaars');
    } finally {
      setLoading(false);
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

  const getStatusBadge = (status) => {
    const statusMap = {
      'upcoming': { label: 'Upcoming', class: 'status-upcoming' },
      'ongoing': { label: 'Ongoing', class: 'status-ongoing' },
      'completed': { label: 'Completed', class: 'status-completed' },
      'cancelled': { label: 'Cancelled', class: 'status-cancelled' }
    };
    const statusInfo = statusMap[status] || { label: status, class: 'status-default' };
    return <span className={`status-badge ${statusInfo.class}`}>{statusInfo.label}</span>;
  };

  const filteredBazaars = bazaars.filter(bazaar => {
    if (!bazaar || !bazaar.name) return false;
    const matchesSearch = bazaar.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (bazaar.description && bazaar.description.toLowerCase().includes(searchTerm.toLowerCase())) ||
                         (bazaar.location && bazaar.location.toLowerCase().includes(searchTerm.toLowerCase()));
    return matchesSearch;
  });

  const handleOpenApplicationModal = (bazaar) => {
    setSelectedBazaar(bazaar);
    setFormData({
      boothSize: '',
      attendees: [{ name: '', email: '', idDocument: '' }]
    });
    setFormErrors({});
    setApplicationMessage({ type: '', text: '' });
    setShowApplicationModal(true);
  };

  const handleCloseApplicationModal = () => {
    setShowApplicationModal(false);
    setSelectedBazaar(null);
    setFormData({
      boothSize: '',
      attendees: [{ name: '', email: '', idDocument: '' }]
    });
    setFormErrors({});
    setApplicationMessage({ type: '', text: '' });
  };

  const handleBoothSizeChange = (e) => {
    setFormData(prev => ({
      ...prev,
      boothSize: e.target.value
    }));
    if (formErrors.boothSize) {
      setFormErrors(prev => ({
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
    
    if (formErrors[`attendee_${index}_${field}`]) {
      setFormErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[`attendee_${index}_${field}`];
        return newErrors;
      });
    }
  };

  const addAttendee = () => {
    if (formData.attendees.length >= 5) {
      setApplicationMessage({ type: 'error', text: 'Maximum 5 attendees allowed' });
      return;
    }
    setFormData(prev => ({
      ...prev,
      attendees: [...prev.attendees, { name: '', email: '', idDocument: '' }]
    }));
  };

  const removeAttendee = (index) => {
    if (formData.attendees.length <= 1) {
      setApplicationMessage({ type: 'error', text: 'At least one attendee is required' });
      return;
    }
    setFormData(prev => ({
      ...prev,
      attendees: prev.attendees.filter((_, i) => i !== index)
    }));
  };

  // Compress image before converting to base64
  const compressImage = (file, maxWidth = 1200, maxHeight = 1200, quality = 0.8) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          if (width > height) {
            if (width > maxWidth) {
              height = (height * maxWidth) / width;
              width = maxWidth;
            }
          } else {
            if (height > maxHeight) {
              width = (width * maxHeight) / height;
              height = maxHeight;
            }
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                reject(new Error('Failed to compress image'));
                return;
              }
              const reader = new FileReader();
              reader.onloadend = () => resolve(reader.result);
              reader.onerror = () => reject(new Error('Failed to read compressed image'));
              reader.readAsDataURL(blob);
            },
            'image/jpeg',
            quality
          );
        };
        img.onerror = () => reject(new Error('Failed to load image'));
        img.src = e.target.result;
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
  };

  const handleAttendeeIdUpload = async (index, file) => {
    if (!file) return;
    
    // Check file extension
    const fileName = file.name.toLowerCase();
    const validExtensions = ['.png', '.jpg', '.jpeg'];
    const hasValidExtension = validExtensions.some(ext => fileName.endsWith(ext));
    
    // Check MIME type
    const validMimeTypes = ['image/png', 'image/jpeg', 'image/jpg'];
    const hasValidMimeType = validMimeTypes.includes(file.type);
    
    if (!hasValidExtension || !hasValidMimeType) {
      setApplicationMessage({ type: 'error', text: 'Please upload a PNG, JPG, or JPEG file only.' });
      return;
    }
    
    if (file.size > 10 * 1024 * 1024) {
      setApplicationMessage({ type: 'error', text: 'File size must be less than 10MB.' });
      return;
    }
    
    try {
      setApplicationMessage({ type: '', text: '' });
      // Handle image files with compression
      const compressedBase64 = await compressImage(file);
      setFormData(prev => ({
        ...prev,
        attendees: prev.attendees.map((att, i) => 
          i === index ? { ...att, idDocument: compressedBase64 } : att
        )
      }));
      
      // Clear any previous errors for this field
      if (formErrors[`attendee_${index}_idDocument`]) {
        setFormErrors(prev => {
          const newErrors = { ...prev };
          delete newErrors[`attendee_${index}_idDocument`];
          return newErrors;
        });
      }
    } catch (err) {
      console.error('Error processing ID document:', err);
      setApplicationMessage({ type: 'error', text: 'Failed to process file. Please try again.' });
    }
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
      if (!attendee.idDocument) {
        newErrors[`attendee_${index}_idDocument`] = 'ID document is required';
      }
    });

    setFormErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmitApplication = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      setApplicationMessage({ type: 'error', text: 'Please fix the errors in the form' });
      return;
    }

    setSubmitting(true);
    setApplicationMessage({ type: '', text: '' });

    try {
      const response = await bazaarApplicationAPI.applyToBazaar(selectedBazaar._id || selectedBazaar.id, {
        boothSize: formData.boothSize,
        attendees: formData.attendees.map(att => ({
          name: att.name.trim(),
          email: att.email.trim(),
          idDocument: att.idDocument
        }))
      });

      setApplicationMessage({
        type: 'success',
        text: response.message || 'Application submitted successfully!'
      });

      // Close modal after 2 seconds
      setTimeout(() => {
        handleCloseApplicationModal();
        fetchBazaars(); // Refresh the list
      }, 2000);

    } catch (error) {
      console.error('Error submitting application:', error);
      setApplicationMessage({
        type: 'error',
        text: error.message || 'Failed to submit application. Please try again.'
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="upcoming-bazaars-page">
        <div className="loading-state">
          <p>Loading upcoming bazaars...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="upcoming-bazaars-page">
        <div className="error-state">
          <p>{error}</p>
          <Button onClick={fetchBazaars} variant="primary">Retry</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="upcoming-bazaars-page">
      <div className="page-header">
        <h1>Upcoming Bazaars</h1>
        <p>Browse and discover upcoming bazaars where you can showcase your products</p>
      </div>

      <div className="search-section">
        <Input
          type="text"
          placeholder="Search bazaars by name, description, or location..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="search-input"
          icon={<Icons.search size={20} />}
        />
      </div>

      <div className="bazaars-stats">
        <p>Showing {filteredBazaars.length} of {bazaars.length} bazaars</p>
      </div>

      {filteredBazaars.length === 0 ? (
        <div className="empty-state">
          <Icons.bazaar size={64} />
          <p>{bazaars.length === 0 ? 'No upcoming bazaars available' : 'No bazaars found matching your search'}</p>
        </div>
      ) : (
        <div className="bazaars-grid">
          {filteredBazaars.map(bazaar => (
            <Card key={bazaar.id} variant="default" padding="lg" className="bazaar-card">
              <div className="bazaar-header">
                <div className="bazaar-icon-wrapper">
                  <Icons.bazaar size={32} />
                </div>
                <div className="bazaar-title-section">
                  <h3 className="bazaar-name">{bazaar.name}</h3>
                  <div className="bazaar-meta">
                    {getStatusBadge(bazaar.status)}
                  </div>
                </div>
              </div>

              <div className="bazaar-content">
                {bazaar.description && (
                  <div className="bazaar-field">
                    <strong>Description:</strong>
                    <p>{bazaar.description}</p>
                  </div>
                )}

                <div className="bazaar-details-grid">
                  <div className="bazaar-detail">
                    <strong>Start Date:</strong>
                    <span>{formatDate(bazaar.startDate)}</span>
                  </div>
                  <div className="bazaar-detail">
                    <strong>End Date:</strong>
                    <span>{formatDate(bazaar.endDate)}</span>
                  </div>
                  <div className="bazaar-detail">
                    <strong>Location:</strong>
                    <span>{bazaar.location}</span>
                  </div>
                  <div className="bazaar-detail">
                    <strong>Registration Deadline:</strong>
                    <span>{formatDate(bazaar.registrationDeadline)}</span>
                  </div>
                </div>

                {bazaar.createdBy && (
                  <div className="bazaar-field">
                    <strong>Created By:</strong>
                    <p>{bazaar.createdBy.firstName} {bazaar.createdBy.lastName} ({bazaar.createdBy.email})</p>
                  </div>
                )}

                <div className="bazaar-actions">
                  <Button
                    variant="primary"
                    onClick={() => handleOpenApplicationModal(bazaar)}
                    fullWidth
                  >
                    <Icons.add size={16} style={{ marginRight: '0.5rem' }} />
                    Apply to Join
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Application Modal */}
      <Modal
        isOpen={showApplicationModal}
        onClose={handleCloseApplicationModal}
        title="Apply to Join Bazaar"
        description={selectedBazaar?.name}
        size="lg"
        closeOnOverlay={!submitting}
      >
        {selectedBazaar && (
          <form onSubmit={handleSubmitApplication} className="application-form-modal">
            {/* Requirements Section */}
            <div className="requirements-section">
              <h4 className="requirements-title">
                <Icons.info size={20} style={{ marginRight: '0.5rem' }} />
                Application Requirements
              </h4>
              <ul className="requirements-list">
                <li>You must provide booth size information (2x2 or 4x4 meters)</li>
                <li>You can add up to 5 attendees who will be present at the bazaar</li>
                <li><strong>Each attendee must have an ID document uploaded</strong> (PNG, JPG, or JPEG format, max 10MB)</li>
                <li>All attendees must provide their full name and email address</li>
              </ul>
            </div>

            <div className="bazaar-summary-modal">
              <div className="bazaar-summary-item">
                <strong>Location:</strong>
                <span>{selectedBazaar.location}</span>
              </div>
              <div className="bazaar-summary-item">
                <strong>Start Date:</strong>
                <span>{formatDate(selectedBazaar.startDate)}</span>
              </div>
              <div className="bazaar-summary-item">
                <strong>End Date:</strong>
                <span>{formatDate(selectedBazaar.endDate)}</span>
              </div>
              <div className="bazaar-summary-item">
                <strong>Registration Deadline:</strong>
                <span>{formatDate(selectedBazaar.registrationDeadline)}</span>
              </div>
            </div>

            <div className="form-section-modal">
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
                  error={formErrors.boothSize}
                />
                {formErrors.boothSize && (
                  <span className="form-error">{formErrors.boothSize}</span>
                )}
              </div>
            </div>

            <div className="form-section-modal">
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

              {formErrors.attendees && (
                <span className="form-error">{formErrors.attendees}</span>
              )}

              <div className="attendees-list-modal">
                {formData.attendees.map((attendee, index) => (
                  <div key={index} className="attendee-card-modal">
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
                        error={formErrors[`attendee_${index}_name`]}
                        required
                      />
                      <Input
                        label="Email"
                        name={`attendee_${index}_email`}
                        type="email"
                        value={attendee.email}
                        onChange={(e) => handleAttendeeChange(index, 'email', e.target.value)}
                        placeholder="Enter attendee's email"
                        error={formErrors[`attendee_${index}_email`]}
                        required
                      />
                      <div className="attendee-id-upload">
                        <label className="attendee-id-label">
                          ID Document <span className="required-asterisk">*</span>
                        </label>
                        <div className="attendee-id-upload-wrapper">
                          <input
                            type="file"
                            accept=".png,.jpg,.jpeg,image/png,image/jpeg,image/jpg"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                handleAttendeeIdUpload(index, file);
                              }
                            }}
                            className="attendee-id-input"
                            required
                          />
                          <div className="attendee-id-display">
                            {attendee.idDocument ? (
                              <div className="attendee-id-preview">
                                <img src={attendee.idDocument} alt="ID preview" className="attendee-id-preview-img" />
                                <span className="attendee-id-preview-text">ID uploaded</span>
                              </div>
                            ) : (
                              <div className="attendee-id-placeholder">
                                <Icons.download size={20} />
                                <span>Click to upload ID</span>
                                <small>PNG, JPG, or JPEG (max 10MB)</small>
                              </div>
                            )}
                          </div>
                        </div>
                        {formErrors[`attendee_${index}_idDocument`] && (
                          <span className="form-error">{formErrors[`attendee_${index}_idDocument`]}</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {applicationMessage.text && (
              <div className={`form-message form-message-${applicationMessage.type}`}>
                {applicationMessage.text}
              </div>
            )}

            <Modal.Footer>
              <Button
                type="button"
                variant="secondary"
                onClick={handleCloseApplicationModal}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={submitting}
                disabled={submitting}
              >
                Submit Application
              </Button>
            </Modal.Footer>
          </form>
        )}
      </Modal>
    </div>
  );
};

export default UpcomingBazaarsPage;

