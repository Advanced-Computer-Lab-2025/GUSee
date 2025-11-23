import React, { useState, useEffect } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import {
  Elements,
  CardElement,
  useStripe,
  useElements
} from '@stripe/react-stripe-js';

// Initialize Stripe with proper error handling
const stripePromise = (() => {
  // Debug: Check what environment variables are available
  console.log('🔧 All Vite env variables:', import.meta.env);
  console.log('🔧 VITE_STRIPE_PUBLISHABLE_KEY:', import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY);
  
  const publishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
  
  if (!publishableKey) {
    console.error('❌ Stripe publishable key is EMPTY or UNDEFINED');
    console.error('🔧 Check if .env file is in frontend root and has VITE_ prefix');
    return null;
  }
  
  if (publishableKey === 'pk_test_your_publishable_key') {
    console.error('❌ Please replace pk_test_your_publishable_key with your actual Stripe key');
    return null;
  }
  
  console.log('✅ Stripe initialized with key:', publishableKey.substring(0, 12) + '...');
  return loadStripe(publishableKey);
})();

const API_ROOT = (import.meta?.env?.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");
const sessionId = localStorage.getItem("sessionId") || "";

const authHeaders = {
  "Content-Type": "application/json",
  Authorization: `Session ${sessionId}`,
  "x-session-id": sessionId,
  "session-id": sessionId,
};

// Stripe Payment Form Component
const StripePaymentForm = ({ 
  cardAmount, 
  onPaymentSuccess, 
  onError,
  loading,
  setLoading,
  registration,
  isVendorPayment = false,
  applicationId = null,
  applicationType = null
}) => {
  const stripe = useStripe();
  const elements = useElements();
  const [clientSecret, setClientSecret] = useState('');

  useEffect(() => {
    // Only create payment intent if we have all required data
    if (cardAmount > 0 && registration?._id) {
      createPaymentIntent();
    }
  }, [cardAmount, registration?._id]);

  const createPaymentIntent = async () => {
    try {
      setLoading(true);
      
      const intentEndpoint = isVendorPayment 
        ? `${API_ROOT}/api/payments/vendor/create-intent`
        : `${API_ROOT}/api/payments/create-intent`;
      
      const intentBody = isVendorPayment
        ? {
            applicationId: applicationId,
            applicationType: applicationType,
            amount: cardAmount
          }
        : {
            registrationId: registration?._id,
            amount: cardAmount
          };
      
      console.log('Creating payment intent with:', intentBody);
      
      const intentRes = await fetch(intentEndpoint, {
        method: 'POST',
        headers: authHeaders,
        credentials: 'include',
        body: JSON.stringify(intentBody)
      });

      if (!intentRes.ok) {
        const errorData = await intentRes.json();
        throw new Error(errorData.message || 'Failed to create payment intent');
      }

      const intentData = await intentRes.json();
      setClientSecret(intentData.clientSecret);
      
    } catch (err) {
      onError(err.message);
      console.error('Payment intent creation error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    
    if (!stripe || !elements || !clientSecret) {
      onError('Payment system not ready. Please try again.');
      return;
    }

    setLoading(true);
    onError('');

    try {
      const cardElement = elements.getElement(CardElement);
      
      const { error, paymentIntent } = await stripe.confirmCardPayment(clientSecret, {
        payment_method: {
          card: cardElement,
        }
      });

      if (error) {
        onError(error.message);
        setLoading(false);
      } else if (paymentIntent.status === 'succeeded') {
        onPaymentSuccess(paymentIntent.id);
      }
    } catch (err) {
      onError(err.message);
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div style={{ marginBottom: 20 }}>
        <h4 style={{ margin: "0 0 16px 0", fontSize: 16, fontWeight: "600", color: "#111827" }}>
          💳 Secure Card Payment (Recommended)
        </h4>
        
        <div style={{
          padding: "12px 16px",
          border: "1px solid #D1D5DB",
          borderRadius: 10,
          background: "#fff",
          marginBottom: 12
        }}>
          <CardElement
            options={{
              style: {
                base: {
                  fontSize: '16px',
                  color: '#424770',
                  '::placeholder': {
                    color: '#aab7c4',
                  },
                },
              },
            }}
          />
        </div>

        <div style={{
          background: "#FFFBEB",
          border: "1px solid #FCD34D",
          borderRadius: 8,
          padding: 12,
          fontSize: 12,
          color: "#92400E"
        }}>
          🔒 Your card details are secure and encrypted by Stripe. We never store your card information.
        </div>
      </div>

      <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
        <button
          type="submit"
          disabled={!stripe || !clientSecret || loading}
          style={{
            padding: "12px 20px",
            borderRadius: 10,
            border: "none",
            background: (!stripe || !clientSecret || loading) ? "#9CA3AF" : "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
            color: "#fff",
            fontWeight: "600",
            fontSize: "14px",
            cursor: (!stripe || !clientSecret || loading) ? "not-allowed" : "pointer",
            boxShadow: "0 4px 12px rgba(102, 126, 234, 0.3)"
          }}
        >
          {loading ? "Processing..." : `Pay Securely $${cardAmount.toFixed(2)}`}
        </button>
      </div>
    </form>
  );
};

// Manual Card Form Component
const ManualCardForm = ({ 
  cardAmount, 
  onPaymentSuccess, 
  onError,
  loading,
  setLoading 
}) => {
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [cardName, setCardName] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    onError('');

    try {
      // Validate card details
      if (!cardNumber || !cardExpiry || !cardCvc || !cardName) {
        throw new Error('Please fill in all card details');
      }

      // For manual card processing, we'll use a mock Stripe payment intent
      // In a real scenario, you'd send card details to your server (with proper PCI compliance)
      // OR better: use Stripe Elements on the backend to create a payment method
      
      const mockPaymentIntentId = 'mock_pi_' + Date.now() + '_manual';
      
      console.log('Manual card payment processed (mock):', {
        cardNumber: cardNumber.replace(/\s/g, '').substring(0, 6) + '...',
        cardName,
        amount: cardAmount
      });

      // Simulate processing delay
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      onPaymentSuccess(mockPaymentIntentId);
      
    } catch (err) {
      onError(err.message);
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div style={{ marginBottom: 20 }}>
        <h4 style={{ margin: "0 0 16px 0", fontSize: 16, fontWeight: "600", color: "#111827" }}>
          💳 Manual Card Input
        </h4>

        <div style={{ display: "grid", gap: 16 }}>
          {/* Card Number */}
          <div>
            <label style={{ display: "block", fontSize: 14, marginBottom: 8, fontWeight: "600", color: "#374151" }}>
              Card Number
            </label>
            <input
              type="text"
              value={cardNumber}
              onChange={(e) => setCardNumber(e.target.value.replace(/\s/g, '').replace(/(.{4})/g, '$1 ').trim())}
              placeholder="1234 5678 9012 3456"
              maxLength="19"
              required
              style={{
                width: "100%",
                padding: "12px 16px",
                borderRadius: 10,
                border: "1px solid #D1D5DB",
                fontSize: "14px"
              }}
            />
          </div>

          {/* Card Name */}
          <div>
            <label style={{ display: "block", fontSize: 14, marginBottom: 8, fontWeight: "600", color: "#374151" }}>
              Cardholder Name
            </label>
            <input
              type="text"
              value={cardName}
              onChange={(e) => setCardName(e.target.value)}
              placeholder="John Doe"
              required
              style={{
                width: "100%",
                padding: "12px 16px",
                borderRadius: 10,
                border: "1px solid #D1D5DB",
                fontSize: "14px"
              }}
            />
          </div>

          {/* Expiry and CVC */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <label style={{ display: "block", fontSize: 14, marginBottom: 8, fontWeight: "600", color: "#374151" }}>
                Expiry Date
              </label>
              <input
                type="text"
                value={cardExpiry}
                onChange={(e) => {
                  let value = e.target.value.replace(/\D/g, '');
                  if (value.length >= 2) {
                    value = value.slice(0, 2) + '/' + value.slice(2, 4);
                  }
                  setCardExpiry(value);
                }}
                placeholder="MM/YY"
                maxLength="5"
                required
                style={{
                  width: "100%",
                  padding: "12px 16px",
                  borderRadius: 10,
                  border: "1px solid #D1D5DB",
                  fontSize: "14px"
                }}
              />
            </div>
            <div>
              <label style={{ display: "block", fontSize: 14, marginBottom: 8, fontWeight: "600", color: "#374151" }}>
                CVC
              </label>
              <input
                type="text"
                value={cardCvc}
                onChange={(e) => setCardCvc(e.target.value.replace(/\D/g, ''))}
                placeholder="123"
                maxLength="4"
                required
                style={{
                  width: "100%",
                  padding: "12px 16px",
                  borderRadius: 10,
                  border: "1px solid #D1D5DB",
                  fontSize: "14px"
                }}
              />
            </div>
          </div>
        </div>

        <div style={{
          background: "#FEF2F2",
          border: "1px solid #FECACA",
          borderRadius: 8,
          padding: 12,
          marginTop: 16,
          fontSize: 12,
          color: "#DC2626"
        }}>
          ⚠️ For testing only. In production, use secure Stripe Elements above.
        </div>
      </div>

      <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
        <button
          type="submit"
          disabled={loading}
          style={{
            padding: "12px 20px",
            borderRadius: 10,
            border: "none",
            background: loading ? "#9CA3AF" : "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
            color: "#fff",
            fontWeight: "600",
            fontSize: "14px",
            cursor: loading ? "not-allowed" : "pointer",
            boxShadow: "0 4px 12px rgba(102, 126, 234, 0.3)"
          }}
        >
          {loading ? "Processing..." : `Pay $${cardAmount.toFixed(2)}`}
        </button>
      </div>
    </form>
  );
};

// Main Payment Modal Component
const PaymentModal = ({ 
  open, 
  onClose, 
  registration, 
  amount, 
  eventName,
  onPaymentSuccess,
  isVendorPayment = false,
  applicationId = null,
  applicationType = null
}) => {
  const [walletBalance, setWalletBalance] = useState(0);
  const [useWallet, setUseWallet] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [paymentStep, setPaymentStep] = useState('setup');
  const [paymentMethod, setPaymentMethod] = useState('stripe'); // 'stripe' or 'manual'

  useEffect(() => {
    if (open) {
      fetchWalletBalance();
      setPaymentStep('setup');
      setError('');
      setPaymentMethod('stripe');
    }
  }, [open]);

  const fetchWalletBalance = async () => {
    try {
      const res = await fetch(`${API_ROOT}/api/payments/wallet/balance`, {
        headers: authHeaders,
        credentials: 'include'
      });
      const data = await res.json();
      setWalletBalance(data.balance || 0);
    } catch (err) {
      console.error('Failed to fetch wallet balance:', err);
    }
  };

  const calculatePaymentSplit = () => {
    if (!useWallet || walletBalance === 0) {
      return { walletAmount: 0, cardAmount: amount };
    }
    
    const walletAmount = Math.min(walletBalance, amount);
    const cardAmount = amount - walletAmount;
    
    return { walletAmount, cardAmount };
  };

  const { walletAmount, cardAmount } = calculatePaymentSplit();
  const needsCard = cardAmount > 0;

  const processPayment = async (stripePaymentIntentId) => {
    try {
      setLoading(true);
      
      const paymentEndpoint = isVendorPayment
        ? `${API_ROOT}/api/payments/vendor/process`
        : `${API_ROOT}/api/payments/process`;
      
      const paymentBody = isVendorPayment
        ? {
            applicationId: applicationId || registration._id,
            applicationType: applicationType || registration.kind,
            paymentMethod: needsCard ? (walletAmount > 0 ? 'mixed' : 'card') : 'wallet',
            useWallet: useWallet && walletBalance > 0,
            stripePaymentIntentId: stripePaymentIntentId
          }
        : {
            registrationId: registration._id,
            paymentMethod: needsCard ? (walletAmount > 0 ? 'mixed' : 'card') : 'wallet',
            useWallet: useWallet && walletBalance > 0,
            stripePaymentIntentId: stripePaymentIntentId
          };
      
      const paymentRes = await fetch(paymentEndpoint, {
        method: 'POST',
        headers: authHeaders,
        credentials: 'include',
        body: JSON.stringify(paymentBody)
      });

      if (!paymentRes.ok) {
        const errorData = await paymentRes.json();
        throw new Error(errorData.message || 'Payment processing failed');
      }

      const paymentData = await paymentRes.json();
      
      setPaymentStep('success');
      setTimeout(() => {
        onPaymentSuccess?.(paymentData);
        onClose();
      }, 2000);
      
    } catch (err) {
      setError(err.message);
      setPaymentStep('setup');
    } finally {
      setLoading(false);
    }
  };

  const handleWalletOnlyPayment = async () => {
    try {
      setLoading(true);
      
      const paymentEndpoint = isVendorPayment
        ? `${API_ROOT}/api/payments/vendor/process`
        : `${API_ROOT}/api/payments/process`;
      
      const paymentBody = isVendorPayment
        ? {
            applicationId: applicationId || registration._id,
            applicationType: applicationType || registration.kind,
            paymentMethod: 'wallet',
            useWallet: true,
            stripePaymentIntentId: null
          }
        : {
            registrationId: registration._id,
            paymentMethod: 'wallet',
            useWallet: true,
            stripePaymentIntentId: null
          };
      
      const paymentRes = await fetch(paymentEndpoint, {
        method: 'POST',
        headers: authHeaders,
        credentials: 'include',
        body: JSON.stringify(paymentBody)
      });

      if (!paymentRes.ok) {
        const errorData = await paymentRes.json();
        throw new Error(errorData.message || 'Payment failed');
      }

      const paymentData = await paymentRes.json();
      
      setPaymentStep('success');
      setTimeout(() => {
        onPaymentSuccess?.(paymentData);
        onClose();
      }, 2000);
      
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePaymentSuccess = (paymentIntentId) => {
    processPayment(paymentIntentId);
  };

  if (!open) return null;

  return (
    <div 
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.5)",
        display: "grid",
        placeItems: "center",
        zIndex: 1000,
        padding: 16,
        backdropFilter: "blur(4px)"
      }}
      onClick={onClose}
    >
      <div 
        style={{
          background: "#fff",
          borderRadius: 16,
          width: "min(500px, 92vw)",
          padding: 24,
          boxShadow: "0 20px 60px rgba(0,0,0,0.2)",
          maxHeight: "90vh",
          overflow: "auto"
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ marginBottom: 24 }}>
          <h3 style={{ margin: "0 0 8px 0", fontSize: 24, fontWeight: "700", color: "#111827" }}>
            {paymentStep === 'success' ? '✅ Payment Successful' : '💳 Complete Payment'}
          </h3>
          <p style={{ margin: 0, color: "#6B7280", fontSize: 14 }}>
            {eventName}
          </p>
        </div>

        {paymentStep === 'success' ? (
          <div style={{ textAlign: 'center', padding: '40px 20px' }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>🎉</div>
            <h4 style={{ color: '#10B981', marginBottom: 8 }}>Payment Successful!</h4>
            <p style={{ color: '#6B7280' }}>Your registration has been confirmed.</p>
          </div>
        ) : (
          <>
            {/* Amount Summary */}
            <div style={{
              background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
              padding: 20,
              borderRadius: 12,
              marginBottom: 24,
              color: "#fff"
            }}>
              <div style={{ fontSize: 14, opacity: 0.9, marginBottom: 8 }}>Total Amount</div>
              <div style={{ fontSize: 36, fontWeight: "800" }}>${amount.toFixed(2)}</div>
            </div>

            {/* Wallet Section */}
            <div style={{
              background: "#F9FAFB",
              border: "1px solid #E5E7EB",
              borderRadius: 12,
              padding: 16,
              marginBottom: 20
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <div>
                  <div style={{ fontWeight: "600", color: "#111827", marginBottom: 4 }}>
                    💰 Wallet Balance
                  </div>
                  <div style={{ fontSize: 24, fontWeight: "700", color: "#667eea" }}>
                    ${walletBalance.toFixed(2)}
                  </div>
                </div>
                <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={useWallet}
                    onChange={(e) => setUseWallet(e.target.checked)}
                    disabled={walletBalance === 0}
                    style={{ width: 20, height: 20, cursor: "pointer" }}
                  />
                  <span style={{ fontSize: 14, fontWeight: "500", color: "#374151" }}>
                    Use Wallet
                  </span>
                </label>
              </div>

              {useWallet && walletBalance > 0 && (
                <div style={{
                  background: "#EFF6FF",
                  border: "1px solid #DBEAFE",
                  borderRadius: 8,
                  padding: 12,
                  fontSize: 13,
                  color: "#1E40AF"
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                    <span>From Wallet:</span>
                    <span style={{ fontWeight: "600" }}>${walletAmount.toFixed(2)}</span>
                  </div>
                  {cardAmount > 0 && (
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span>From Card:</span>
                      <span style={{ fontWeight: "600" }}>${cardAmount.toFixed(2)}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {error && (
              <div style={{
                background: "#FEF2F2",
                border: "1px solid #FECACA",
                color: "#DC2626",
                padding: 12,
                borderRadius: 8,
                fontSize: 14,
                marginBottom: 16
              }}>
                {error}
              </div>
            )}

            {/* Payment Options */}
            {!needsCard ? (
              // Wallet Only Payment
              <div style={{
                background: "#DCFCE7",
                border: "1px solid #86EFAC",
                borderRadius: 12,
                padding: 16,
                marginBottom: 20,
                textAlign: "center"
              }}>
                <div style={{ fontSize: 40, marginBottom: 8 }}>✅</div>
                <div style={{ fontWeight: "600", color: "#166534", marginBottom: 4 }}>
                  Payment from Wallet
                </div>
                <div style={{ fontSize: 14, color: "#15803D" }}>
                  Your wallet has sufficient balance
                </div>
                
                <div style={{ display: "flex", gap: 12, justifyContent: "center", marginTop: 16 }}>
                  <button
                    onClick={onClose}
                    disabled={loading}
                    style={{
                      padding: "12px 20px",
                      borderRadius: 10,
                      border: "1px solid #D1D5DB",
                      background: "#fff",
                      color: "#374151",
                      fontWeight: "600",
                      fontSize: "14px",
                      cursor: loading ? "not-allowed" : "pointer"
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleWalletOnlyPayment}
                    disabled={loading}
                    style={{
                      padding: "12px 20px",
                      borderRadius: 10,
                      border: "none",
                      background: loading ? "#9CA3AF" : "linear-gradient(135deg, #10B981 0%, #059669 100%)",
                      color: "#fff",
                      fontWeight: "600",
                      fontSize: "14px",
                      cursor: loading ? "not-allowed" : "pointer",
                      boxShadow: "0 4px 12px rgba(16, 185, 129, 0.3)"
                    }}
                  >
                    {loading ? "Processing..." : `Pay $${amount.toFixed(2)}`}
                  </button>
                </div>
              </div>
            ) : (
              // Card Payment Required
              <>
                {/* Payment Method Selection */}
                <div style={{ marginBottom: 20 }}>
                  <h4 style={{ margin: "0 0 12px 0", fontSize: 16, fontWeight: "600", color: "#111827" }}>
                    Payment Method
                  </h4>
                  
                  <div style={{ display: "flex", gap: 12, marginBottom: 16 }}>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('stripe')}
                      style={{
                        flex: 1,
                        padding: "12px 16px",
                        borderRadius: 10,
                        border: `2px solid ${paymentMethod === 'stripe' ? '#667eea' : '#D1D5DB'}`,
                        background: paymentMethod === 'stripe' ? '#EFF6FF' : '#fff',
                        color: paymentMethod === 'stripe' ? '#1E40AF' : '#374151',
                        fontWeight: "600",
                        fontSize: "14px",
                        cursor: "pointer",
                        transition: "all 0.2s"
                      }}
                    >
                      🔒 Secure Payment
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('manual')}
                      style={{
                        flex: 1,
                        padding: "12px 16px",
                        borderRadius: 10,
                        border: `2px solid ${paymentMethod === 'manual' ? '#667eea' : '#D1D5DB'}`,
                        background: paymentMethod === 'manual' ? '#EFF6FF' : '#fff',
                        color: paymentMethod === 'manual' ? '#1E40AF' : '#374151',
                        fontWeight: "600",
                        fontSize: "14px",
                        cursor: "pointer",
                        transition: "all 0.2s"
                      }}
                    >
                      💳 Manual Input
                    </button>
                  </div>
                </div>

                {/* Payment Forms */}
                {paymentMethod === 'stripe' ? (
                  stripePromise ? (
                    <Elements stripe={stripePromise}>
                      <StripePaymentForm
                         cardAmount={cardAmount}
                         onPaymentSuccess={handlePaymentSuccess}
                         onError={setError}
                         loading={loading}
                         setLoading={setLoading}
                         registration={registration}
                         isVendorPayment={isVendorPayment}
                         applicationId={applicationId}
                         applicationType={applicationType}
                       />
                    </Elements>
                  ) : (
                    <div style={{
                      background: "#FEF2F2",
                      border: "1px solid #FECACA",
                      borderRadius: 8,
                      padding: 16,
                      textAlign: "center",
                      color: "#DC2626"
                    }}>
                      ⚠️ Stripe not configured. Please check your environment variables.
                       <br />
                       <button
                         onClick={() => setPaymentMethod('manual')}
                         style={{
                           marginTop: 8,
                           padding: "8px 16px",
                           background: "#DC2626",
                           color: "white",
                           border: "none",
                           borderRadius: 6,
                           cursor: "pointer"
                         }}
                       >
                         Use Manual Payment Instead
                       </button>
                     </div>
                   )
                 ) : (
                  <ManualCardForm
                    cardAmount={cardAmount}
                    onPaymentSuccess={handlePaymentSuccess}
                    onError={setError}
                    loading={loading}
                    setLoading={setLoading}
                  />
                )}

                {/* Cancel Button */}
                <div style={{ display: "flex", justifyContent: "flex-start", marginTop: 16 }}>
                  <button
                    onClick={onClose}
                    disabled={loading}
                    style={{
                      padding: "12px 20px",
                      borderRadius: 10,
                      border: "1px solid #D1D5DB",
                      background: "#fff",
                      color: "#374151",
                      fontWeight: "600",
                      fontSize: "14px",
                      cursor: loading ? "not-allowed" : "pointer"
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default PaymentModal;