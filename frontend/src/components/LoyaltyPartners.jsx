import React, { useState, useEffect } from 'react';
import { Icon, Icons } from '../utils/icons';

const API_ROOT = (import.meta?.env?.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");

const buildAuthHeaders = () => {
  const sessionId = localStorage.getItem("sessionId") || "";
  const headers = {
    "Content-Type": "application/json",
  };

  if (sessionId) {
    headers.Authorization = `Session ${sessionId}`;
    headers["x-session-id"] = sessionId;
    headers["session-id"] = sessionId;
  }

  return headers;
};

const categoryIcons = {
  restaurant: Icons.bazaar, // Using shop icon as placeholder, can be customized
  retail: Icons.bazaar,
  entertainment: Icons.conference,
  services: Icons.workshop,
  travel: Icons.trip,
  fitness: Icons.gym,
  education: Icons.student,
  other: Icons.star
};

const categoryColors = {
  restaurant: { bg: '#FEF3C7', color: '#92400E' },
  retail: { bg: '#DBEAFE', color: '#1E40AF' },
  entertainment: { bg: '#FCE7F3', color: '#9F1239' },
  services: { bg: '#E0E7FF', color: '#3730A3' },
  travel: { bg: '#D1FAE5', color: '#065F46' },
  fitness: { bg: '#FEE2E2', color: '#991B1B' },
  education: { bg: '#EDE9FE', color: '#5B21B6' },
  other: { bg: '#F3F4F6', color: '#374151' }
};

const LoyaltyPartners = ({ compact = false }) => {
  const [partners, setPartners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPartner, setSelectedPartner] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchPartners();
  }, [selectedCategory, searchQuery]);
  const fetchPartners = async () => {
    try {
      setLoading(true);
      setError('');  // clear any old error
  
      const params = new URLSearchParams();
      if (selectedCategory) params.set("category", selectedCategory);
      if (searchQuery) params.set("search", searchQuery);
  
      const url = `${API_ROOT}/api/loyalty/partners${
        params.toString() ? "?" + params.toString() : ""
      }`;
  
      console.log('[LoyaltyPartners] Fetching:', url);
  
      const res = await fetch(url, {
        headers: buildAuthHeaders(),
        credentials: "include",
      });
  
      const data = await res.json();
      console.log('[LoyaltyPartners] Response status:', res.status, 'data:', data);
  
      if (!res.ok) {
        console.error("Failed to fetch loyalty partners:", data);
        setError(data.message || "Failed to load loyalty partners");
        setPartners([]);
        return;
      }
  
      // In case backend returns array directly or { partners: [...] }
      const partnersArray = Array.isArray(data) ? data : (data.partners || []);
      setPartners(partnersArray);
    } catch (err) {
      console.error("Failed to fetch loyalty partners:", err);
      setError("Failed to load loyalty partners");
      setPartners([]);
    } finally {
      setLoading(false);
    }
  };
  

  const PartnerCard = ({ partner }) => {
    const categoryStyle = categoryColors[partner.category] || categoryColors.other;
    
    return (
      <div
        onClick={() => setSelectedPartner(partner)}
        style={{
          background: "#fff",
          border: "2px solid #E5E7EB",
          borderRadius: 16,
          padding: 20,
          cursor: "pointer",
          transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
          boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
          position: "relative",
          overflow: "hidden"
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = "translateY(-6px)";
          e.currentTarget.style.boxShadow = "0 12px 24px rgba(0,0,0,0.15)";
          e.currentTarget.style.borderColor = categoryStyle.color;
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = "translateY(0)";
          e.currentTarget.style.boxShadow = "0 2px 8px rgba(0,0,0,0.05)";
          e.currentTarget.style.borderColor = "#E5E7EB";
        }}
      >
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
          <div style={{ flex: 1 }}>
            <h4 style={{ margin: "0 0 4px 0", fontSize: 16, fontWeight: "700", color: "#111827" }}>
              {partner.name}
            </h4>
            <div style={{
              display: "inline-block",
              padding: "4px 8px",
              borderRadius: 6,
              background: categoryStyle.bg,
              color: categoryStyle.color,
              fontSize: 11,
              fontWeight: "600",
              textTransform: "uppercase"
            }}>
              {categoryIcons[partner.category]} {partner.category}
            </div>
          </div>
        </div>

        {/* Discount Badge */}
        <div style={{
          background: "linear-gradient(135deg, #10B981 0%, #059669 100%)",
          color: "#fff",
          padding: "12px 16px",
          borderRadius: 12,
          marginBottom: 16,
          fontWeight: "800",
          fontSize: 16,
          textAlign: "center",
          boxShadow: "0 4px 12px rgba(16, 185, 129, 0.3)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 8
        }}>
          <Icon name="star" size={18} />{partner.discount}
        </div>

        {/* Description */}
        <p style={{
          margin: "0 0 12px 0",
          fontSize: 13,
          color: "#6B7280",
          lineHeight: 1.5,
          display: "-webkit-box",
          WebkitLineClamp: 2,
          WebkitBoxOrient: "vertical",
          overflow: "hidden"
        }}>
          {partner.description}
        </p>

        {/* Location */}
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "#9CA3AF" }}>
          <Icon name="location" size={14} />
          <span>{partner.location}</span>
        </div>
      </div>
    );
  };

  const PartnerDetailsModal = ({ partner, onClose }) => {
    if (!partner) return null;

    const categoryStyle = categoryColors[partner.category] || categoryColors.other;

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
            width: "min(600px, 92vw)",
            maxHeight: "90vh",
            overflow: "auto",
            boxShadow: "0 20px 60px rgba(0,0,0,0.2)"
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div style={{
            background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
            padding: 24,
            color: "#fff",
            position: "relative"
          }}>
            <button
              onClick={onClose}
              style={{
                position: "absolute",
                top: 16,
                right: 16,
                width: 32,
                height: 32,
                borderRadius: "50%",
                border: "none",
                background: "rgba(255,255,255,0.2)",
                color: "#fff",
                fontSize: 20,
                fontWeight: "bold",
                cursor: "pointer"
              }}
            >
              ×
            </button>
            
            <h3 style={{ margin: "0 0 8px 0", fontSize: 24, fontWeight: "800" }}>
              {partner.name}
            </h3>
            <div style={{
              display: "inline-block",
              padding: "6px 12px",
              borderRadius: 8,
              background: "rgba(255,255,255,0.2)",
              fontSize: 12,
              fontWeight: "600",
              textTransform: "uppercase"
            }}>
              {(() => {
                const CategoryIcon = categoryIcons[partner.category] || categoryIcons.other;
                return typeof CategoryIcon === 'function' ? <><CategoryIcon size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} />{partner.category}</> : <>{CategoryIcon} {partner.category}</>;
              })()}
            </div>
          </div>

          {/* Content */}
          <div style={{ padding: 24 }}>
            {/* Discount */}
            <div style={{
              background: "linear-gradient(135deg, #10B981 0%, #059669 100%)",
              color: "#fff",
              padding: "16px 20px",
              borderRadius: 12,
              marginBottom: 24,
              textAlign: "center",
              boxShadow: "0 4px 12px rgba(16, 185, 129, 0.3)"
            }}>
              <div style={{ fontSize: 14, opacity: 0.95, marginBottom: 6, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                <Icon name="star" size={16} />Special Offer
              </div>
              <div style={{ fontSize: 32, fontWeight: "800", letterSpacing: "0.5px" }}>{partner.discount}</div>
            </div>

            {/* Description */}
            <div style={{ marginBottom: 20 }}>
              <h4 style={{ margin: "0 0 8px 0", fontSize: 14, fontWeight: "700", color: "#111827" }}>
                About
              </h4>
              <p style={{ margin: 0, fontSize: 14, color: "#6B7280", lineHeight: 1.6 }}>
                {partner.description}
              </p>
            </div>
            {/* Promo Code */}
{partner.promoCode && (
  <div style={{ marginBottom: 20 }}>
    <h4
      style={{
        margin: "0 0 8px 0",
        fontSize: 14,
        fontWeight: "700",
        color: "#111827",
      }}
    >
      <Icon name="ticket" size={16} style={{ marginRight: 6, verticalAlign: 'middle' }} />Promo Code
    </h4>
    <div
      style={{
        display: "inline-block",
        padding: "8px 16px",
        borderRadius: 999,
        background: "#EEF2FF",
        color: "#4F46E5",
        fontWeight: "700",
        letterSpacing: 2,
      }}
    >
      {partner.promoCode}
    </div>
  </div>
)}


            {/* Location */}
            <div style={{ marginBottom: 20 }}>
              <h4 style={{ margin: "0 0 8px 0", fontSize: 14, fontWeight: "700", color: "#111827" }}>
                <Icon name="location" size={16} style={{ marginRight: 6, verticalAlign: 'middle' }} />Location
              </h4>
              <p style={{ margin: 0, fontSize: 14, color: "#6B7280" }}>
                {partner.location}
              </p>
            </div>

            {/* Contact Info */}
            {(partner.contactInfo?.phone || partner.contactInfo?.email || partner.contactInfo?.website) && (
              <div style={{ marginBottom: 20 }}>
                <h4 style={{ margin: "0 0 8px 0", fontSize: 14, fontWeight: "700", color: "#111827" }}>
                  📞 Contact Information
                </h4>
                <div style={{ display: "grid", gap: 8 }}>
                  {partner.contactInfo.phone && (
                    <div style={{ fontSize: 14, color: "#6B7280" }}>
                      Phone: {partner.contactInfo.phone}
                    </div>
                  )}
                  {partner.contactInfo.email && (
                    <div style={{ fontSize: 14, color: "#6B7280" }}>
                      Email: {partner.contactInfo.email}
                    </div>
                  )}
                  {partner.contactInfo.website && (
                    <a
                      href={partner.contactInfo.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontSize: 14, color: "#667eea", textDecoration: "none" }}
                    >
                      🌐 Visit Website
                    </a>
                  )}
                </div>
              </div>
            )}

            {/* Terms */}
            {partner.terms && (
              <div style={{ marginBottom: 20 }}>
                <h4 style={{ margin: "0 0 8px 0", fontSize: 14, fontWeight: "700", color: "#111827" }}>
                  📋 Terms & Conditions
                </h4>
                <p style={{ margin: 0, fontSize: 13, color: "#6B7280", lineHeight: 1.6 }}>
                  {partner.terms}
                </p>
              </div>
            )}

            {/* Validity */}
            {partner.validUntil && (
              <div style={{
                background: "#FFFBEB",
                border: "1px solid #FCD34D",
                borderRadius: 8,
                padding: 12,
                fontSize: 13,
                color: "#92400E"
              }}>
                ⏰ Valid until: {new Date(partner.validUntil).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  if (compact) {
    return (
      <div style={{
        background: "#fff",
        border: "1px solid #E5E7EB",
        borderRadius: 12,
        padding: 16
      }}>
        <h4 style={{ margin: "0 0 12px 0", fontSize: 14, fontWeight: "700", color: "#111827" }}>
          🎁 Loyalty Partners
        </h4>
        {loading ? (
          <div style={{ textAlign: "center", padding: 20, color: "#9CA3AF" }}>Loading...</div>
        ) : partners.length > 0 ? (
          <div style={{ fontSize: 13, color: "#6B7280" }}>
            {partners.length} partner{partners.length !== 1 ? 's' : ''} available
          </div>
        ) : (
          <div style={{ fontSize: 13, color: "#9CA3AF" }}>No partners yet</div>
        )}
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ margin: "0 0 8px 0", fontSize: 28, fontWeight: "800", color: "#111827" }}>
          <Icon name="star" size={28} style={{ marginRight: 8, verticalAlign: 'middle' }} />GUC Loyalty Program
        </h2>
        <p style={{ margin: 0, fontSize: 16, color: "#6B7280" }}>
          Exclusive discounts and offers for GUC community
        </p>
      </div>

      {/* Filters */}
      <div style={{
        background: "#fff",
        border: "1px solid #E5E7EB",
        borderRadius: 12,
        padding: 20,
        marginBottom: 24
      }}>
        <div style={{ display: "grid", gap: 16 }}>
          {/* Search */}
          <div style={{ position: "relative" }}>
            <Icon name="search" size={18} style={{ position: "absolute", left: 16, top: "50%", transform: "translateY(-50%)", color: "#9CA3AF" }} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search partners..."
              style={{
                width: "100%",
                padding: "12px 16px 12px 44px",
                borderRadius: 10,
                border: "2px solid #D1D5DB",
                fontSize: "14px",
                transition: "all 0.2s"
              }}
              onFocus={(e) => {
                e.target.style.borderColor = "#667eea";
                e.target.style.boxShadow = "0 0 0 3px rgba(102, 126, 234, 0.1)";
              }}
              onBlur={(e) => {
                e.target.style.borderColor = "#D1D5DB";
                e.target.style.boxShadow = "none";
              }}
            />
          </div>

          {/* Category Filter */}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              onClick={() => setSelectedCategory('')}
              style={{
                padding: "8px 16px",
                borderRadius: 8,
                border: "1px solid",
                background: selectedCategory === '' ? "#667eea" : "#fff",
                color: selectedCategory === '' ? "#fff" : "#374151",
                borderColor: selectedCategory === '' ? "#667eea" : "#D1D5DB",
                fontSize: 13,
                fontWeight: "600",
                cursor: "pointer"
              }}
            >
              All
            </button>
            {Object.keys(categoryIcons).map((category) => (
              <button
                key={category}
                onClick={() => setSelectedCategory(category)}
                style={{
                  padding: "8px 16px",
                  borderRadius: 8,
                  border: "1px solid",
                  background: selectedCategory === category ? "#667eea" : "#fff",
                  color: selectedCategory === category ? "#fff" : "#374151",
                  borderColor: selectedCategory === category ? "#667eea" : "#D1D5DB",
                  fontSize: 13,
                  fontWeight: "600",
                  cursor: "pointer"
                }}
              >
                {categoryIcons[category]} {category}
              </button>
            ))}
          </div>
        </div>
      </div>
      {error && (
  <div
    style={{
      marginBottom: 16,
      padding: 12,
      borderRadius: 8,
      background: "#FEF2F2",
      color: "#B91C1C",
      fontSize: 14,
      fontWeight: "500",
    }}
  >
    {error}
  </div>
)}


      {/* Partners Grid */}
      {loading ? (
        <div style={{ textAlign: "center", padding: 60, color: "#9CA3AF" }}>
          <div style={{
            width: 48,
            height: 48,
            border: "4px solid #F3F4F6",
            borderTop: "4px solid #667eea",
            borderRadius: "50%",
            animation: "spin 1s linear infinite",
            margin: "0 auto 16px auto"
          }}></div>
          Loading partners...
        </div>
      ) : partners.length > 0 ? (
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
          gap: 20
        }}>
          {partners.map((partner) => (
            <PartnerCard key={partner._id} partner={partner} />
          ))}
        </div>
      ) : (
        <div style={{
          textAlign: "center",
          padding: 60,
          background: "#fff",
          borderRadius: 16,
          border: "1px solid #E5E7EB"
        }}>
          <div style={{ fontSize: 60, marginBottom: 16 }}>🎁</div>
          <h3 style={{ margin: "0 0 8px 0", fontSize: 20, fontWeight: "700", color: "#374151" }}>
            No partners found
          </h3>
          <p style={{ margin: 0, color: "#9CA3AF" }}>
            {searchQuery || selectedCategory
              ? "Try adjusting your filters"
              : "Check back soon for exclusive offers!"}
          </p>
        </div>
      )}

      {/* Partner Details Modal */}
      <PartnerDetailsModal
        partner={selectedPartner}
        onClose={() => setSelectedPartner(null)}
      />

      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default LoyaltyPartners;
