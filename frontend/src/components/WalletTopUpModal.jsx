import React, { useState, useEffect } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, CardElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { Modal, Button, Input } from './ui';
import { paymentAPI, vendorPaymentAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './PaymentModal.css';

// Initialize Stripe
const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || 'pk_test_51QJ...');

// Top-up form component
const TopUpForm = ({ onSuccess, onError, onCancel }) => {
  const stripe = useStripe();
  const elements = useElements();
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentId, setPaymentId] = useState(null);
  const [clientSecret, setClientSecret] = useState(null);
  const [loadingIntent, setLoadingIntent] = useState(false);

  const handleAmountChange = (e) => {
    const value = e.target.value;
    // Allow only numbers and one decimal point
    if (value === '' || /^\d*\.?\d*$/.test(value)) {
      setAmount(value);
      setError('');
      // Clear client secret when amount changes
      setClientSecret(null);
      setPaymentId(null);
    }
  };

  const createPaymentIntent = async (topUpAmount) => {
    try {
      setError('');
      setLoadingIntent(true);
      console.log('🔄 Creating payment intent for wallet top-up:', topUpAmount);
      
      // Try vendor API first, then fall back to user API
      let response;
      try {
        response = await vendorPaymentAPI.createWalletTopUpIntent(topUpAmount);
        console.log('✅ Using vendor API for wallet top-up');
      } catch (vendorErr) {
        console.log('⚠️ Vendor API failed, trying user API:', vendorErr.message);
        response = await paymentAPI.createWalletTopUpIntent(topUpAmount);
        console.log('✅ Using user API for wallet top-up');
      }
      
      console.log('📥 Payment intent response:', response);
      
      if (response && response.success) {
        if (response.clientSecret) {
          setClientSecret(response.clientSecret);
          setPaymentId(response.paymentId);
          console.log('✅ Payment intent created, clientSecret received');
          return true;
        } else {
          setError('Payment intent created but client secret is missing. Please try again.');
          console.error('❌ clientSecret is missing in response:', response);
          return false;
        }
      } else {
        const errorMsg = response?.message || 'Failed to create payment intent';
        setError(errorMsg);
        console.error('❌ Failed to create payment intent:', response);
        return false;
      }
    } catch (err) {
      console.error('❌ Error creating payment intent:', err);
      setError(err.message || 'Failed to initialize payment. Please check your connection and try again.');
      return false;
    } finally {
      setLoadingIntent(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validate amount
    const topUpAmount = parseFloat(amount);
    if (!amount || isNaN(topUpAmount) || topUpAmount <= 0) {
      setError('Please enter a valid amount greater than 0');
      return;
    }

    if (topUpAmount > 10000) {
      setError('Maximum top-up amount is $10,000');
      return;
    }

    if (!stripe || !elements) {
      setError('Stripe is not loaded. Please wait and try again.');
      return;
    }

    // Create payment intent if not already created
    if (!clientSecret) {
      const success = await createPaymentIntent(topUpAmount);
      if (!success) {
        return;
      }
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
        if (!paymentId) {
          setError('Payment ID is missing. Please try again.');
          setProcessing(false);
          return;
        }

        try {
          console.log('🔄 Confirming wallet top-up with backend:', { paymentId, paymentIntentId: paymentIntent.id });
          
          // Try vendor API first, then fall back to user API
          let confirmResponse;
          try {
            confirmResponse = await vendorPaymentAPI.confirmWalletTopUp(paymentId, paymentIntent.id);
            console.log('✅ Using vendor API for confirmation');
          } catch (vendorErr) {
            console.log('⚠️ Vendor API failed, trying user API:', vendorErr.message);
            confirmResponse = await paymentAPI.confirmWalletTopUp(paymentId, paymentIntent.id);
            console.log('✅ Using user API for confirmation');
          }
          
          console.log('📥 Confirm response:', confirmResponse);
          
          if (confirmResponse.success) {
            onSuccess(confirmResponse.payment, confirmResponse.walletBalance);
          } else {
            setError(confirmResponse.message || 'Failed to confirm payment');
          }
        } catch (confirmErr) {
          console.error('❌ Error confirming payment with backend:', confirmErr);
          setError(confirmErr.message || 'A processing error occurred. Please contact support.');
        }
      } else {
        setError(`Payment status: ${paymentIntent.status}. Please try again.`);
      }
    } catch (err) {
      console.error('❌ Error processing payment:', err);
      setError(err.message || 'A processing error occurred. Please try again.');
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

  const quickAmounts = [10, 25, 50, 100, 250, 500];

  return (
    <form onSubmit={handleSubmit} className="payment-form">
      <div className="topup-amount-section">
        <label htmlFor="amount">Amount to Add</label>
        <div className="amount-input-wrapper">
          <span className="currency-symbol">$</span>
          <Input
            id="amount"
            type="text"
            value={amount}
            onChange={handleAmountChange}
            placeholder="0.00"
            className="amount-input"
            required
          />
        </div>
        <div className="quick-amounts">
          <p>Quick amounts:</p>
          <div className="quick-amount-buttons">
            {quickAmounts.map((quickAmount) => (
              <button
                key={quickAmount}
                type="button"
                className="quick-amount-btn"
                onClick={() => {
                  setAmount(quickAmount.toString());
                  setError('');
                  setClientSecret(null);
                  setPaymentId(null);
                }}
              >
                ${quickAmount}
              </button>
            ))}
          </div>
        </div>
      </div>

      {clientSecret && (
        <div className="stripe-payment-section">
          <div className="card-element-wrapper">
            <label>Card Details</label>
            <CardElement options={cardElementOptions} />
          </div>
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
          disabled={processing || loadingIntent}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          loading={processing || loadingIntent}
          disabled={processing || loadingIntent || !amount || parseFloat(amount) <= 0}
        >
          {loadingIntent ? 'Initializing...' : clientSecret ? `Add $${parseFloat(amount || 0).toFixed(2)}` : 'Continue to Payment'}
        </Button>
      </Modal.Footer>
    </form>
  );
};

// Main Top-Up Modal Component
const WalletTopUpModal = ({ isOpen, onClose, onTopUpSuccess }) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add Funds to Wallet"
      description="Add money to your wallet using your credit or debit card"
      size="md"
    >
      <Elements stripe={stripePromise}>
        <TopUpForm
          onSuccess={(payment, walletBalance) => {
            onTopUpSuccess(payment, walletBalance);
            onClose();
          }}
          onError={(error) => console.error('Top-up error:', error)}
          onCancel={onClose}
        />
      </Elements>
    </Modal>
  );
};

export default WalletTopUpModal;

