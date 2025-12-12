import React, { useState, useEffect, useCallback } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, CardElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { Modal, Button } from './ui';
import { paymentAPI, qrCodeAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './PaymentModal.css';

// Initialize Stripe
const STRIPE_PUBLISHABLE_KEY = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;

if (!STRIPE_PUBLISHABLE_KEY) {
  console.warn('⚠️ VITE_STRIPE_PUBLISHABLE_KEY is not set in environment variables');
  console.warn('⚠️ Stripe payments will not work. Please add VITE_STRIPE_PUBLISHABLE_KEY to your .env file');
}

const stripePromise = STRIPE_PUBLISHABLE_KEY ? loadStripe(STRIPE_PUBLISHABLE_KEY) : null;

// Payment form component
const PaymentForm = ({ registrationId, amount, onSuccess, onError, onCancel, walletBalance }) => {
  const stripe = useStripe();
  const elements = useElements();
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('stripe'); // 'stripe' or 'wallet'
  const [paymentId, setPaymentId] = useState(null);
  const [clientSecret, setClientSecret] = useState(null);
  const [loadingIntent, setLoadingIntent] = useState(false);

  const createPaymentIntent = useCallback(async () => {
    let lastErrorMessage = '';
    try {
      setError('');
      setLoadingIntent(true);
      console.log('🔄 Creating payment intent for registration:', registrationId);
      
      if (!stripePromise) {
        setError('Stripe is not configured. Please contact support.');
        setLoadingIntent(false);
        return;
      }
      
      const response = await paymentAPI.createStripePaymentIntent(registrationId);
      console.log('📥 Payment intent response:', response);
      
      if (response && response.success) {
        if (response.clientSecret) {
          setClientSecret(response.clientSecret);
          setPaymentId(response.paymentId);
          console.log('✅ Payment intent created, clientSecret received');
        } else {
          setError('Payment intent created but client secret is missing. Please try again.');
          console.error('❌ clientSecret is missing in response:', response);
          if (onError) {
            onError('Payment intent created but client secret is missing.');
          }
        }
      } else {
        const errorMsg = response?.message || 'Failed to create payment intent';
        setError(errorMsg);
        console.error('❌ Failed to create payment intent:', response);
        if (onError) {
          onError(errorMsg);
        }
      }
    } catch (err) {
      console.error('❌ Error creating payment intent:', err);
      // Extract error message from various error formats
      let errorMessage = 'Failed to initialize payment. Please try again.';
      
      if (err.message) {
        errorMessage = err.message;
      } else if (err.data && err.data.message) {
        errorMessage = err.data.message;
      } else if (typeof err === 'string') {
        errorMessage = err;
      }
      
      setError(errorMessage);
      lastErrorMessage = errorMessage;
    } finally {
      setLoadingIntent(false);
      if (onError && lastErrorMessage) {
        onError(lastErrorMessage);
      }
    }
  }, [onError, registrationId]);

  useEffect(() => {
    // Create payment intent when component mounts and payment method is stripe
    if (paymentMethod === 'stripe' && !clientSecret && !loadingIntent && stripePromise) {
      createPaymentIntent();
    } else if (paymentMethod === 'stripe' && !stripePromise) {
      setError('Stripe is not configured. Please contact support.');
      if (onError) {
        onError('Stripe is not configured.');
      }
    }
  }, [paymentMethod, clientSecret, loadingIntent, createPaymentIntent, onError]);

  const handleStripeSubmit = async (e) => {
    e.preventDefault();

    if (!stripe || !elements) {
      setError('Stripe is not loaded. Please wait and try again.');
      return;
    }

    if (!clientSecret) {
      setError('Payment is not initialized. Please wait or try again.');
      console.error('❌ clientSecret is null when trying to submit');
      // Try to create payment intent again
      await createPaymentIntent();
      return;
    }

    setProcessing(true);
    setError('');

    const cardElement = elements.getElement(CardElement);
    if (!cardElement) {
      setError('Card element not found. Please refresh and try again.');
      setProcessing(false);
      return;
    }

    try {
      console.log('🔐 Confirming payment with clientSecret:', clientSecret.substring(0, 20) + '...');
      // Confirm payment with Stripe
      const { error: stripeError, paymentIntent } = await stripe.confirmCardPayment(clientSecret, {
        payment_method: {
          card: cardElement,
        }
      });

      if (stripeError) {
        setError(stripeError.message || 'Payment failed');
        setProcessing(false);
        return;
      }

      if (paymentIntent.status === 'succeeded') {
        // Confirm payment on backend
        const confirmResponse = await paymentAPI.confirmStripePayment(paymentId, paymentIntent.id);
        if (confirmResponse.success) {
          onSuccess(confirmResponse.payment);
        } else {
          setError(confirmResponse.message || 'Failed to confirm payment');
        }
      }
    } catch (err) {
      console.error('Error processing payment:', err);
      setError(err.message || 'Payment processing failed');
    } finally {
      setProcessing(false);
    }
  };

  const handleWalletSubmit = async (e) => {
    e.preventDefault();

    if (walletBalance < amount) {
      setError(`Insufficient wallet balance. You have $${walletBalance.toFixed(2)}, but need $${amount.toFixed(2)}.`);
      return;
    }

    setProcessing(true);
    setError('');

    try {
      const response = await paymentAPI.payWithWallet(registrationId);
      if (response.success) {
        onSuccess(response.payment, response.walletBalance);
      } else {
        setError(response.message || 'Payment failed');
      }
    } catch (err) {
      console.error('Error processing wallet payment:', err);
      setError(err.message || 'Payment processing failed');
    } finally {
      setProcessing(false);
    }
  };

  const cardElementOptions = {
    style: {
      base: {
        fontSize: '16px',
        color: '#424770',
        '::placeholder': {
          color: '#aab7c4',
        },
      },
      invalid: {
        color: '#9e2146',
      },
    },
  };

  return (
    <form onSubmit={paymentMethod === 'stripe' ? handleStripeSubmit : handleWalletSubmit} className="payment-form">
      <div className="payment-method-selector">
        <label className="payment-method-option">
          <input
            type="radio"
            name="paymentMethod"
            value="stripe"
            checked={paymentMethod === 'stripe'}
            onChange={(e) => {
              setPaymentMethod(e.target.value);
              setError('');
            }}
          />
          <span>Credit/Debit Card (Stripe)</span>
        </label>
        <label className="payment-method-option">
          <input
            type="radio"
            name="paymentMethod"
            value="wallet"
            checked={paymentMethod === 'wallet'}
            onChange={(e) => {
              setPaymentMethod(e.target.value);
              setError('');
            }}
          />
          <span>Wallet (Balance: ${walletBalance.toFixed(2)})</span>
        </label>
      </div>

      {paymentMethod === 'stripe' && (
        <div className="stripe-payment-section">
          {loadingIntent ? (
            <div className="payment-loading">
              <p>Initializing payment...</p>
            </div>
          ) : clientSecret ? (
            <div className="card-element-wrapper">
              <CardElement options={cardElementOptions} />
            </div>
          ) : (
            <div className="payment-error">
              Failed to initialize payment. Please try again.
            </div>
          )}
        </div>
      )}

      {paymentMethod === 'wallet' && (
        <div className="wallet-payment-section">
          <div className="wallet-info">
            <p><strong>Wallet Balance:</strong> ${walletBalance.toFixed(2)}</p>
            <p><strong>Amount to Pay:</strong> ${amount.toFixed(2)}</p>
            {walletBalance >= amount && (
              <p className="wallet-success">✓ Sufficient balance available</p>
            )}
            {walletBalance < amount && (
              <p className="wallet-error">✗ Insufficient balance. Please use card payment.</p>
            )}
          </div>
        </div>
      )}

      {error && (
        <div className="payment-error">
          {error}
        </div>
      )}

      <Modal.Footer>
        <Button
          type="button"
          variant="secondary"
          onClick={onCancel}
          disabled={processing}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          loading={processing || loadingIntent}
          disabled={processing || loadingIntent || (paymentMethod === 'wallet' && walletBalance < amount) || (paymentMethod === 'stripe' && !clientSecret)}
        >
          {loadingIntent ? 'Initializing...' : `Pay $${amount.toFixed(2)}`}
        </Button>
      </Modal.Footer>
    </form>
  );
};

// Main Payment Modal Component
const PaymentModal = ({ isOpen, onClose, registrationId, eventName, eventType, eventId, amount, onPaymentSuccess }) => {
  const [walletBalance, setWalletBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [pricing, setPricing] = useState({
    basePrice: amount,
    discountAmount: 0,
    discountPercentage: 0,
    finalAmount: amount
  });
  const [discountQR, setDiscountQR] = useState(null);
  const [discountLoading, setDiscountLoading] = useState(false);
  const [discountError, setDiscountError] = useState('');
  const [discountMessage, setDiscountMessage] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [discountCode, setDiscountCode] = useState('');
  const [paymentFormKey, setPaymentFormKey] = useState(0);
  const [referralCode, setReferralCode] = useState('');
  const [referralLoading, setReferralLoading] = useState(false);

  useEffect(() => {
    setPricing(prev => ({
      ...prev,
      basePrice: amount,
      finalAmount: amount,
      discountAmount: 0,
      discountPercentage: 0
    }));
  }, [amount]);

  const payableAmount = pricing?.finalAmount ?? amount;
  const discountApplied = (pricing?.discountAmount || 0) > 0;

  const handleGenerateDiscountQR = async () => {
    if (eventType !== 'trip' || !eventId) {
      return;
    }

    try {
      setDiscountError('');
      setDiscountMessage('');
      setDiscountLoading(true);
      const response = await qrCodeAPI.generateTripDiscountQRCode(eventId, registrationId);
      if (response.success) {
        setDiscountQR({
          image: response.qrCode,
          payload: response.qrPayload,
          verificationCode: response.verificationCode,
          referralCode: response.referralCode, // Store for later display
          meta: response.discount
        });
        setDiscountMessage(response.message || 'QR code ready. Scan to apply discount.');
        setDiscountCode('');
      } else {
        setDiscountError(response.message || 'Failed to generate discount QR.');
      }
    } catch (err) {
      console.error('Error generating trip discount QR:', err);
      setDiscountError(err.message || 'Server error generating discount QR');
    } finally {
      setDiscountLoading(false);
    }
  };

  const handleRedeemDiscount = async () => {
    if (!discountQR || !discountQR.payload) {
      setDiscountError('Generate the discount QR first.');
      return;
    }

    if (!discountCode.trim()) {
      setDiscountError('Enter the verification code shown after scanning.');
      return;
    }

    try {
      setDiscountError('');
      setRedeeming(true);
      const response = await qrCodeAPI.redeemTripDiscountQRCode(discountQR.payload, discountCode.trim());
      if (response.success && response.pricing) {
        setPricing(response.pricing);
        setDiscountMessage(response.message || 'Discount applied successfully');
        setPaymentFormKey((prev) => prev + 1);
        
        // Update discountQR with referral code from generate response if available
        if (discountQR && !discountQR.referralCode) {
          // Regenerate to get referral code (or we should have saved it from generate)
          try {
            const qrResponse = await qrCodeAPI.generateTripDiscountQRCode(eventId, registrationId);
            if (qrResponse.success && qrResponse.referralCode) {
              setDiscountQR(prev => ({
                ...prev,
                referralCode: qrResponse.referralCode
              }));
            }
          } catch (refetchErr) {
            console.error('Error refetching referral code:', refetchErr);
          }
        }
      } else {
        setDiscountError(response.message || 'Failed to apply discount');
      }
    } catch (err) {
      console.error('Error redeeming discount QR:', err);
      setDiscountError(err.message || 'Server error applying discount');
    } finally {
      setRedeeming(false);
    }
  };

  const handleReferralRedeem = async () => {
    if (!referralCode.trim()) {
      setDiscountError('Enter the referral code');
      return;
    }

    try {
      setDiscountError('');
      setDiscountMessage('');
      setReferralLoading(true);
      const response = await qrCodeAPI.redeemReferralCode(eventId, referralCode.trim());
      if (response.success && response.pricing) {
        setPricing(response.pricing);
        setDiscountMessage('Referral applied! You received 20% off.');
        setPaymentFormKey((prev) => prev + 1);
        setReferralCode('');
      } else {
        setDiscountError(response.message || 'Failed to apply referral');
      }
    } catch (err) {
      console.error('Error applying referral:', err);
      setDiscountError(err.message || 'Server error applying referral');
    } finally {
      setReferralLoading(false);
    }
  };

  const fetchPaymentStatus = useCallback(async () => {
    try {
      setLoading(true);
      const response = await paymentAPI.getPaymentStatus(registrationId);
      if (response.success) {
        if (response.pricing) {
          setPricing(response.pricing);
        } else {
          setPricing(prev => ({
            ...prev,
            basePrice: response.amount ?? amount,
            finalAmount: response.amount ?? amount
          }));
        }
        setWalletBalance(response.walletBalance || 0);
      }
    } catch (err) {
      console.error('Error fetching payment status:', err);
    } finally {
      setLoading(false);
    }
  }, [amount, registrationId]);

  useEffect(() => {
    if (isOpen && registrationId) {
      fetchPaymentStatus();
    }
  }, [isOpen, registrationId, fetchPaymentStatus]);

  const handlePaymentSuccess = (payment, newWalletBalance) => {
    if (newWalletBalance !== undefined) {
      setWalletBalance(newWalletBalance);
    }
    if (onPaymentSuccess) {
      onPaymentSuccess(payment);
    }
    // Close modal after 2 seconds
    setTimeout(() => {
      onClose();
    }, 2000);
  };

  if (payableAmount <= 0) {
    return (
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Payment"
        description={eventName}
        size="md"
      >
        <div className="free-event-message">
          <Icons.success size={48} />
          <p>This event is free. No payment required.</p>
        </div>
        <Modal.Footer>
          <Button variant="primary" onClick={onClose}>Close</Button>
        </Modal.Footer>
      </Modal>
    );
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Pay for Event Registration"
      description={eventName}
      size="md"
    >
      {loading ? (
        <div className="payment-loading">
          <p>Loading payment options...</p>
        </div>
      ) : !stripePromise ? (
        <div className="payment-error">
          <p>Stripe is not configured. Please contact support.</p>
          <p style={{ fontSize: '0.9em', color: '#666', marginTop: '0.5rem' }}>
            Make sure VITE_STRIPE_PUBLISHABLE_KEY is set in your environment variables.
          </p>
        </div>
      ) : (
        <Elements stripe={stripePromise}>
          {eventType === 'trip' && (
            <div className="discount-panel" style={{ marginBottom: '1rem', padding: '1rem', border: '1px solid #e5e7eb', borderRadius: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <div>
                  <strong>Trip price:</strong> ${pricing.basePrice?.toFixed(2) || payableAmount.toFixed(2)}
                </div>
                <div>
                  <strong>Payable now:</strong> ${payableAmount.toFixed(2)}
                </div>
              </div>
              {discountApplied ? (
                <div style={{ color: '#059669', marginBottom: '0.5rem' }}>
                  Discount applied: -${(pricing.discountAmount || 0).toFixed(2)} ({pricing.discountPercentage || 0}%)
                </div>
              ) : (
                <div style={{ color: '#6b7280', marginBottom: '0.5rem' }}>
                  No discount applied yet. Discounts: First 4 get 50% via QR, or use a referral code for 20% off.
                </div>
              )}

              {/* Referral Code Input Section */}
              {!discountApplied && (
                <div style={{ marginTop: '0.75rem', padding: '0.75rem', backgroundColor: '#fef3c7', borderRadius: '6px', border: '1px solid #fcd34d' }}>
                  <p style={{ fontWeight: 600, marginBottom: '0.5rem', color: '#92400e' }}>Have a referral code?</p>
                  <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
                    <input
                      type="text"
                      value={referralCode}
                      onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                      placeholder="REF-XXXXXX"
                      style={{
                        width: '100%',
                        padding: '0.5rem',
                        border: '1px solid #e5e7eb',
                        borderRadius: '6px',
                        fontSize: '0.875rem',
                        fontFamily: 'monospace'
                      }}
                    />
                  </div>
                  <Button
                    onClick={handleReferralRedeem}
                    disabled={referralLoading || !referralCode.trim()}
                    style={{ fontSize: '0.875rem', padding: '0.5rem 0.75rem' }}
                  >
                    {referralLoading ? 'Applying...' : 'Apply Referral (20% off)'}
                  </Button>
                  <p style={{ fontSize: '0.75rem', color: '#92400e', marginTop: '0.5rem' }}>
                    Got a code from a friend who registered early? Use it here!
                  </p>
                </div>
              )}

                <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                <Button
                  variant="secondary"
                  onClick={handleGenerateDiscountQR}
                  loading={discountLoading}
                  disabled={discountLoading || discountApplied}
                >
                  Get Discount QR
                </Button>
                {discountQR && (
                  <Button
                    variant="primary"
                    onClick={handleRedeemDiscount}
                    loading={redeeming}
                      disabled={redeeming || discountApplied}
                  >
                    I scanned the QR
                  </Button>
                )}
              </div>

              {discountQR && !discountApplied && (
                <div style={{ marginTop: '0.75rem' }}>
                  <label style={{ display: 'block', marginBottom: '0.25rem', fontWeight: 600 }}>Enter verification code from scanner</label>
                  <input
                    type="text"
                    value={discountCode}
                    onChange={(e) => setDiscountCode(e.target.value)}
                    placeholder="6-digit code"
                    maxLength={6}
                    style={{
                      width: '200px',
                      padding: '0.5rem 0.75rem',
                      border: '1px solid #e5e7eb',
                      borderRadius: '6px'
                    }}
                  />
                  {discountQR.verificationCode && (
                    <p style={{ fontSize: '0.8rem', color: '#6b7280', marginTop: '0.25rem' }}>
                      (For testing, code: {discountQR.verificationCode})
                    </p>
                  )}
                </div>
              )}

              {discountMessage && (
                <div style={{ color: '#059669', marginTop: '0.5rem' }}>{discountMessage}</div>
              )}
              {discountError && (
                <div style={{ color: '#dc2626', marginTop: '0.5rem' }}>{discountError}</div>
              )}

              {discountQR && (
                <div style={{ marginTop: '0.75rem', textAlign: 'center' }}>
                  <img src={discountQR.image} alt="Trip discount QR" style={{ maxWidth: '200px', width: '100%', border: '1px solid #e5e7eb', borderRadius: '6px' }} />
                  <div style={{ fontSize: '0.85rem', color: '#6b7280', marginTop: '0.25rem' }}>
                    Scan to claim {pricing.discountPercentage || 50}% off as one of the first 4 registrants.
                  </div>
                  
                  {discountApplied && discountQR.referralCode && (
                    <div style={{ marginTop: '1rem', padding: '0.75rem', backgroundColor: '#f0fdf4', borderRadius: '6px', border: '1px solid #86efac' }}>
                      <p style={{ fontWeight: 600, marginBottom: '0.5rem', color: '#059669' }}>🎉 Refer a friend for 20% off!</p>
                      <p style={{ fontSize: '0.85rem', color: '#047857', marginBottom: '0.5rem' }}>
                        Share this code with one friend:
                      </p>
                      <div style={{ fontSize: '1.1rem', fontWeight: 'bold', fontFamily: 'monospace', color: '#065f46', backgroundColor: 'white', padding: '0.5rem', borderRadius: '4px', marginBottom: '0.5rem' }}>
                        {discountQR.referralCode}
                      </div>
                      <p style={{ fontSize: '0.75rem', color: '#6b7280' }}>
                        Your friend registers, enters your referral code with their email, and gets 20% off!
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
          <PaymentForm
            key={`${registrationId}-${paymentFormKey}-${payableAmount}`}
            registrationId={registrationId}
            amount={payableAmount}
            walletBalance={walletBalance}
            onSuccess={handlePaymentSuccess}
            onError={(error) => console.error('Payment error:', error)}
            onCancel={onClose}
          />
        </Elements>
      )}
    </Modal>
  );
};

export default PaymentModal;

