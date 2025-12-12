import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Card, Input, Button } from '../components/ui';
import { loyaltyProgramAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './ApplyToLoyaltyProgramPage.css';

const ApplyToLoyaltyProgramPage = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const [formData, setFormData] = useState({
    discountRate: '',
    promoCode: '',
    termsAndConditions: ''
  });

  const [errors, setErrors] = useState({});

  const handleChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
    
    // Clear error for this field
    if (errors[field]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.discountRate || formData.discountRate.trim() === '') {
      newErrors.discountRate = t('vendor.loyalty.discountRateRequired');
    } else {
      const discountRateNum = parseFloat(formData.discountRate);
      if (isNaN(discountRateNum) || discountRateNum < 0 || discountRateNum > 100) {
        newErrors.discountRate = t('vendor.loyalty.discountRateInvalid');
      }
    }

    if (!formData.promoCode || formData.promoCode.trim() === '') {
      newErrors.promoCode = t('vendor.loyalty.promoCodeRequired');
    } else if (formData.promoCode.trim().length < 3 || formData.promoCode.trim().length > 20) {
      newErrors.promoCode = t('vendor.loyalty.promoCodeLength');
    }

    if (!formData.termsAndConditions || formData.termsAndConditions.trim() === '') {
      newErrors.termsAndConditions = t('vendor.loyalty.termsRequired');
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      setMessage({ type: 'error', text: t('common.error') });
      return;
    }

    setSubmitting(true);
    setMessage({ type: '', text: '' });

    try {
      const response = await loyaltyProgramAPI.applyToLoyaltyProgram({
        discountRate: parseFloat(formData.discountRate),
        promoCode: formData.promoCode.trim(),
        termsAndConditions: formData.termsAndConditions.trim()
      });

      if (response.success) {
        setMessage({
          type: 'success',
          text: response.message || t('common.success')
        });

        // Redirect after 2 seconds
        setTimeout(() => {
          navigate('/vendor/loyalty-program');
        }, 2000);
      } else {
        setMessage({
          type: 'error',
          text: response.message || t('common.error')
        });
      }
    } catch (error) {
      console.error('Error submitting application:', error);
      setMessage({
        type: 'error',
        text: error.message || t('common.error')
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="apply-loyalty-program-page">
      <Card variant="default" padding="lg">
        <Card.Header>
          <div className="loyalty-header-info">
            <div className="loyalty-icon-wrapper">
              <Icons.star size={32} />
            </div>
            <div>
              <Card.Title>{t('vendor.loyalty.applyTitle')}</Card.Title>
              <Card.Description>{t('vendor.loyalty.applySubtitle')}</Card.Description>
            </div>
          </div>
        </Card.Header>

        <Card.Content>
          <form onSubmit={handleSubmit} className="loyalty-application-form">
            <div className="form-section">
              <h3 className="form-section-title">{t('vendor.loyalty.programDetails')}</h3>
              
              <div className="form-field">
                <Input
                  label={t('vendor.loyalty.discountRateLabel')}
                  name="discountRate"
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={formData.discountRate}
                  onChange={(e) => handleChange('discountRate', e.target.value)}
                  placeholder={t('vendor.loyalty.discountRatePlaceholder')}
                  error={errors.discountRate}
                  required
                />
                <small className="form-hint">{t('vendor.loyalty.discountRateHint')}</small>
              </div>

              <div className="form-field">
                <Input
                  label={t('vendor.loyalty.promoCodeLabel')}
                  name="promoCode"
                  type="text"
                  value={formData.promoCode}
                  onChange={(e) => handleChange('promoCode', e.target.value.toUpperCase())}
                  placeholder={t('vendor.loyalty.promoCodePlaceholder')}
                  error={errors.promoCode}
                  required
                  maxLength={20}
                />
                <small className="form-hint">{t('vendor.loyalty.promoCodeHint')}</small>
              </div>

              <div className="form-field">
                <label className="form-label">
                  {t('vendor.loyalty.termsLabel')} <span className="required-asterisk">*</span>
                </label>
                <textarea
                  name="termsAndConditions"
                  value={formData.termsAndConditions}
                  onChange={(e) => handleChange('termsAndConditions', e.target.value)}
                  placeholder={t('vendor.loyalty.termsPlaceholder')}
                  className={`form-textarea ${errors.termsAndConditions ? 'error' : ''}`}
                  rows={8}
                  required
                />
                {errors.termsAndConditions && (
                  <span className="form-error">{errors.termsAndConditions}</span>
                )}
                <small className="form-hint">{t('vendor.loyalty.termsHint')}</small>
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
                onClick={() => navigate('/vendor/loyalty-program')}
                disabled={submitting}
              >
                {t('common.cancel')}
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={submitting}
                disabled={submitting}
              >
                {submitting ? t('vendor.loyalty.submitting') : t('vendor.loyalty.submitApplication')}
              </Button>
            </div>
          </form>
        </Card.Content>
      </Card>
    </div>
  );
};

export default ApplyToLoyaltyProgramPage;

