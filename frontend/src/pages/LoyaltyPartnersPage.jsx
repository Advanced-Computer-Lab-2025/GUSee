import React, { useState, useEffect } from 'react';
import { Card } from '../components/ui';
import { loyaltyProgramAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './LoyaltyPartnersPage.css';

const LoyaltyPartnersPage = () => {
  const [partners, setPartners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchPartners();
  }, []);

  const fetchPartners = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await loyaltyProgramAPI.getAllLoyaltyPartners();
      if (response.success) {
        setPartners(response.partners || []);
      } else {
        setError(response.message || 'Failed to fetch loyalty partners');
      }
    } catch (err) {
      console.error('Error fetching loyalty partners:', err);
      setError(err.message || 'Failed to fetch loyalty partners');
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
      day: 'numeric'
    });
  };

  if (loading) {
    return (
      <div className="loyalty-partners-page">
        <div className="loading-state">
          <Icons.loading size={32} />
          <p>Loading loyalty partners...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="loyalty-partners-page">
        <div className="error-state">
          <Icons.error size={32} />
          <p>{error}</p>
          <button onClick={fetchPartners} className="retry-button">Retry</button>
        </div>
      </div>
    );
  }

  return (
    <div className="loyalty-partners-page">
      <div className="page-header">
        <div className="header-content">
          <div className="header-icon">
            <Icons.star size={32} />
          </div>
          <div>
            <h1>GUC Loyalty Partners</h1>
            <p>Discover vendors offering exclusive discounts to GUC community members</p>
          </div>
        </div>
        <div className="partners-count">
          <span>{partners.length} Partner{partners.length !== 1 ? 's' : ''}</span>
        </div>
      </div>

      {partners.length === 0 ? (
        <Card variant="default" padding="lg" className="empty-state-card">
          <div className="empty-state">
            <Icons.star size={64} />
            <h3>No Loyalty Partners Yet</h3>
            <p>There are currently no active loyalty partners. Check back soon!</p>
          </div>
        </Card>
      ) : (
        <div className="partners-grid">
          {partners.map((partner) => (
            <Card key={partner.id} variant="default" padding="lg" className="partner-card">
              <div className="partner-header">
                {partner.vendor?.logo ? (
                  <img 
                    src={partner.vendor.logo} 
                    alt={partner.vendor.companyName || partner.name}
                    className="partner-logo"
                  />
                ) : (
                  <div className="partner-logo-placeholder">
                    <Icons.storefront size={32} />
                  </div>
                )}
                <div className="partner-title-section">
                  <h3 className="partner-name">
                    {partner.vendor?.companyName || partner.name}
                  </h3>
                  {partner.category && (
                    <span className="partner-category">{partner.category}</span>
                  )}
                </div>
              </div>

              <div className="partner-content">
                {partner.description && (
                  <p className="partner-description">{partner.description}</p>
                )}

                <div className="partner-discount-section">
                  <div className="discount-badge">
                    <Icons.star size={20} />
                    <span className="discount-rate">{partner.discountRate}% OFF</span>
                  </div>
                  {partner.promoCode && (
                    <div className="promo-code-section">
                      <span className="promo-label">Promo Code:</span>
                      <span className="promo-code">{partner.promoCode}</span>
                    </div>
                  )}
                </div>

                {partner.termsAndConditions && (
                  <div className="partner-terms">
                    <h4>Terms & Conditions</h4>
                    <p>{partner.termsAndConditions}</p>
                  </div>
                )}

                {partner.website && (
                  <div className="partner-website">
                    <a 
                      href={partner.website} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="website-link"
                    >
                      <Icons.location size={16} />
                      Visit Website
                    </a>
                  </div>
                )}

                <div className="partner-footer">
                  <span className="partner-joined-date">
                    Joined: {formatDate(partner.createdAt)}
                  </span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default LoyaltyPartnersPage;

