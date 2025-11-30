import React, { useState, useEffect } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, CardElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { Modal, Button } from './ui';
import { vendorPaymentAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './PaymentModal.css';

// Initialize Stripe
const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || 'pk_test_51QJ...');

// Payment form component
const PaymentForm = ({ applicationId, amount, onSuccess, onError, onCancel }) => {
  const stripe = useStripe();
  const elements = useElements();
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [paymentId, setPaymentId] = useState(null);
  const [clientSecret, setClientSecret] = useState(null);
  const [loadingIntent, setLoadingIntent] = useState(false);

  useEffect(() => {
    // Create payment intent when component mounts
    if (!clientSecret && !loadingIntent) {
      createPaymentIntent();
    }
  }, [clientSecret, loadingIntent]);

  const createPaymentIntent = async () => {
    try {
      setError('');
      setLoadingIntent(true);
      console.log('🔄 Creating payment intent for application:', applicationId);
      const response = await vendorPaymentAPI.createStripePaymentIntent(applicationId);
      console.log('📥 Payment intent response:', response);
      
      if (response && response.success) {
        if (response.clientSecret) {
          setClientSecret(response.clientSecret);
          setPaymentId(response.paymentId);
          console.log('✅ Payment intent created, clientSecret received');
        } else {
          setError('Payment intent created but client secret is missing. Please try again.');
          console.error('❌ clientSecret is missing in response:', response);
        }
      } else {
        const errorMsg = response?.message || 'Failed to create payment intent';
        setError(errorMsg);
        console.error('❌ Failed to create payment intent:', response);
      }
    } catch (err) {
      console.error('❌ Error creating payment intent:', err);
      setError(err.message || 'Failed to initialize payment. Please check your connection and try again.');
    } finally {
      setLoadingIntent(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!stripe || !elements) {
      setError('Stripe is not loaded. Please wait and try again.');
      return;
    }

    if (!clientSecret) {
      setError('Payment is not initialized. Please wait or try again.');
      console.error('❌ clientSecret is null when trying to submit');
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
        const confirmResponse = await vendorPaymentAPI.confirmStripePayment(paymentId, paymentIntent.id);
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
    <form onSubmit={handleSubmit} className="payment-form">
      <div className="payment-details-summary">
        <p><strong>Participation Fee:</strong> ${amount.toFixed(2)}</p>
      </div>

      {loadingIntent ? (
        <div className="payment-loading">
          <p>Initializing payment...</p>
        </div>
      ) : clientSecret ? (
        <div className="stripe-card-element-container">
          <CardElement options={cardElementOptions} />
        </div>
      ) : (
        <div className="payment-error">
          Failed to initialize payment. Please try again.
        </div>
      )}

      {error && (
        <div className={`payment-message payment-message-error`}>
          <Icons.error size={20} />
          <span>{error}</span>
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
          disabled={processing || loadingIntent || !clientSecret}
        >
          {loadingIntent ? 'Initializing...' : `Pay $${amount.toFixed(2)}`}
        </Button>
      </Modal.Footer>
    </form>
  );
};

// Main Payment Modal Component
const VendorPaymentModal = ({ isOpen, onClose, applicationId, bazaarName, amount, onPaymentSuccess }) => {
  if (amount <= 0) {
    return (
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Payment"
        description={bazaarName}
        size="md"
      >
        <div className="free-event-message">
          <Icons.success size={48} />
          <p>No payment required for this application.</p>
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
      title="Pay Participation Fee"
      description={bazaarName}
      size="md"
    >
      <Elements stripe={stripePromise}>
        <PaymentForm
          applicationId={applicationId}
          amount={amount}
          onSuccess={onPaymentSuccess}
          onError={(error) => console.error('Payment error:', error)}
          onCancel={onClose}
        />
      </Elements>
    </Modal>
  );
};

export default VendorPaymentModal;

