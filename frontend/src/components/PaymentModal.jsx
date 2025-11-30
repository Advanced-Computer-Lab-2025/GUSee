import React, { useState, useEffect } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, CardElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { Modal, Button } from './ui';
import { paymentAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './PaymentModal.css';

// Initialize Stripe
const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || 'pk_test_51QJ...'); // Replace with your Stripe publishable key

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

  useEffect(() => {
    // Create payment intent when component mounts and payment method is stripe
    if (paymentMethod === 'stripe' && !clientSecret && !loadingIntent) {
      createPaymentIntent();
    }
  }, [paymentMethod, clientSecret, loadingIntent]);

  const createPaymentIntent = async () => {
    try {
      setError('');
      setLoadingIntent(true);
      console.log('🔄 Creating payment intent for registration:', registrationId);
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
const PaymentModal = ({ isOpen, onClose, registrationId, eventName, amount, onPaymentSuccess }) => {
  const [walletBalance, setWalletBalance] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isOpen && registrationId) {
      fetchPaymentStatus();
    }
  }, [isOpen, registrationId]);

  const fetchPaymentStatus = async () => {
    try {
      setLoading(true);
      const response = await paymentAPI.getPaymentStatus(registrationId);
      if (response.success) {
        setWalletBalance(response.walletBalance || 0);
      }
    } catch (err) {
      console.error('Error fetching payment status:', err);
    } finally {
      setLoading(false);
    }
  };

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

  if (amount <= 0) {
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
      ) : (
        <Elements stripe={stripePromise}>
          <PaymentForm
            registrationId={registrationId}
            amount={amount}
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

