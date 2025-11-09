import React from 'react';
import { useNavigate } from 'react-router-dom';
import LoyaltyPartners from '../components/LoyaltyPartners';

export default function LoyaltyPartnersPage() {
  const navigate = useNavigate();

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
            onClick={() => navigate(-1)}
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
          >
            ← Back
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
              🎁 GUC Loyalty Partners
            </h1>
            <p style={{ 
              margin: 0, 
              fontSize: "18px", 
              color: "#6B7280",
              fontWeight: "500"
            }}>
              Exclusive discounts and offers for GUC community
            </p>
          </div>
        </div>

        {/* Loyalty Partners Component */}
        <LoyaltyPartners compact={false} />
      </div>
    </div>
  );
}
