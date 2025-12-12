import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Card, Input, Button, Select } from '../components/ui';
import { boothApplicationAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './ApplyToBoothPage.css';

const ApplyToBoothPage = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const [formData, setFormData] = useState({
    boothSize: '',
    duration: '',
    location: '',
    locationCoordinates: null,
    startDate: '',
    attendees: [
      { name: '', email: '', idDocument: '' }
    ]
  });

  const [errors, setErrors] = useState({});
  const [selectedMapPoint, setSelectedMapPoint] = useState(null);
  const [selectedSection, setSelectedSection] = useState(null);
  const [mapImageLoaded, setMapImageLoaded] = useState(false);

  // Predefined platform sections with names and coordinates
  const platformSections = [
    { id: 'A1', name: 'Section A1', x: 10, y: 15 },
    { id: 'A2', name: 'Section A2', x: 25, y: 15 },
    { id: 'A3', name: 'Section A3', x: 40, y: 15 },
    { id: 'A4', name: 'Section A4', x: 55, y: 15 },
    { id: 'A5', name: 'Section A5', x: 70, y: 15 },
    { id: 'A6', name: 'Section A6', x: 85, y: 15 },
    { id: 'B1', name: 'Section B1', x: 10, y: 35 },
    { id: 'B2', name: 'Section B2', x: 25, y: 35 },
    { id: 'B3', name: 'Section B3', x: 40, y: 35 },
    { id: 'B4', name: 'Section B4', x: 55, y: 35 },
    { id: 'B5', name: 'Section B5', x: 70, y: 35 },
    { id: 'B6', name: 'Section B6', x: 85, y: 35 },
    { id: 'B7', name: 'Section B7', x: 10, y: 50 },
    { id: 'B8', name: 'Section B8', x: 25, y: 50 },
    { id: 'C1', name: 'Section C1', x: 40, y: 50 },
    { id: 'C2', name: 'Section C2', x: 55, y: 50 },
    { id: 'C3', name: 'Section C3', x: 70, y: 50 },
    { id: 'C4', name: 'Section C4', x: 85, y: 50 },
    { id: 'D1', name: 'Section D1', x: 10, y: 70 },
    { id: 'D2', name: 'Section D2', x: 25, y: 70 },
    { id: 'D3', name: 'Section D3', x: 40, y: 70 },
    { id: 'D4', name: 'Section D4', x: 55, y: 70 },
    { id: 'E1', name: 'Section E1', x: 70, y: 70 },
    { id: 'E2', name: 'Section E2', x: 85, y: 70 },
  ];

  const handleChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
    
    if (errors[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: ''
      }));
    }
  };

  const handleMapClick = (e) => {
    const mapContainer = e.currentTarget;
    const rect = mapContainer.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    // Calculate percentage coordinates for responsive positioning
    const xPercent = (x / rect.width) * 100;
    const yPercent = (y / rect.height) * 100;
    
    // Find the nearest section based on click coordinates
    let nearestSection = null;
    let minDistance = Infinity;
    
    platformSections.forEach(section => {
      const distance = Math.sqrt(
        Math.pow(xPercent - section.x, 2) + Math.pow(yPercent - section.y, 2)
      );
      if (distance < minDistance) {
        minDistance = distance;
        nearestSection = section;
      }
    });
    
    if (nearestSection) {
      const coordinates = {
        x: Math.round(x),
        y: Math.round(y),
        xPercent: Math.round(xPercent * 100) / 100,
        yPercent: Math.round(yPercent * 100) / 100
      };
      
      setSelectedMapPoint(coordinates);
      setSelectedSection(nearestSection);
      setFormData(prev => ({
        ...prev,
        location: nearestSection.id,
        locationCoordinates: {
          ...coordinates,
          sectionId: nearestSection.id,
          sectionName: nearestSection.name
        }
      }));
      
      // Clear location error if exists
      if (errors.location) {
        setErrors(prev => ({
          ...prev,
          location: ''
        }));
      }
    }
  };

  const handleSectionSelect = (section) => {
    setSelectedSection(section);
    setFormData(prev => ({
      ...prev,
      location: section.id,
      locationCoordinates: {
        x: section.x,
        y: section.y,
        xPercent: section.x,
        yPercent: section.y,
        sectionId: section.id,
        sectionName: section.name
      }
    }));
    
    // Clear location error if exists
    if (errors.location) {
      setErrors(prev => ({
        ...prev,
        location: ''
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
      setMessage({ type: 'error', text: t('vendor.booth.maxAttendees') });
      return;
    }
    setFormData(prev => ({
      ...prev,
      attendees: [...prev.attendees, { name: '', email: '', idDocument: '' }]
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
      setMessage({ type: 'error', text: t('vendor.booth.invalidFile') });
      return;
    }
    
    if (file.size > 10 * 1024 * 1024) {
      setMessage({ type: 'error', text: t('vendor.booth.fileTooLarge') });
      return;
    }
    try {
      setMessage({ type: '', text: '' });
      // Handle image files with compression
      const compressedBase64 = await compressImage(file);
      setFormData(prev => ({
        ...prev,
        attendees: prev.attendees.map((att, i) => 
          i === index ? { ...att, idDocument: compressedBase64 } : att
        )
      }));
    } catch (error) {
      console.error('Error processing ID image:', error);
      setMessage({ type: 'error', text: t('vendor.booth.processingError') });
    }
  };

  const removeAttendee = (index) => {
    if (formData.attendees.length <= 1) {
      setMessage({ type: 'error', text: t('vendor.booth.minAttendees') });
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

    if (!formData.duration) {
      newErrors.duration = 'Duration is required';
    } else {
      const durationNum = parseInt(formData.duration, 10);
      if (isNaN(durationNum) || durationNum < 1 || durationNum > 4) {
        newErrors.duration = 'Duration must be between 1 and 4 weeks';
      }
    }

    if (!formData.location || !selectedSection) {
      newErrors.location = 'Please select a location section from the map or list';
    }

    if (!formData.startDate) {
      newErrors.startDate = 'Start date is required';
    } else {
      const startDate = new Date(formData.startDate);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      startDate.setHours(0, 0, 0, 0);
      if (startDate < today) {
        newErrors.startDate = 'Start date cannot be in the past';
      }
    }

    // Validate attendees
    formData.attendees.forEach((attendee, index) => {
      if (!attendee.name.trim()) {
        newErrors[`attendee_${index}_name`] = 'Name is required';
      }
      if (!attendee.email.trim()) {
        newErrors[`attendee_${index}_email`] = 'Email is required';
      } else {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(attendee.email)) {
          newErrors[`attendee_${index}_email`] = 'Invalid email format';
        }
      }
      if (!attendee.idDocument) {
        newErrors[`attendee_${index}_idDocument`] = 'ID document is required';
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });

    if (!validateForm()) {
      setMessage({ type: 'error', text: t('common.error') });
      return;
    }

    setSubmitting(true);

    try {
      const response = await boothApplicationAPI.applyForBooth({
        boothSize: formData.boothSize,
        duration: parseInt(formData.duration, 10),
        location: formData.location,
        locationCoordinates: formData.locationCoordinates,
        startDate: formData.startDate,
        attendees: formData.attendees.filter(att => att.name.trim() && att.email.trim() && att.idDocument).map(att => ({
          name: att.name.trim(),
          email: att.email.trim(),
          idDocument: att.idDocument
        }))
      });

      if (response.success) {
        setMessage({
          type: 'success',
          text: response.message || t('common.success')
        });
        
        // Redirect to applications page after 2 seconds
        setTimeout(() => {
          navigate('/vendor/my-applications');
        }, 2000);
      } else {
        setMessage({
          type: 'error',
          text: response.message || t('common.error')
        });
      }
    } catch (error) {
      console.error('Error submitting booth application:', error);
      setMessage({
        type: 'error',
        text: error.message || t('common.error')
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Calculate end date preview
  const getEndDatePreview = () => {
    if (!formData.startDate || !formData.duration) return '';
    const start = new Date(formData.startDate);
    const durationWeeks = parseInt(formData.duration, 10);
    if (isNaN(durationWeeks)) return '';
    const end = new Date(start);
    end.setDate(end.getDate() + (durationWeeks * 7));
    return end.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  return (
    <div className="apply-to-booth-page">
      <div className="page-header">
        <Button
          variant="secondary"
          onClick={() => navigate('/vendor')}
          style={{ marginBottom: '1rem' }}
        >
          <Icons.arrowLeft size={16} style={{ marginRight: '0.5rem' }} />
          {t('vendor.booth.back')}
        </Button>
        <h1>{t('vendor.booth.title')}</h1>
        <p>{t('vendor.booth.subtitle')}</p>
      </div>

      <Card variant="default" padding="lg" className="application-form-card">
        <form onSubmit={handleSubmit} className="booth-application-form">
          {/* Booth Size */}
          <div className="form-group">
            <label htmlFor="boothSize">
              {t('vendor.booth.boothSize')} <span className="required">*</span>
            </label>
            <Select
              id="boothSize"
              value={formData.boothSize}
              onChange={(e) => handleChange('boothSize', e.target.value)}
              options={[
                { value: '', label: t('vendor.booth.selectBoothSize') },
                { value: '2x2', label: t('vendor.booth.boothSize2x2') },
                { value: '4x4', label: t('vendor.booth.boothSize4x4') }
              ]}
            />
            {errors.boothSize && (
              <span className="error-message">{errors.boothSize}</span>
            )}
          </div>

          {/* Duration */}
          <div className="form-group">
            <label htmlFor="duration">
              {t('vendor.booth.duration')} <span className="required">*</span>
            </label>
            <Select
              id="duration"
              value={formData.duration}
              onChange={(e) => handleChange('duration', e.target.value)}
              options={[
                { value: '', label: t('vendor.booth.selectBoothSize') },
                { value: '1', label: `1 ${t('common.weeks')}` },
                { value: '2', label: `2 ${t('common.weeks')}` },
                { value: '3', label: `3 ${t('common.weeks')}` },
                { value: '4', label: `4 ${t('common.weeks')}` }
              ]}
            />
            {errors.duration && (
              <span className="error-message">{errors.duration}</span>
            )}
          </div>

          {/* Location - Clickable Map */}
          <div className="form-group">
            <label>
              {t('common.location')} <span className="required">*</span>
            </label>
            <div className="map-container">
              <div 
                className="map-wrapper"
                onClick={handleMapClick}
                style={{ position: 'relative', cursor: 'crosshair' }}
              >
                <img
                  src="/platform-booth-map.png"
                  alt="Platform Booth Map"
                  className="platform-map"
                  onLoad={() => setMapImageLoaded(true)}
                />
                {/* Selected location marker - only show when a section is selected */}
                {selectedMapPoint && selectedSection && (
                  <div
                    className="map-marker"
                    style={{
                      position: 'absolute',
                      left: `${selectedSection.x}%`,
                      top: `${selectedSection.y}%`,
                      transform: 'translate(-50%, -50%)'
                    }}
                  >
                    <div className="marker-pin"></div>
                    <div className="marker-pulse"></div>
                  </div>
                )}
                {!mapImageLoaded && (
                  <div className="map-loading">{t('vendor.booth.loading')}</div>
                )}
              </div>
              {/* Section selector */}
              <div className="section-selector">
                <p className="form-hint" style={{ marginBottom: '0.5rem' }}>
                  {t('vendor.booth.selectSection')}
                </p>
                <div className="section-grid">
                  {platformSections.map(section => (
                    <button
                      key={section.id}
                      type="button"
                      className={`section-button ${selectedSection?.id === section.id ? 'active' : ''}`}
                      onClick={() => handleSectionSelect(section)}
                    >
                      {section.id}
                    </button>
                  ))}
                </div>
              </div>
              {selectedSection && (
                <div className="selected-location-info">
                  <p>
                    <strong>{t('vendor.booth.selectedSection')}:</strong> {selectedSection.name} ({selectedSection.id})
                  </p>
                </div>
              )}
              {!selectedSection && (
                <p className="form-hint">{t('vendor.booth.selectSection')}</p>
              )}
            </div>
            {errors.location && (
              <span className="error-message">{errors.location}</span>
            )}
          </div>

          {/* Start Date */}
          <div className="form-group">
            <label htmlFor="startDate">
              {t('vendor.booth.startDate')} <span className="required">*</span>
            </label>
            <Input
              type="date"
              id="startDate"
              value={formData.startDate}
              onChange={(e) => handleChange('startDate', e.target.value)}
              min={new Date().toISOString().split('T')[0]}
            />
            {errors.startDate && (
              <span className="error-message">{errors.startDate}</span>
            )}
            {formData.startDate && formData.duration && (
              <p className="form-hint">
                {t('common.endDate')}: {getEndDatePreview()}
              </p>
            )}
          </div>

          {/* Attendees */}
          <div className="form-group">
            <label>
              {t('vendor.booth.attendees')} <span className="required">*</span>
            </label>
            {formData.attendees.map((attendee, index) => (
              <div key={index} className="attendee-row">
                <div className="attendee-number">#{index + 1}</div>
                <div className="attendee-fields">
                  <Input
                    type="text"
                    placeholder={t('vendor.booth.attendeeName')}
                    value={attendee.name}
                    onChange={(e) => handleAttendeeChange(index, 'name', e.target.value)}
                    className={errors[`attendee_${index}_name`] ? 'error' : ''}
                  />
                  {errors[`attendee_${index}_name`] && (
                    <span className="error-message">{errors[`attendee_${index}_name`]}</span>
                  )}
                  <Input
                    type="email"
                    placeholder={t('vendor.booth.attendeeEmail')}
                    value={attendee.email}
                    onChange={(e) => handleAttendeeChange(index, 'email', e.target.value)}
                    className={errors[`attendee_${index}_email`] ? 'error' : ''}
                  />
                  {errors[`attendee_${index}_email`] && (
                    <span className="error-message">{errors[`attendee_${index}_email`]}</span>
                  )}
                  <div className="attendee-id-upload">
                    <label className="attendee-id-label">
                      {t('vendor.booth.idDocument')} <span className="required-asterisk">*</span>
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
                                <span className="attendee-id-preview-text">{t('vendor.booth.fileSelected')}</span>
                              </div>
                            ) : (
                              <div className="attendee-id-placeholder">
                                <Icons.download size={20} />
                                <span>{t('vendor.booth.chooseFile')}</span>
                                <small>{t('vendor.booth.idDocument')}</small>
                              </div>
                            )}
                      </div>
                    </div>
                    {errors[`attendee_${index}_idDocument`] && (
                      <span className="error-message">{errors[`attendee_${index}_idDocument`]}</span>
                    )}
                  </div>
                </div>
                {formData.attendees.length > 1 && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => removeAttendee(index)}
                    className="remove-attendee-btn"
                  >
                    <Icons.close size={16} />
                  </Button>
                )}
              </div>
            ))}
            {formData.attendees.length < 5 && (
              <Button
                type="button"
                variant="secondary"
                onClick={addAttendee}
                className="add-attendee-btn"
              >
                <Icons.plus size={16} style={{ marginRight: '0.5rem' }} />
                {t('vendor.booth.addAttendee')}
              </Button>
            )}
            <p className="form-hint">{t('vendor.booth.maxAttendees')}</p>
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
              onClick={() => navigate('/vendor')}
              disabled={submitting}
            >
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={submitting}
            >
              {submitting ? t('vendor.booth.submitting') : t('vendor.booth.submit')}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};

export default ApplyToBoothPage;

