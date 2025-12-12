import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Button, Input, Select, Modal } from '../components/ui';
import { bazaarAPI, bazaarApplicationAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './UpcomingBazaarsPage.css';

const UpcomingBazaarsPage = () => {
  const { t } = useTranslation();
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

  const fetchBazaars = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const response = await bazaarAPI.getUpcomingBazaars();
      if (response.success) {
        setBazaars(response.bazaars || []);
      } else {
        setError(response.message || t('common.error'));
      }
    } catch (err) {
      console.error('Error fetching bazaars:', err);
      setError(err.message || t('common.somethingWentWrong'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchBazaars();
  }, [fetchBazaars]);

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
      'upcoming': { label: t('registrations.upcoming'), class: 'status-upcoming' },
      'ongoing': { label: t('common.ongoing'), class: 'status-ongoing' },
      'completed': { label: t('events.completed'), class: 'status-completed' },
      'cancelled': { label: t('events.cancelled'), class: 'status-cancelled' }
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
      setApplicationMessage({ type: 'error', text: t('vendor.bazaars.applicationModal.maxAttendees') });
      return;
    }
    setFormData(prev => ({
      ...prev,
      attendees: [...prev.attendees, { name: '', email: '', idDocument: '' }]
    }));
  };

  const removeAttendee = (index) => {
    if (formData.attendees.length <= 1) {
      setApplicationMessage({ type: 'error', text: t('vendor.bazaars.applicationModal.minAttendees') });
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
      setApplicationMessage({ type: 'error', text: t('vendor.bazaars.applicationModal.invalidFile') });
      return;
    }
    
    if (file.size > 10 * 1024 * 1024) {
      setApplicationMessage({ type: 'error', text: t('vendor.bazaars.applicationModal.fileTooLarge') });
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
      setApplicationMessage({ type: 'error', text: t('vendor.bazaars.applicationModal.processingError') });
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.boothSize) {
      newErrors.boothSize = t('vendor.bazaars.applicationModal.boothSizeRequired');
    }

    if (formData.attendees.length === 0) {
      newErrors.attendees = t('vendor.bazaars.applicationModal.minAttendees');
    }

    formData.attendees.forEach((attendee, index) => {
      if (!attendee.name.trim()) {
        newErrors[`attendee_${index}_name`] = t('vendor.bazaars.applicationModal.nameRequired');
      }
      if (!attendee.email.trim()) {
        newErrors[`attendee_${index}_email`] = t('vendor.bazaars.applicationModal.emailRequired');
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(attendee.email)) {
        newErrors[`attendee_${index}_email`] = t('vendor.bazaars.applicationModal.emailInvalid');
      }
      if (!attendee.idDocument) {
        newErrors[`attendee_${index}_idDocument`] = t('vendor.bazaars.applicationModal.idDocumentRequired');
      }
    });

    setFormErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmitApplication = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      setApplicationMessage({ type: 'error', text: t('common.error') });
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
          <p>{t('vendor.bazaars.loading')}</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="upcoming-bazaars-page">
        <div className="error-state">
          <p>{error}</p>
          <Button onClick={fetchBazaars} variant="primary">{t('common.retry')}</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="upcoming-bazaars-page">
      <div className="page-header">
        <h1>{t('vendor.bazaars.title')}</h1>
        <p>{t('vendor.bazaars.subtitle')}</p>
      </div>

      <div className="search-section">
        <Input
          type="text"
          placeholder={t('vendor.bazaars.search')}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="search-input"
          icon={<Icons.search size={20} />}
        />
      </div>

      <div className="bazaars-stats">
        <p>{t('vendor.bazaars.showing')} {filteredBazaars.length} {t('vendor.bazaars.of')} {bazaars.length} {t('vendor.bazaars.bazaarsCount')}</p>
      </div>

      {filteredBazaars.length === 0 ? (
        <div className="empty-state">
          <Icons.bazaar size={64} />
          <p>{bazaars.length === 0 ? t('vendor.bazaars.noBazaars') : t('vendor.bazaars.noBazaarsMatch')}</p>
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
                    <strong>{t('common.description')}:</strong>
                    <p>{bazaar.description}</p>
                  </div>
                )}

                <div className="bazaar-details-grid">
                  <div className="bazaar-detail">
                    <strong>{t('common.startDate')}:</strong>
                    <span>{formatDate(bazaar.startDate)}</span>
                  </div>
                  <div className="bazaar-detail">
                    <strong>{t('common.endDate')}:</strong>
                    <span>{formatDate(bazaar.endDate)}</span>
                  </div>
                  <div className="bazaar-detail">
                    <strong>{t('common.location')}:</strong>
                    <span>{bazaar.location}</span>
                  </div>
                  <div className="bazaar-detail">
                    <strong>{t('vendor.bazaars.registrationDeadline')}:</strong>
                    <span>{formatDate(bazaar.registrationDeadline)}</span>
                  </div>
                </div>

                {bazaar.createdBy && (
                  <div className="bazaar-field">
                    <strong>{t('vendor.bazaars.createdBy')}:</strong>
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
                    {t('vendor.bazaars.applyToJoin')}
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
        title={t('vendor.bazaars.applicationModal.title')}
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
                {t('vendor.bazaars.applicationModal.requirements')}
              </h4>
              <ul className="requirements-list">
                <li>{t('vendor.bazaars.applicationModal.requirementsList.boothSize')}</li>
                <li>{t('vendor.bazaars.applicationModal.requirementsList.attendees')}</li>
                <li>{t('vendor.bazaars.applicationModal.requirementsList.idDocuments')}</li>
                <li>{t('vendor.bazaars.applicationModal.requirementsList.payment')}</li>
              </ul>
            </div>

            <div className="bazaar-summary-modal">
              <div className="bazaar-summary-item">
                <strong>{t('common.location')}:</strong>
                <span>{selectedBazaar.location}</span>
              </div>
              <div className="bazaar-summary-item">
                <strong>{t('common.startDate')}:</strong>
                <span>{formatDate(selectedBazaar.startDate)}</span>
              </div>
              <div className="bazaar-summary-item">
                <strong>{t('common.endDate')}:</strong>
                <span>{formatDate(selectedBazaar.endDate)}</span>
              </div>
              <div className="bazaar-summary-item">
                <strong>{t('vendor.bazaars.registrationDeadline')}:</strong>
                <span>{formatDate(selectedBazaar.registrationDeadline)}</span>
              </div>
            </div>

            <div className="form-section-modal">
              <h3 className="form-section-title">{t('vendor.bazaars.applicationModal.boothSize')}</h3>
              
              <div className="form-field">
                <label className="form-label">{t('vendor.bazaars.applicationModal.boothSize')}</label>
                <Select
                  value={formData.boothSize}
                  onChange={handleBoothSizeChange}
                  options={[
                    { value: '', label: t('vendor.bazaars.applicationModal.selectBoothSize') },
                    { value: '2x2', label: t('vendor.bazaars.applicationModal.boothSize2x2') },
                    { value: '4x4', label: t('vendor.bazaars.applicationModal.boothSize4x4') }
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
                <h3 className="form-section-title">{t('vendor.bazaars.applicationModal.attendees')}</h3>
                {formData.attendees.length < 5 && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={addAttendee}
                  >
                    <Icons.add size={16} style={{ marginRight: '0.5rem' }} />
                    {t('vendor.bazaars.applicationModal.addAttendee')}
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
                      <h4>{t('vendor.bazaars.applicationModal.attendees')} {index + 1}</h4>
                      {formData.attendees.length > 1 && (
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          onClick={() => removeAttendee(index)}
                        >
                          <Icons.remove size={16} /> {t('vendor.bazaars.applicationModal.removeAttendee')}
                        </Button>
                      )}
                    </div>
                    <div className="attendee-fields">
                      <Input
                        label={t('vendor.bazaars.applicationModal.attendeeName')}
                        name={`attendee_${index}_name`}
                        value={attendee.name}
                        onChange={(e) => handleAttendeeChange(index, 'name', e.target.value)}
                        placeholder={t('vendor.bazaars.applicationModal.attendeeName')}
                        error={formErrors[`attendee_${index}_name`]}
                        required
                      />
                      <Input
                        label={t('vendor.bazaars.applicationModal.attendeeEmail')}
                        name={`attendee_${index}_email`}
                        type="email"
                        value={attendee.email}
                        onChange={(e) => handleAttendeeChange(index, 'email', e.target.value)}
                        placeholder={t('vendor.bazaars.applicationModal.attendeeEmail')}
                        error={formErrors[`attendee_${index}_email`]}
                        required
                      />
                      <div className="attendee-id-upload">
                        <label className="attendee-id-label">
                          {t('vendor.bazaars.applicationModal.idDocument')} <span className="required-asterisk">*</span>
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
                                <span className="attendee-id-preview-text">{t('vendor.bazaars.applicationModal.fileSelected')}</span>
                              </div>
                            ) : (
                              <div className="attendee-id-placeholder">
                                <Icons.download size={20} />
                                <span>{t('vendor.bazaars.applicationModal.chooseFile')}</span>
                                <small>{t('vendor.bazaars.applicationModal.idDocument')}</small>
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
                {t('common.cancel')}
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={submitting}
                disabled={submitting}
              >
                {submitting ? t('vendor.bazaars.applicationModal.submitting') : t('vendor.bazaars.applicationModal.submit')}
              </Button>
            </Modal.Footer>
          </form>
        )}
      </Modal>
    </div>
  );
};

export default UpcomingBazaarsPage;

