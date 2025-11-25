import React, { useState, useEffect } from 'react';
import { Icon } from '../utils/icons';

const API_ROOT = (import.meta?.env?.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");
const sessionId = localStorage.getItem("sessionId") || "";

const authHeaders = {
  "Content-Type": "application/json",
  Authorization: `Session ${sessionId}`,
  "x-session-id": sessionId,
  "session-id": sessionId,
};

const WalletDisplay = ({ compact = false, onRefresh }) => {
  const [balance, setBalance] = useState(0);
  const [currency, setCurrency] = useState('USD');
  const [loading, setLoading] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  useEffect(() => {
    fetchBalance();
  }, [onRefresh]);

  const fetchBalance = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_ROOT}/api/secure/registrations/wallet`, {
        headers: authHeaders,
      });
      const data = await res.json();
      setBalance(data.balance || 0);
      setCurrency(data.currency || 'USD');
    } catch (err) {
      console.error('Failed to fetch wallet balance:', err);
    } finally {
      setLoading(false);
    }
  };

 const fetchPaymentHistory = async () => {
  try {
    setHistoryLoading(true);
    const res = await fetch(`${API_ROOT}/api/payments/history?limit=20`, {
      headers: authHeaders,
      credentials: 'include'
    });
    const data = await res.json();
    
    if (data.payments) {
      // Sort by most recent activity (newest first)
      const sortedPayments = data.payments.sort((a, b) => {
        // For refunds, use refundedAt date if available, otherwise use createdAt
        const dateA = a.status === 'refunded' && a.refundedAt ? 
          new Date(a.refundedAt) : new Date(a.createdAt);
        const dateB = b.status === 'refunded' && b.refundedAt ? 
          new Date(b.refundedAt) : new Date(b.createdAt);
        
        return dateB - dateA; // Newest first
      });
      
      setPaymentHistory(sortedPayments);
    } else {
      setPaymentHistory([]);
    }
  } catch (err) {
    console.error('Failed to fetch payment history:', err);
    setPaymentHistory([]);
  } finally {
    setHistoryLoading(false);
  }
};

  const handleViewHistory = () => {
    if (!showHistory) {
      fetchPaymentHistory();
    }
    setShowHistory(!showHistory);
  };

  const handleTopUp = async () => {
    const amountStr = prompt("Enter top-up amount (USD):", "10");
    const amount = parseFloat(amountStr);
    if (!amount || amount <= 0) return alert("Invalid amount!");

    try {
      setLoading(true);
      const res = await fetch(`${API_ROOT}/api/payments/wallet/topup`, {
        method: "POST",
        headers: authHeaders,
        credentials: 'include',
        body: JSON.stringify({ amount })
      });
      const data = await res.json();
      if (res.ok) {
        alert(`✅ Wallet topped up by $${amount.toFixed(2)}!`);
        await fetchBalance();
        // Trigger wallet refresh event for other components
        window.dispatchEvent(new CustomEvent('walletUpdated', { detail: { balance: data.balance || balance + amount } }));
      } else {
        alert(`❌ Top-up failed: ${data.message || "Unknown error"}`);
      }
    } catch (err) {
      console.error(err);
      alert("❌ Top-up failed. Check console.");
    } finally {
      setLoading(false);
    }
  };

  // Helper function to determine payment type and styling
  const getPaymentInfo = (payment) => {
    const isRefund = payment.status === 'refunded';
    const isWalletTopup = payment.eventType === 'wallet_topup';
    const isFailed = payment.status === 'failed';
    
    let amountPrefix = '-';
    let amountColor = "#EF4444";
    let statusColor = "#991B1B";
    let statusBg = "#FEE2E2";
    let typeLabel = "Payment";
    
    if (isRefund) {
      amountPrefix = '+';
      amountColor = "#10B981";
      statusColor = "#166534";
      statusBg = "#DCFCE7";
      typeLabel = "Refund";
    } else if (isWalletTopup) {
      amountPrefix = '+';
      amountColor = "#10B981";
      statusColor = "#166534";
      statusBg = "#DCFCE7";
      typeLabel = "Top-up";
    } else if (isFailed) {
      amountColor = "#6B7280";
      statusColor = "#6B7280";
      statusBg = "#F3F4F6";
      typeLabel = "Failed";
    }
    
    return {
      amountPrefix,
      amountColor,
      statusColor,
      statusBg,
      typeLabel,
      isRefund,
      isWalletTopup,
      isFailed
    };
  };

  if (compact) {
    return (
      <div style={{
        background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
        padding: "12px 16px",
        borderRadius: 12,
        display: "flex",
        alignItems: "center",
        gap: 12,
        color: "#fff",
        boxShadow: "0 4px 12px rgba(102, 126, 234, 0.3)"
      }}>
        <Icon name="wallet" size={24} />
        <div>
          <div style={{ fontSize: 12, opacity: 0.9 }}>Wallet Balance</div>
          <div style={{ fontSize: 20, fontWeight: "700" }}>
            {loading ? "..." : `$${balance.toFixed(2)}`}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{
      background: "#fff",
      border: "1px solid #E5E7EB",
      borderRadius: 16,
      overflow: "hidden",
      boxShadow: "0 4px 12px rgba(0,0,0,0.05)"
    }}>
      {/* Header */}
      <div style={{
        background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
        padding: 24,
        color: "#fff"
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ fontSize: 14, opacity: 0.9, marginBottom: 8 }}>
              <Icon name="wallet" size={18} style={{ marginRight: 8, verticalAlign: 'middle' }} />Wallet Balance
            </div>
            <div style={{ fontSize: 40, fontWeight: "800" }}>
              {loading ? "..." : `$${balance.toFixed(2)}`}
            </div>
            <div style={{ fontSize: 12, opacity: 0.8, marginTop: 4 }}>
              {currency}
            </div>
          </div>
          <button
            onClick={fetchBalance}
            disabled={loading}
            style={{
              background: "rgba(255,255,255,0.2)",
              border: "none",
              borderRadius: 8,
              padding: "8px 12px",
              color: "#fff",
              fontSize: 12,
              fontWeight: "600",
              cursor: loading ? "not-allowed" : "pointer",
              transition: "all 0.2s"
            }}
            onMouseEnter={(e) => !loading && (e.target.style.background = "rgba(255,255,255,0.3)")}
            onMouseLeave={(e) => !loading && (e.target.style.background = "rgba(255,255,255,0.2)")}
          >
            🔄 Refresh
          </button>
        </div>
      </div>

      {/* Actions */}
      <div style={{ padding: 20 }}>
        <button
          onClick={handleTopUp}
          style={{
            width: "100%",
            padding: "12px 16px",
            borderRadius: 10,
            border: "1px solid #D1D5DB",
            background: "#10B981",
            color: "#fff",
            fontWeight: "600",
            fontSize: "14px",
            cursor: "pointer",
            marginBottom: 12,
            transition: "all 0.2s"
          }}
          onMouseEnter={(e) => e.target.style.background = "#059669"}
          onMouseLeave={(e) => e.target.style.background = "#10B981"}
        >
          ➕ Top-up Wallet
        </button>

        <button
          onClick={handleViewHistory}
          style={{
            width: "100%",
            padding: "12px 16px",
            borderRadius: 10,
            border: "1px solid #D1D5DB",
            background: "#fff",
            color: "#374151",
            fontWeight: "600",
            fontSize: "14px",
            cursor: "pointer",
            transition: "all 0.2s",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8
          }}
          onMouseEnter={(e) => {
            e.target.style.background = "#F9FAFB";
            e.target.style.borderColor = "#9CA3AF";
          }}
          onMouseLeave={(e) => {
            e.target.style.background = "#fff";
            e.target.style.borderColor = "#D1D5DB";
          }}
        >
          📊 {showHistory ? "Hide" : "View"} Transaction History
        </button>

        {/* Payment History */}
        {showHistory && (
          <div style={{ marginTop: 20 }}>
            <h4 style={{ margin: "0 0 16px 0", fontSize: 16, fontWeight: "600", color: "#111827" }}>
              Recent Transactions
            </h4>
            
            {historyLoading ? (
              <div style={{ textAlign: "center", padding: 40, color: "#9CA3AF" }}>
                <div style={{ 
                  width: 32, 
                  height: 32, 
                  border: "3px solid #F3F4F6", 
                  borderTop: "3px solid #667eea", 
                  borderRadius: "50%", 
                  animation: "spin 1s linear infinite",
                  margin: "0 auto 12px auto"
                }}></div>
                Loading...
              </div>
            ) : paymentHistory.length > 0 ? (
              <div style={{ display: "grid", gap: 12 }}>
                {paymentHistory.map((payment) => {
                  const paymentInfo = getPaymentInfo(payment);
                  const displayAmount = paymentInfo.amountPrefix === '+' ? 
                    payment.refundAmount || payment.amount : 
                    payment.amount;
                  
                  return (
                    <div
                      key={payment._id}
                      style={{
                        background: paymentInfo.isRefund ? "#F0F9FF" : "#F9FAFB",
                        border: paymentInfo.isRefund ? "1px solid #BAE6FD" : "1px solid #E5E7EB",
                        borderRadius: 10,
                        padding: 12,
                        borderLeft: paymentInfo.isRefund ? "4px solid #0EA5E9" : "4px solid #E5E7EB"
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ 
                            fontWeight: "600", 
                            color: paymentInfo.isRefund ? "#0EA5E9" : "#111827", 
                            fontSize: 14,
                            display: "flex",
                            alignItems: "center",
                            gap: 6
                          }}>
                            {paymentInfo.isRefund ? "🔄 Refund" : 
                             paymentInfo.isWalletTopup ? <><Icon name="wallet" size={14} style={{ marginRight: 4 }} />Top-up</> : 
                             `🎟️ ${payment.eventName}`}
                            {paymentInfo.isRefund && (
                              <span style={{
                                padding: "1px 6px",
                                background: "#0EA5E9",
                                color: "#fff",
                                borderRadius: "8px",
                                fontSize: "10px",
                                fontWeight: "500"
                              }}>
                                REFUND
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 12, color: "#6B7280", marginTop: 2 }}>
                            {new Date(payment.createdAt).toLocaleDateString('en-US', {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </div>
                          
                          {/* Refund Details */}
                          {paymentInfo.isRefund && payment.refundDetails && (
                            <div style={{ 
                              background: "#E0F2FE",
                              padding: "6px 8px",
                              borderRadius: "6px",
                              marginTop: "6px",
                              fontSize: "11px",
                              color: "#0369A1"
                            }}>
                              <div style={{ fontWeight: "600" }}>Refund Details:</div>
                              {payment.refundDetails.walletRefund > 0 && (
                                <div>Wallet: ${payment.refundDetails.walletRefund}</div>
                              )}
                              {payment.refundDetails.cardRefund > 0 && (
                                <div>Card: ${payment.refundDetails.cardRefund} (credited to wallet)</div>
                              )}
                            </div>
                          )}
                        </div>
                        <div style={{ textAlign: "right", minWidth: 80 }}>
                          <div style={{ 
                            fontSize: 16, 
                            fontWeight: "700",
                            color: paymentInfo.amountColor
                          }}>
                            {paymentInfo.amountPrefix}${displayAmount.toFixed(2)}
                          </div>
                          <div style={{
                            fontSize: 11,
                            padding: "2px 6px",
                            borderRadius: 4,
                            background: paymentInfo.statusBg,
                            color: paymentInfo.statusColor,
                            marginTop: 4,
                            fontWeight: "600"
                          }}>
                            {paymentInfo.typeLabel}
                          </div>
                        </div>
                      </div>
                      
                      {/* Payment Method Details - Only show for non-refund payments */}
                      {!paymentInfo.isRefund && (
                        <div style={{ 
                          display: "flex", 
                          gap: 8, 
                          fontSize: 12, 
                          color: "#6B7280",
                          paddingTop: 8,
                          borderTop: "1px solid #E5E7EB"
                        }}>
                          {payment.walletAmount > 0 && (
                            <span style={{
                              background: "#EFF6FF",
                              color: "#1E40AF",
                              padding: "2px 8px",
                              borderRadius: 4,
                              fontWeight: "500"
                            }}>
                              <><Icon name="wallet" size={14} style={{ marginRight: 4 }} />Wallet: ${payment.walletAmount.toFixed(2)}</>
                            </span>
                          )}
                          {payment.cardAmount > 0 && (
                            <span style={{
                              background: "#F3F4F6",
                              color: "#374151",
                              padding: "2px 8px",
                              borderRadius: 4,
                              fontWeight: "500"
                            }}>
                              💳 Card: ${payment.cardAmount.toFixed(2)}
                            </span>
                          )}
                        </div>
                      )}
                      
                      {/* Transaction ID */}
                      <div style={{ 
                        fontSize: "10px", 
                        color: "#9CA3AF", 
                        marginTop: "8px",
                        fontFamily: "monospace"
                      }}>
                        ID: {payment.transactionId}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ 
                textAlign: "center", 
                padding: 40, 
                color: "#9CA3AF",
                background: "#F9FAFB",
                borderRadius: 12
              }}>
                <div style={{ fontSize: 40, marginBottom: 12 }}>📭</div>
                <div>No transactions yet</div>
              </div>
            )}
          </div>
        )}
      </div>

      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default WalletDisplay;