import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import WalletDisplay from '../components/WalletDisplay';

const API_ROOT = (import.meta?.env?.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");
const sessionId = localStorage.getItem("sessionId") || (JSON.parse(localStorage.getItem("userData") || "{}")?.sessionId ?? "");

const authHeaders = sessionId ? {
  "Content-Type": "application/json",
  Authorization: `Session ${sessionId}`,
  "x-session-id": sessionId,
  "session-id": sessionId,
} : { "Content-Type": "application/json" };

export default function WalletPage() {
  const navigate = useNavigate();
  const [addFundsOpen, setAddFundsOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const handleAddFunds = async () => {
    const amountNum = parseFloat(amount);
    if (!amountNum || amountNum <= 0) {
      setError('Please enter a valid amount');
      return;
    }

    setLoading(true);
    setError('');

    try {
      // Create payment intent for wallet top-up
      const response = await fetch(`${API_ROOT}/api/payments/wallet/topup`, {
        method: 'POST',
        headers: authHeaders,
        credentials: 'include',
        body: JSON.stringify({ amount: amountNum })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to add funds');
      }

      const data = await response.json();
      
      alert(`Successfully added $${amountNum.toFixed(2)} to your wallet!`);
      setAddFundsOpen(false);
      setAmount('');
      setRefreshKey(prev => prev + 1); // Trigger wallet refresh
    } catch (err) {
      setError(err.message || 'Failed to add funds');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ 
      minHeight: "100vh", 
      background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
      padding: "20px 0"
    }}>
      <div style={{ 
        maxWidth: 1400, 
        margin: "0 auto", 
        padding: "0 20px"
      }}>
        {/* Header */}
        <div style={{
          background: "rgba(255,255,255,0.95)",
          borderRadius: 20,
          padding: 32,
          marginBottom: 24,
          backdropFilter: "blur(10px)",
          boxShadow: "0 20px 60px rgba(0,0,0,0.1)"
        }}>
          {/* Back Button */}
          <button
            onClick={() => navigate('/')}
            style={{
              padding: "10px 20px",
              borderRadius: "12px",
              border: "1px solid #E5E7EB",
              background: "#fff",
              cursor: "pointer",
              fontSize: "14px",
              fontWeight: "600",
              color: "#374151",
              display: "flex",
              alignItems: "center",
              gap: 8,
              marginBottom: 24,
              transition: "all 0.2s"
            }}
            onMouseEnter={(e) => {
              e.target.style.background = "#F9FAFB";
              e.target.style.borderColor = "#D1D5DB";
            }}
            onMouseLeave={(e) => {
              e.target.style.background = "#fff";
              e.target.style.borderColor = "#E5E7EB";
            }}
          >
            ← Back to Dashboard
          </button>

          <div style={{ textAlign: "center" }}>
            <h1 style={{ 
              margin: "0 0 12px 0", 
              fontSize: "48px",
              fontWeight: "800",
              background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent"
            }}>
              💰 My Wallet
            </h1>
            <p style={{ 
              margin: 0, 
              fontSize: "18px", 
              color: "#6B7280",
              fontWeight: "500"
            }}>
              Manage your balance and view transaction history
            </p>
          </div>
        </div>

        {/* Add Funds Button */}
        <div style={{
          background: "rgba(255,255,255,0.95)",
          borderRadius: 16,
          padding: 20,
          marginBottom: 24,
          backdropFilter: "blur(10px)",
          boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
          display: "flex",
          justifyContent: "center"
        }}>
          <button
            onClick={() => setAddFundsOpen(true)}
            style={{
              padding: "14px 32px",
              borderRadius: 12,
              border: "none",
              background: "linear-gradient(135deg, #10B981 0%, #059669 100%)",
              color: "#fff",
              fontWeight: "600",
              fontSize: "16px",
              cursor: "pointer",
              transition: "all 0.3s ease",
              boxShadow: "0 4px 12px rgba(16, 185, 129, 0.3)",
              display: "flex",
              alignItems: "center",
              gap: 8
            }}
            onMouseEnter={(e) => {
              e.target.style.transform = "translateY(-2px)";
              e.target.style.boxShadow = "0 8px 20px rgba(16, 185, 129, 0.4)";
            }}
            onMouseLeave={(e) => {
              e.target.style.transform = "translateY(0)";
              e.target.style.boxShadow = "0 4px 12px rgba(16, 185, 129, 0.3)";
            }}
          >
            💳 Add Funds to Wallet
          </button>
        </div>

        {/* Wallet Component */}
        <WalletDisplay key={refreshKey} compact={false} />

        {/* Add Funds Modal */}
        {addFundsOpen && (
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
            onClick={() => setAddFundsOpen(false)}
          >
            <div 
              style={{
                background: "#fff",
                borderRadius: 16,
                width: "min(500px, 92vw)",
                padding: 32,
                boxShadow: "0 20px 60px rgba(0,0,0,0.2)",
                position: "relative"
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Close Button */}
              <button
                onClick={() => setAddFundsOpen(false)}
                style={{
                  position: "absolute",
                  top: 16,
                  right: 16,
                  width: 32,
                  height: 32,
                  borderRadius: "50%",
                  border: "none",
                  background: "#F3F4F6",
                  color: "#6B7280",
                  fontSize: 20,
                  fontWeight: "bold",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transition: "all 0.2s"
                }}
                onMouseEnter={(e) => {
                  e.target.style.background = "#E5E7EB";
                  e.target.style.color = "#374151";
                }}
                onMouseLeave={(e) => {
                  e.target.style.background = "#F3F4F6";
                  e.target.style.color = "#6B7280";
                }}
              >
                ×
              </button>

              {/* Modal Content */}
              <div>
                <h2 style={{ 
                  margin: "0 0 8px 0", 
                  fontSize: 28, 
                  fontWeight: "700",
                  background: "linear-gradient(135deg, #10B981 0%, #059669 100%)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent"
                }}>
                  💳 Add Funds to Wallet
                </h2>
                <p style={{ 
                  margin: "0 0 24px 0", 
                  color: "#6B7280", 
                  fontSize: 14 
                }}>
                  Enter the amount you want to add to your wallet using Stripe
                </p>

                {/* Amount Input */}
                <div style={{ marginBottom: 20 }}>
                  <label style={{ 
                    display: "block", 
                    fontSize: 14, 
                    marginBottom: 8, 
                    fontWeight: "600", 
                    color: "#374151" 
                  }}>
                    Amount (USD)
                  </label>
                  <div style={{ position: "relative" }}>
                    <span style={{
                      position: "absolute",
                      left: 16,
                      top: "50%",
                      transform: "translateY(-50%)",
                      fontSize: 18,
                      fontWeight: "600",
                      color: "#6B7280",
                      pointerEvents: "none",
                      zIndex: 1
                    }}>
                      $
                    </span>
                    <input
                      type="number"
                      value={amount}
                      onChange={(e) => {
                        setAmount(e.target.value);
                        setError('');
                      }}
                      placeholder="0.00"
                      min="1"
                      step="0.01"
                      style={{ 
                        width: "100%", 
                        padding: "14px 16px 14px 40px", 
                        borderRadius: 10, 
                        border: "2px solid #D1D5DB",
                        background: "#fff",
                        fontSize: "18px",
                        fontWeight: "600",
                        transition: "all 0.2s"
                      }}
                      onFocus={(e) => e.target.style.borderColor = "#10B981"}
                      onBlur={(e) => e.target.style.borderColor = "#D1D5DB"}
                    />
                  </div>
                  
                  {/* Quick Amount Buttons */}
                  <div style={{ 
                    display: "flex", 
                    gap: 8, 
                    marginTop: 12,
                    flexWrap: "wrap"
                  }}>
                    {[10, 25, 50, 100].map(amt => (
                      <button
                        key={amt}
                        onClick={() => setAmount(amt.toString())}
                        style={{
                          padding: "8px 16px",
                          borderRadius: 8,
                          border: "1px solid #D1D5DB",
                          background: amount === amt.toString() ? "#DCFCE7" : "#fff",
                          color: amount === amt.toString() ? "#059669" : "#374151",
                          fontSize: 13,
                          fontWeight: "600",
                          cursor: "pointer",
                          transition: "all 0.2s"
                        }}
                        onMouseEnter={(e) => {
                          if (amount !== amt.toString()) {
                            e.target.style.background = "#F9FAFB";
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (amount !== amt.toString()) {
                            e.target.style.background = "#fff";
                          }
                        }}
                      >
                        ${amt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Payment Info */}
                <div style={{
                  background: "#EFF6FF",
                  border: "1px solid #DBEAFE",
                  borderRadius: 12,
                  padding: 16,
                  marginBottom: 20
                }}>
                  <div style={{ 
                    display: "flex", 
                    alignItems: "center", 
                    gap: 8,
                    marginBottom: 8
                  }}>
                    <span style={{ fontSize: 20 }}>🔒</span>
                    <span style={{ 
                      fontSize: 14, 
                      fontWeight: "600", 
                      color: "#1E40AF" 
                    }}>
                      Secure Payment via Stripe
                    </span>
                  </div>
                  <p style={{ 
                    margin: 0, 
                    fontSize: 13, 
                    color: "#60A5FA",
                    lineHeight: 1.5
                  }}>
                    Your payment information is processed securely through Stripe. We never store your card details.
                  </p>
                </div>

                {/* Error Message */}
                {error && (
                  <div style={{
                    background: "#FEF2F2",
                    border: "1px solid #FECACA",
                    color: "#DC2626",
                    padding: 12,
                    borderRadius: 8,
                    fontSize: 14,
                    marginBottom: 20
                  }}>
                    {error}
                  </div>
                )}

                {/* Action Buttons */}
                <div style={{ 
                  display: "flex", 
                  gap: 12, 
                  justifyContent: "flex-end" 
                }}>
                  <button
                    onClick={() => {
                      setAddFundsOpen(false);
                      setAmount('');
                      setError('');
                    }}
                    disabled={loading}
                    style={{
                      padding: "12px 24px",
                      borderRadius: 10,
                      border: "1px solid #D1D5DB",
                      background: "#fff",
                      color: "#374151",
                      fontWeight: "600",
                      fontSize: "14px",
                      cursor: loading ? "not-allowed" : "pointer",
                      transition: "all 0.2s"
                    }}
                    onMouseEnter={(e) => !loading && (e.target.style.background = "#F9FAFB")}
                    onMouseLeave={(e) => !loading && (e.target.style.background = "#fff")}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleAddFunds}
                    disabled={!amount || loading || parseFloat(amount) <= 0}
                    style={{
                      padding: "12px 24px",
                      borderRadius: 10,
                      border: "none",
                      background: (!amount || loading || parseFloat(amount) <= 0) 
                        ? "#F3F4F6" 
                        : "linear-gradient(135deg, #10B981 0%, #059669 100%)",
                      color: (!amount || loading || parseFloat(amount) <= 0) ? "#9CA3AF" : "#fff",
                      fontWeight: "600",
                      fontSize: "14px",
                      cursor: (!amount || loading || parseFloat(amount) <= 0) ? "not-allowed" : "pointer",
                      transition: "all 0.3s ease",
                      boxShadow: (!amount || loading || parseFloat(amount) <= 0) 
                        ? "none" 
                        : "0 4px 12px rgba(16, 185, 129, 0.3)"
                    }}
                  >
                    {loading ? "🔄 Processing..." : "Add Funds"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
