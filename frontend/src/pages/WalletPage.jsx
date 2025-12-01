import React, { useState, useEffect } from 'react';
import { Card, Button } from '../components/ui';
import { paymentAPI, vendorPaymentAPI } from '../services/api';
import { Icons } from '../utils/icons';
import WalletTopUpModal from '../components/WalletTopUpModal';
import './WalletPage.css';

const WalletPage = () => {
  const [walletInfo, setWalletInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showTopUpModal, setShowTopUpModal] = useState(false);

  useEffect(() => {
    fetchWalletInfo();
  }, []);

  const fetchWalletInfo = async () => {
    try {
      setLoading(true);
      setError('');
      
      // Try vendor API first, then fall back to regular payment API
      let response;
      
      try {
        response = await vendorPaymentAPI.getWalletInfo();
        console.log('✅ Fetched wallet info from vendor API');
      } catch (vendorErr) {
        console.log('⚠️ Vendor API failed, trying user API:', vendorErr.message);
        // If vendor API fails (401/403), try regular payment API (for users)
        try {
          response = await paymentAPI.getWalletInfo();
          console.log('✅ Fetched wallet info from user API');
        } catch (userErr) {
          // Both failed
          throw new Error(vendorErr.message || userErr.message || 'Failed to fetch wallet information');
        }
      }
      
      if (response && response.success) {
        setWalletInfo(response);
      } else {
        setError(response?.message || 'Failed to fetch wallet information');
      }
    } catch (err) {
      console.error('❌ Error fetching wallet info:', err);
      setError(err.message || 'Server error fetching wallet information');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getEventTypeIcon = (eventType) => {
    const iconMap = {
      'workshop': Icons.workshop,
      'trip': Icons.trip,
      'gymSession': Icons.gym
    };
    return iconMap[eventType] || Icons.calendar;
  };

  const getEventTypeLabel = (eventType) => {
    const labelMap = {
      'workshop': 'Workshop',
      'trip': 'Trip',
      'gymSession': 'Gym Session'
    };
    return labelMap[eventType] || eventType;
  };

  const handleTopUpSuccess = (payment, walletBalance) => {
    // Refresh wallet info after successful top-up
    fetchWalletInfo();
    alert(`Successfully added $${payment.amount.toFixed(2)} to your wallet! New balance: $${walletBalance.toFixed(2)}`);
  };

  if (loading) {
    return (
      <div className="wallet-page">
        <div className="loading-state">
          <p>Loading wallet information...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="wallet-page">
        <div className="error-state">
          <p>{error}</p>
          <Button onClick={fetchWalletInfo} variant="primary">Retry</Button>
        </div>
      </div>
    );
  }

  if (!walletInfo) {
    return (
      <div className="wallet-page">
        <div className="error-state">
          <p>No wallet information available</p>
        </div>
      </div>
    );
  }

  return (
    <div className="wallet-page">
      <div className="page-header">
        <h1>My Wallet</h1>
        <p>View your wallet balance and refund history</p>
      </div>

      {/* Wallet Balance Card */}
      <Card variant="default" padding="lg" className="wallet-balance-card">
        <div className="wallet-balance-header">
          <Icons.wallet size={48} className="wallet-icon" />
          <div className="wallet-balance-info">
            <h2>Current Balance</h2>
            <div className="balance-amount">
              ${walletInfo.wallet.balance.toFixed(2)}
              <span className="currency">{walletInfo.wallet.currency}</span>
            </div>
            {walletInfo.wallet.lastUpdated && (
              <p className="last-updated">
                Last updated: {formatDate(walletInfo.wallet.lastUpdated)}
              </p>
            )}
            <Button
              variant="primary"
              onClick={() => setShowTopUpModal(true)}
              className="add-funds-button"
              style={{ marginTop: '1rem' }}
            >
              <Icons.add size={16} style={{ marginRight: '0.5rem' }} />
              Add Funds
            </Button>
          </div>
        </div>
      </Card>

      {/* Summary Card - Refunds for Users, Transactions for Vendors */}
      {walletInfo.refunds ? (
        <Card variant="default" padding="lg" className="refunds-summary-card">
          <div className="refunds-summary-header">
            <Icons.success size={32} className="refunds-icon" />
            <h2>Refunds Summary</h2>
          </div>
          <div className="refunds-stats">
            <div className="refund-stat">
              <span className="stat-label">Total Refunded</span>
              <span className="stat-value">${walletInfo.refunds.totalRefunded.toFixed(2)}</span>
            </div>
            <div className="refund-stat">
              <span className="stat-label">Number of Refunds</span>
              <span className="stat-value">{walletInfo.refunds.count}</span>
            </div>
          </div>
        </Card>
      ) : walletInfo.transactions ? (
        <Card variant="default" padding="lg" className="refunds-summary-card">
          <div className="refunds-summary-header">
            <Icons.success size={32} className="refunds-icon" />
            <h2>Transactions Summary</h2>
          </div>
          <div className="refunds-stats">
            <div className="refund-stat">
              <span className="stat-label">Total Spent</span>
              <span className="stat-value">${walletInfo.transactions.totalSpent.toFixed(2)}</span>
            </div>
            <div className="refund-stat">
              <span className="stat-label">Number of Transactions</span>
              <span className="stat-value">{walletInfo.transactions.count}</span>
            </div>
          </div>
        </Card>
      ) : null}

      {/* History Section - Refunds for Users, Transactions for Vendors */}
      <div className="refund-history-section">
        <h2>{walletInfo.refunds ? 'Refund History' : 'Transaction History'}</h2>
        {walletInfo.refunds ? (
          walletInfo.refunds.history.length === 0 ? (
            <Card variant="default" padding="lg" className="no-refunds-card">
              <div className="no-refunds-message">
                <Icons.info size={48} />
                <p>No refunds yet. Refunds from cancelled registrations will appear here.</p>
              </div>
            </Card>
          ) : (
            <div className="refund-history-list">
              {walletInfo.refunds.history.map((refund) => {
                const EventIcon = getEventTypeIcon(refund.eventType);
                return (
                  <Card key={refund.id} variant="default" padding="lg" className="refund-item-card">
                    <div className="refund-item-header">
                      <div className="refund-item-icon">
                        <EventIcon size={24} />
                      </div>
                      <div className="refund-item-info">
                        <h3>{refund.eventName}</h3>
                        <span className="event-type-badge">{getEventTypeLabel(refund.eventType)}</span>
                      </div>
                      <div className="refund-amount">
                        <span className="refund-label">Refunded</span>
                        <span className="refund-value">+${refund.amount.toFixed(2)}</span>
                      </div>
                    </div>
                    <div className="refund-item-details">
                      <div className="refund-detail">
                        <strong>Transaction ID:</strong>
                        <span>{refund.transactionId}</span>
                      </div>
                      <div className="refund-detail">
                        <strong>Refund Date:</strong>
                        <span>{formatDate(refund.refundedAt)}</span>
                      </div>
                      {refund.refundReason && (
                        <div className="refund-detail">
                          <strong>Reason:</strong>
                          <span>{refund.refundReason}</span>
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )
        ) : walletInfo.transactions ? (
          walletInfo.transactions.history.length === 0 ? (
            <Card variant="default" padding="lg" className="no-refunds-card">
              <div className="no-refunds-message">
                <Icons.info size={48} />
                <p>No transactions yet. Payment transactions will appear here.</p>
              </div>
            </Card>
          ) : (
            <div className="refund-history-list">
              {walletInfo.transactions.history.map((transaction) => {
                const EventIcon = getEventTypeIcon(transaction.eventType);
                return (
                  <Card key={transaction.id} variant="default" padding="lg" className="refund-item-card">
                    <div className="refund-item-header">
                      <div className="refund-item-icon">
                        <EventIcon size={24} />
                      </div>
                      <div className="refund-item-info">
                        <h3>{transaction.eventName}</h3>
                        <span className="event-type-badge">{getEventTypeLabel(transaction.eventType)}</span>
                      </div>
                      <div className="refund-amount">
                        <span className="refund-label">{transaction.status === 'refunded' ? 'Refunded' : 'Paid'}</span>
                        <span className={`refund-value ${transaction.status === 'refunded' ? 'positive' : 'negative'}`}>
                          {transaction.status === 'refunded' ? '+' : '-'}${transaction.amount.toFixed(2)}
                        </span>
                      </div>
                    </div>
                    <div className="refund-item-details">
                      <div className="refund-detail">
                        <strong>Transaction ID:</strong>
                        <span>{transaction.transactionId}</span>
                      </div>
                      <div className="refund-detail">
                        <strong>Payment Method:</strong>
                        <span>{transaction.paymentMethod === 'wallet' ? 'Wallet' : 'Credit/Debit Card'}</span>
                      </div>
                      <div className="refund-detail">
                        <strong>Status:</strong>
                        <span>{transaction.status}</span>
                      </div>
                      <div className="refund-detail">
                        <strong>Date:</strong>
                        <span>{formatDate(transaction.paidAt || transaction.refundedAt)}</span>
                      </div>
                      {transaction.refundReason && (
                        <div className="refund-detail">
                          <strong>Refund Reason:</strong>
                          <span>{transaction.refundReason}</span>
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )
        ) : null}
      </div>

      {/* Top-Up Modal */}
      <WalletTopUpModal
        isOpen={showTopUpModal}
        onClose={() => setShowTopUpModal(false)}
        onTopUpSuccess={handleTopUpSuccess}
      />
    </div>
  );
};

export default WalletPage;

