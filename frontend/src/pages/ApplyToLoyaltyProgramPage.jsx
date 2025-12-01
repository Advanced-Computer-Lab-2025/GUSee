import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Input, Button } from '../components/ui';
import { loyaltyProgramAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './ApplyToLoyaltyProgramPage.css';

const ApplyToLoyaltyProgramPage = () => {
  const navigate = useNavigate();
  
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
      newErrors.discountRate = 'Discount rate is required';
    } else {
      const discountRateNum = parseFloat(formData.discountRate);
      if (isNaN(discountRateNum) || discountRateNum < 0 || discountRateNum > 100) {
        newErrors.discountRate = 'Discount rate must be a number between 0 and 100';
      }
    }

    if (!formData.promoCode || formData.promoCode.trim() === '') {
      newErrors.promoCode = 'Promo code is required';
    } else if (formData.promoCode.trim().length < 3 || formData.promoCode.trim().length > 20) {
      newErrors.promoCode = 'Promo code must be between 3 and 20 characters';
    }

    if (!formData.termsAndConditions || formData.termsAndConditions.trim() === '') {
      newErrors.termsAndConditions = 'Terms and conditions are required';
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
          text: response.message || 'Application submitted successfully!'
        });

        // Redirect after 2 seconds
        setTimeout(() => {
          navigate('/vendor/loyalty-program');
        }, 2000);
      } else {
        setMessage({
          type: 'error',
          text: response.message || 'Failed to submit application'
        });
      }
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

  return (
    <div className="apply-loyalty-program-page">
      <Card variant="default" padding="lg">
        <Card.Header>
          <div className="loyalty-header-info">
            <div className="loyalty-icon-wrapper">
              <Icons.star size={32} />
            </div>
            <div>
              <Card.Title>Apply to GUC Loyalty Program</Card.Title>
              <Card.Description>Join our loyalty program and offer discounts to GUC community members</Card.Description>
            </div>
          </div>
        </Card.Header>

        <Card.Content>
          <form onSubmit={handleSubmit} className="loyalty-application-form">
            <div className="form-section">
              <h3 className="form-section-title">Program Details</h3>
              
              <div className="form-field">
                <Input
                  label="Discount Rate (%)"
                  name="discountRate"
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={formData.discountRate}
                  onChange={(e) => handleChange('discountRate', e.target.value)}
                  placeholder="Enter discount percentage (0-100)"
                  error={errors.discountRate}
                  required
                />
                <small className="form-hint">Enter the discount percentage you want to offer (e.g., 10 for 10% off)</small>
              </div>

              <div className="form-field">
                <Input
                  label="Promo Code"
                  name="promoCode"
                  type="text"
                  value={formData.promoCode}
                  onChange={(e) => handleChange('promoCode', e.target.value.toUpperCase())}
                  placeholder="Enter promo code (3-20 characters)"
                  error={errors.promoCode}
                  required
                  maxLength={20}
                />
                <small className="form-hint">This code will be used by customers to redeem your discount</small>
              </div>

              <div className="form-field">
                <label className="form-label">
                  Terms and Conditions <span className="required-asterisk">*</span>
                </label>
                <textarea
                  name="termsAndConditions"
                  value={formData.termsAndConditions}
                  onChange={(e) => handleChange('termsAndConditions', e.target.value)}
                  placeholder="Enter the terms and conditions for your discount offer..."
                  className={`form-textarea ${errors.termsAndConditions ? 'error' : ''}`}
                  rows={8}
                  required
                />
                {errors.termsAndConditions && (
                  <span className="form-error">{errors.termsAndConditions}</span>
                )}
                <small className="form-hint">Describe the terms and conditions for using your promo code</small>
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

export default ApplyToLoyaltyProgramPage;

