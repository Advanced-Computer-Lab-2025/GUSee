import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import PaymentModal from "../components/PaymentModal";
import { adminAPI } from "../services/api";

/** ================== CONFIG ================== **/
const API_ROOT = (import.meta?.env?.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");
const UPCOMING_URL  = `${API_ROOT}/api/secure/events/upcoming`;
const FILTER_URL    = `${API_ROOT}/api/secure/events/filter`;
const MY_REGS_MINE  = `${API_ROOT}/api/secure/registrations/mine`;
const REG_URL       = `${API_ROOT}/api/secure/registrations`;
const FAVORITES_URL = `${API_ROOT}/api/secure/events/favorites`;

/** ================== HELPERS ================== **/
const sessionId = localStorage.getItem("sessionId") || (JSON.parse(localStorage.getItem("userData") || "{}")?.sessionId ?? "");

const authHeaders = sessionId ? {
  "Content-Type": "application/json",
  Authorization: `Session ${sessionId}`,
  "x-session-id": sessionId,
  "session-id": sessionId,
} : { "Content-Type": "application/json" };

const makeUrl = (base, params) => {
  const p = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") p.set(k, v);
  });
  const qs = p.toString();
  return qs ? `${base}?${qs}` : base;
};

const fmt = (s) => (s ? new Date(s).toLocaleString() : "-");
const fmtDate = (s) => (s ? new Date(s).toLocaleDateString() : "-");

function getEventDates(ev) {
  const start = ev.startDate || ev.eventStartDate || ev?.event?.startDate || ev?.event?.eventStartDate;
  const end = ev.endDate || ev.eventEndDate || ev?.event?.endDate || ev?.event?.eventEndDate;
  return { start, end };
}

function isPastEvent(ev) {
  const { start, end } = getEventDates(ev);
  const now = Date.now();
  const tEnd = end ? new Date(end).getTime() : undefined;
  const tStart = start ? new Date(start).getTime() : undefined;
  const pivot = (tEnd ?? tStart);
  return pivot ? pivot < now : false;
}

async function handleResponse(res) {
  if (res.status === 204) return null;
  const ct = res.headers.get("content-type") || "";
  const isJson = ct.includes("application/json");
  if (!res.ok) {
    const errPayload = isJson ? await res.json().catch(() => ({})) : { message: await res.text() };
    throw new Error(errPayload?.message || `HTTP ${res.status}`);
  }
  return isJson ? res.json() : res.text();
}

/** ================== API ================== **/
async function postRegistration({ kind, eventId, fullName, email, schoolId, eventName }) {
  console.log('📤 Sending registration request:', { kind, eventId, fullName, email, schoolId, eventName });
  
  const res = await fetch(REG_URL, {
    method: "POST",
    headers: { ...authHeaders, "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ kind, eventId, fullName, email, schoolId, eventName }),
  });
  
  const result = await handleResponse(res);
  console.log('📄 Raw registration response:', result);
  return result;
}

async function deleteRegistration(id) {
  const res = await fetch(`${REG_URL}/${id}`, {
    method: "DELETE",
    headers: authHeaders,
    credentials: "include",
  });
  return handleResponse(res);
}

// New APIs for ratings and comments
async function rateEvent(eventType, eventId, rating, comment = "") {
  const res = await fetch(`${API_ROOT}/api/secure/events/${eventType}/${eventId}/rate`, {
    method: "POST",
    headers: { ...authHeaders, "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ rating, comment }),
  });
  return handleResponse(res);
}

async function commentOnEvent(eventType, eventId, comment) {
  const res = await fetch(`${API_ROOT}/api/secure/events/${eventType}/${eventId}/comment`, {
    method: "POST",
    headers: { ...authHeaders, "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ comment }),
  });
  return handleResponse(res);
}

async function getUserRating(eventType, eventId) {
  const res = await fetch(`${API_ROOT}/api/secure/events/${eventType}/${eventId}/my-rating`, {
    method: "GET",
    headers: authHeaders,
    credentials: "include",
  });
  return handleResponse(res);
}

async function getEventReviews(eventType, eventId) {
  const res = await fetch(`${API_ROOT}/api/secure/events/${eventType}/${eventId}/reviews`, {
    method: "GET",
    headers: authHeaders,
    credentials: "include",
  });
  return handleResponse(res);
}

async function markAttendance(eventType, eventId) {
const res = await fetch(`${API_ROOT}/api/secure/events/${eventType}/${eventId}/attend`, {
    method: "POST",
    headers: { ...authHeaders, "Content-Type": "application/json" },
    credentials: "include",
  });
  return handleResponse(res);
}

// Favorites APIs
async function addToFavorites(eventType, eventId) {
  const res = await fetch(`${API_ROOT}/api/secure/events/${eventType}/${eventId}/favorite`, {
    method: "POST",
    headers: authHeaders
  });
  return handleResponse(res);
}

async function removeFromFavorites(eventType, eventId) {
  const res = await fetch(`${API_ROOT}/api/secure/events/${eventType}/${eventId}/favorite`, {
    method: "DELETE",
    headers: authHeaders
  });
  return handleResponse(res);
}

async function getFavorites() {
  const res = await fetch(FAVORITES_URL, {
    method: "GET",
    headers: authHeaders
  });
  return handleResponse(res);
}

async function checkFavorite(eventType, eventId) {
  const res = await fetch(`${API_ROOT}/api/secure/events/${eventType}/${eventId}/favorite/check`, {
    method: "GET",
    headers: authHeaders
  });
  return handleResponse(res);
}

/** ================== UI COMPONENTS ================== **/
function Modal({ open, onClose, children, size = "md" }) {
  if (!open) return null;
  
  const sizes = {
    sm: "min(400px, 92vw)",
    md: "min(520px, 92vw)",
    lg: "min(800px, 92vw)",
    xl: "min(1000px, 92vw)"
  };

  return (
    <div 
      style={{
        position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)",
        display: "grid", placeItems: "center", zIndex: 1000,
        padding: 16,
        backdropFilter: "blur(4px)"
      }}
      onClick={onClose}
    >
      <div 
        style={{
          background: "#fff", borderRadius: 16, width: sizes[size],
          padding: 24, boxShadow: "0 20px 60px rgba(0,0,0,0.2)",
          maxHeight: "90vh",
          overflow: "auto",
          position: "relative"
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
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
            background: "#F3F4F6",
            color: "#6B7280",
            fontSize: 20,
            fontWeight: "bold",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transition: "all 0.2s",
            zIndex: 10
          }}
          onMouseEnter={(e) => {
            e.target.style.background = "#E5E7EB";
            e.target.style.color = "#374151";
          }}
          onMouseLeave={(e) => {
            e.target.style.background = "#F3F4F6";
            e.target.style.color = "#6B7280";
          }}
          aria-label="Close modal"
        >
          ×
        </button>
        {children}
      </div>
    </div>
  );
}

const RatingStars = ({ rating, onRate, interactive = false, size = 20, showLabel = false }) => {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ display: 'flex', gap: 2 }}>
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => interactive && onRate(star)}
            style={{
              background: 'none',
              border: 'none',
              cursor: interactive ? 'pointer' : 'default',
              fontSize: `${size}px`,
              color: star <= rating ? '#FFD700' : '#E5E7EB',
              padding: 0,
              transition: 'transform 0.2s',
              ...(interactive && {
                ':hover': {
                  transform: 'scale(1.2)'
                }
              })
            }}
            onMouseEnter={(e) => interactive && (e.target.style.transform = 'scale(1.2)')}
            onMouseLeave={(e) => interactive && (e.target.style.transform = 'scale(1)')}
          >
            ★
          </button>
        ))}
      </div>
      {showLabel && rating > 0 && (
        <span style={{ fontSize: 14, color: '#6B7280', fontWeight: 600 }}>
          {rating.toFixed(1)}
        </span>
      )}
    </div>
  );
};

const EventTypeBadge = ({ type }) => {
  const typeConfig = {
    bazaar: { label: "Bazaar", color: "#8B5CF6", bg: "#EDE9FE" },
    trip: { label: "Trip", color: "#F59E0B", bg: "#FEF3C7" },
    conference: { label: "Conference", color: "#3B82F6", bg: "#DBEAFE" },
    workshop: { label: "Workshop", color: "#10B981", bg: "#DCFCE7" },
    gymSession: { label: "Gym Session", color: "#EF4444", bg: "#FEE2E2" }
  };

  const config = typeConfig[type] || { label: type, color: "#6B7280", bg: "#F3F4F6" };

  return (
    <div style={{
      background: config.bg,
      color: config.color,
      padding: "6px 12px",
      borderRadius: 20,
      fontSize: 12,
      fontWeight: 600,
      textTransform: "uppercase",
      letterSpacing: "0.5px"
    }}>
      {config.label}
    </div>
  );
};

const EventCard = ({ ev, onRegisterClick, onUnregisterClick, isMine, onViewRatings, onRateEvent, onAddComment, onToggleFavorite, isFavorited }) => {
  // 🔍 ADDED: DEBUG EVENT DATA
  console.log('🎯 EventCard received:', {
    name: ev.name,
    rawKind: ev.kind,
    rawType: ev.type,
    isMine: isMine,
    allKeys: Object.keys(ev)
  });
  
  // 🔍 MODIFIED: Better kind detection
  const k = (isMine ? (ev.kind || ev.type) : (ev.kind || ev.type || 'unknown')).toLowerCase();
  
  console.log('🔍 Computed event type:', {
    name: ev.name,
    finalType: k,
    source: {
      kind: ev.kind,
      type: ev.type
    }
  });

  const name = isMine ? (ev.eventName || "Untitled") : (ev.name || ev.eventName || "Untitled");
  
  const { start, end } = getEventDates(ev);
  const isUpcoming = start && new Date(start) > new Date();
  const isPast = isPastEvent(ev);

  const regOn = ev.createdAt || ev.registrationDate;
  const status = ev.status;
  const rFull = ev.fullName;
  const rEmail = ev.email;
  const rId = ev.schoolId;

  const vendors = ev.vendors || ev.eventVendors || ev?.event?.vendors || [];
  
  // Check if user can rate (event has ended)
  const canRate = isPast && !isMine;

  return (
    <div style={{
      background: "#fff",
      border: "1px solid #E5E7EB",
      borderRadius: 16,
      overflow: "hidden",
      display: "flex",
      flexDirection: "column",
      transition: "all 0.3s ease",
      boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
      ':hover': {
        transform: "translateY(-4px)",
        boxShadow: "0 20px 40px rgba(0,0,0,0.1)"
      }
    }}>
      {/* Header with gradient */}
      <div style={{
        height: 140,
        background: `linear-gradient(135deg, ${getEventGradient(k)}, ${getEventGradient(k, true)})`,
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "space-between",
        padding: 16,
        position: 'relative',
        overflow: 'hidden'
      }}>
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'linear-gradient(45deg, rgba(255,255,255,0.1) 0%, rgba(255,255,255,0) 100%)'
        }}></div>
        
        <EventTypeBadge type={k} />
        
        {/* Rating Badge */}
        {ev.averageRating > 0 && (
          <div style={{
            background: 'rgba(255,255,255,0.95)',
            padding: '6px 10px',
            borderRadius: 12,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            backdropFilter: 'blur(10px)',
            boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
          }}>
            <RatingStars rating={ev.averageRating} size={14} />
            <span style={{ color: '#111827', fontWeight: 'bold', fontSize: 12 }}>
              {ev.averageRating.toFixed(1)}
            </span>
          </div>
        )}
      </div>

      {/* Content */}
      <div style={{ padding: 20, display: "grid", gap: 12, flex: 1 }}>
        {/* Title and Status */}
        <div>
          <h3 style={{ 
            margin: "0 0 8px 0", 
            fontSize: 18, 
            fontWeight: 700,
            color: "#111827",
            lineHeight: 1.3
          }}>
            {name}
          </h3>
          
          {/* Status Indicators */}
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            {isPast && (
              <span style={{
                padding: "4px 8px",
                background: "#FEF3F2",
                color: "#DC2626",
                borderRadius: 6,
                fontSize: 11,
                fontWeight: 600
              }}>
                Past Event
              </span>
            )}
            {isUpcoming && (
              <span style={{
                padding: "4px 8px",
                background: "#F0F9FF",
                color: "#0369A1",
                borderRadius: 6,
                fontSize: 11,
                fontWeight: 600
              }}>
                Upcoming
              </span>
            )}
          </div>
        </div>

        {/* Event Details */}
        {!isMine && (
          <div style={{ display: "grid", gap: 8 }}>
            {ev.location && (
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ color: "#6B7280", minWidth: 80 }}>📍 Location</span>
                <span style={{ color: "#374151", fontWeight: 500 }}>{ev.location}</span>
              </div>
            )}
            
            {start && (
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ color: "#6B7280", minWidth: 80 }}>📅 Starts</span>
                <span style={{ color: "#374151", fontWeight: 500 }}>{fmt(start)}</span>
              </div>
            )}
            
            {ev.registrationDeadline && (
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ color: "#6B7280", minWidth: 80 }}>⏰ Register by</span>
                <span style={{ color: "#374151", fontWeight: 500 }}>{fmt(ev.registrationDeadline)}</span>
              </div>
            )}
            
            {ev.capacity != null && (
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ color: "#6B7280", minWidth: 80 }}>👥 Capacity</span>
                <span style={{ color: "#374151", fontWeight: 500 }}>{ev.capacity} people</span>
              </div>
            )}
            
            {ev.price != null && (
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ color: "#6B7280", minWidth: 80 }}>💰 Price</span>
                <span style={{ color: "#374151", fontWeight: 500 }}>${ev.price}</span>
              </div>
            )}
            
            {Array.isArray(ev.professors) && ev.professors.length > 0 && (
              <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                <span style={{ color: "#6B7280", minWidth: 80 }}>👨‍🏫 Professors</span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                  {ev.professors.map((p, i) => (
                    <span key={i} style={{
                      padding: "4px 8px",
                      background: "#F3F4F6",
                      color: "#374151",
                      borderRadius: 6,
                      fontSize: 12,
                      fontWeight: 500
                    }}>
                      {p}
                    </span>
                  ))}
                </div>
              </div>
            )}
            
            {ev.description && (
              <div style={{ 
                color: "#6B7280", 
                fontSize: 14, 
                lineHeight: 1.5,
                marginTop: 4
              }}>
                {ev.description}
              </div>
            )}
            
            {/* Vendor List for Bazaars - Only Company Names */}
            {k === 'bazaar' && (ev.vendors || ev.vendorCount > 0) && (
              <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #E5E7EB' }}>
                <div style={{ fontSize: 13, color: '#6B7280', marginBottom: 8 }}>
                  🏪 <strong>Participating Vendors:</strong> {ev.vendorCount || ev.vendors?.length || 0}
                </div>
                {ev.vendors && Array.isArray(ev.vendors) && ev.vendors.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {ev.vendors.map((vendor, idx) => {
                      const companyName = vendor.companyName || vendor.name || 'Unknown Vendor';
                      return (
                        <span key={vendor._id || idx} style={{
                          padding: '6px 12px',
                          background: '#F3F4F6',
                          borderRadius: 6,
                          fontSize: 13,
                          color: '#374151',
                          fontWeight: 500
                        }}>
                          {companyName}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* My Registration Details */}
        {isMine && (
          <div style={{ display: "grid", gap: 10 }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <span style={{ 
                padding: "6px 12px", 
                background: "#F3F4F6", 
                color: "#374151",
                borderRadius: 8, 
                fontSize: 12,
                fontWeight: 500
              }}>
                Type: {k || "-"}
              </span>
              {status && (
                <span style={{ 
                  padding: "6px 12px", 
                  background: getStatusColor(status).bg,
                  color: getStatusColor(status).color,
                  borderRadius: 8, 
                  fontSize: 12,
                  fontWeight: 500
                }}>
                  Status: {status}
                </span>
              )}
            </div>
            
            {(rFull || rEmail || rId) && (
              <div style={{ 
                background: "#F9FAFB", 
                padding: 12, 
                borderRadius: 8,
                border: "1px solid #E5E7EB"
              }}>
                {rFull && <div style={{ marginBottom: 4 }}><strong>Name:</strong> {rFull}</div>}
                {rEmail && <div style={{ marginBottom: 4 }}><strong>Email:</strong> {rEmail}</div>}
                {rId && <div><strong>ID:</strong> {rId}</div>}
              </div>
            )}
          </div>
        )}

        {/* Ratings and Comments Summary */}
        {!isMine && (ev.totalRatings > 0 || ev.totalComments > 0 || canRate) && (
          <div style={{ 
            padding: '12px 0', 
            borderTop: '1px solid #F3F4F6',
            marginTop: 'auto'
          }}>
            {/* Ratings */}
            {ev.totalRatings > 0 && (
              <div style={{ 
                display: 'flex', 
                justifyContent: 'space-between', 
                alignItems: 'center',
                marginBottom: ev.totalComments > 0 ? 8 : 0
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <RatingStars rating={ev.averageRating} size={16} />
                  <span style={{ fontSize: 13, color: '#6B7280' }}>
                    {ev.averageRating.toFixed(1)} ({ev.totalRatings} {ev.totalRatings === 1 ? 'rating' : 'ratings'})
                  </span>
                </div>
              </div>
            )}
            
            {/* Comments Count */}
            {ev.totalComments > 0 && (
              <div style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: 6,
                fontSize: 13,
                color: '#6B7280',
                marginBottom: 8
              }}>
                <span>💬</span>
                <span>{ev.totalComments} {ev.totalComments === 1 ? 'comment' : 'comments'}</span>
              </div>
            )}
            
            {/* Action Buttons */}
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <button
                onClick={() => onViewRatings?.(ev)}
                style={{
                  flex: 1,
                  padding: "8px 12px",
                  borderRadius: 8,
                  border: "1px solid #D1D5DB",
                  background: "transparent",
                  fontSize: 13,
                  fontWeight: 500,
                  color: "#374151",
                  cursor: "pointer",
                  transition: "all 0.2s"
                }}
                onMouseEnter={(e) => {
                  e.target.style.background = "#F9FAFB";
                  e.target.style.borderColor = "#9CA3AF";
                }}
                onMouseLeave={(e) => {
                  e.target.style.background = "transparent";
                  e.target.style.borderColor = "#D1D5DB";
                }}
              >
                📊 View All
              </button>
              
              {canRate && (
                <>
                  <button
                    onClick={() => onRateEvent?.(ev)}
                    style={{
                      flex: 1,
                      padding: "8px 12px",
                      borderRadius: 8,
                      border: "1px solid #FCD34D",
                      background: "#FFFBEB",
                      fontSize: 13,
                      fontWeight: 500,
                      color: "#92400E",
                      cursor: "pointer",
                      transition: "all 0.2s"
                    }}
                    onMouseEnter={(e) => {
                      e.target.style.background = "#FEF3C7";
                      e.target.style.borderColor = "#FBBF24";
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.background = "#FFFBEB";
                      e.target.style.borderColor = "#FCD34D";
                    }}
                  >
                    ⭐ Rate
                  </button>
                  
                  <button
                    onClick={() => onAddComment?.(ev)}
                    style={{
                      flex: 1,
                      padding: "8px 12px",
                      borderRadius: 8,
                      border: "1px solid #93C5FD",
                      background: "#EFF6FF",
                      fontSize: 13,
                      fontWeight: 500,
                      color: "#1E40AF",
                      cursor: "pointer",
                      transition: "all 0.2s"
                    }}
                    onMouseEnter={(e) => {
                      e.target.style.background = "#DBEAFE";
                      e.target.style.borderColor = "#60A5FA";
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.background = "#EFF6FF";
                      e.target.style.borderColor = "#93C5FD";
                    }}
                  >
                    💬 Comment
                  </button>
                </>
              )}
              
              {/* Favorite Button - Always visible */}
              <button
                onClick={() => onToggleFavorite?.(ev)}
                style={{
                  flex: 1,
                  padding: "8px 12px",
                  borderRadius: 8,
                  border: isFavorited ? "1px solid #F87171" : "1px solid #FCA5A5",
                  background: isFavorited ? "#FEE2E2" : "#FEF2F2",
                  fontSize: 13,
                  fontWeight: 500,
                  color: isFavorited ? "#DC2626" : "#EF4444",
                  cursor: "pointer",
                  transition: "all 0.2s"
                }}
                onMouseEnter={(e) => {
                  e.target.style.background = isFavorited ? "#FECACA" : "#FEE2E2";
                  e.target.style.borderColor = "#F87171";
                }}
                onMouseLeave={(e) => {
                  e.target.style.background = isFavorited ? "#FEE2E2" : "#FEF2F2";
                  e.target.style.borderColor = isFavorited ? "#F87171" : "#FCA5A5";
                }}
              >
                {isFavorited ? "❤️ Favorited" : "🤍 Favorite"}
              </button>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div style={{ marginTop: 'auto' }}>
          {isMine ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {/* Status and cancellation info */}
              <div style={{ 
                display: "flex", 
                justifyContent: "space-between", 
                alignItems: "center",
                fontSize: 12,
                color: "#6B7280"
              }}>
                <span>Status: <strong>{status}</strong></span>
                {status === 'completed' && ev.cancellationEligible && (
                  <span style={{ color: "#10B981", fontWeight: 600 }}>
                    ✅ Eligible for refund
                  </span>
                )}
              </div>
              
              <button
                onClick={() => onUnregisterClick?.(ev)}
                disabled={!ev.canCancel}
                style={{
                  width: "100%",
                  padding: "12px 16px",
                  borderRadius: 10,
                  border: "1px solid",
                  background: ev.canCancel ? "#FEF2F2" : "#F3F4F6",
                  color: ev.canCancel ? "#DC2626" : "#9CA3AF",
                  borderColor: ev.canCancel ? "#FECACA" : "#E5E7EB",
                  fontWeight: 600,
                  fontSize: 14,
                  cursor: ev.canCancel ? "pointer" : "not-allowed",
                  transition: "all 0.2s"
                }}
                onMouseEnter={(e) => {
                  if (ev.canCancel) {
                    e.target.style.background = "#FEE2E2";
                    e.target.style.borderColor = "#FCA5A5";
                  }
                }}
                onMouseLeave={(e) => {
                  if (ev.canCancel) {
                    e.target.style.background = "#FEF2F2";
                    e.target.style.borderColor = "#FECACA";
                  }
                }}
              >
                {ev.canCancel ? "❌ Cancel Registration" : "Cancellation Not Available"}
              </button>
              
              {/* Refund information */}
              {status === 'cancelled' && ev.refundAmount > 0 && (
                <div style={{
                  padding: "8px 12px",
                  background: "#DCFCE7",
                  border: "1px solid #BBF7D0",
                  borderRadius: 8,
                  fontSize: 12,
                  color: "#166534",
                  textAlign: "center"
                }}>
                  💰 Refunded: ${ev.refundAmount} to wallet
                </div>
              )}
            </div>
          ) : (
            ["workshop", "trip"].includes(k) && (
              <button
                onClick={() => onRegisterClick?.(ev)}
                style={{
                  width: "100%",
                  padding: "12px 16px",
                  borderRadius: 10,
                  border: "none",
                  background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                  color: "#fff",
                  fontWeight: 600,
                  fontSize: 14,
                  cursor: "pointer",
                  transition: "all 0.3s ease",
                  boxShadow: "0 4px 12px rgba(102, 126, 234, 0.3)"
                }}
                onMouseEnter={(e) => {
                  e.target.style.transform = "translateY(-2px)";
                  e.target.style.boxShadow = "0 8px 20px rgba(102, 126, 234, 0.4)";
                }}
                onMouseLeave={(e) => {
                  e.target.style.transform = "translateY(0)";
                  e.target.style.boxShadow = "0 4px 12px rgba(102, 126, 234, 0.3)";
                }}
              >
                Register Now
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
};

// Helper functions
function getEventGradient(type, isLight = false) {
  const gradients = {
    bazaar: isLight ? "#C4B5FD" : "#8B5CF6",
    trip: isLight ? "#FCD34D" : "#F59E0B",
    conference: isLight ? "#93C5FD" : "#3B82F6",
    workshop: isLight ? "#6EE7B7" : "#10B981",
    gymSession: isLight ? "#FCA5A5" : "#EF4444"
  };
  return gradients[type] || (isLight ? "#D1D5DB" : "#6B7280");
}

function getStatusColor(status) {
  const colors = {
    active: { bg: "#DCFCE7", color: "#166534" },
    pending: { bg: "#FEF3C7", color: "#92400E" },
    approved: { bg: "#DBEAFE", color: "#1E40AF" },
    completed: { bg: "#E5E7EB", color: "#374151" },
    cancelled: { bg: "#FEE2E2", color: "#991B1B" }
  };
  return colors[status] || { bg: "#F3F4F6", color: "#6B7280" };
}

/** ================== MAIN PAGE COMPONENT ================== **/
export default function EventsExplorePage() {
  const navigate = useNavigate();
  
  // Filter states
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [prof, setProf] = useState("");
  const [location, setLocation] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [minRating, setMinRating] = useState("");
  const [sortBy, setSortBy] = useState("startDate");
  const [sortOrder, setSortOrder] = useState("asc");
  
  // Pagination
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(12);

  // View mode
  const [mode, setMode] = useState("all"); // "all", "mine", "favorites"
  const [regWhen, setRegWhen] = useState("all");
  const [favorites, setFavorites] = useState(new Set());
  const [favoritesLoading, setFavoritesLoading] = useState(false);

  // Modals
  const [regOpen, setRegOpen] = useState(false);
  const [reviewsOpen, setReviewsOpen] = useState(false);
  const [rateOpen, setRateOpen] = useState(false);
  const [commentOpen, setCommentOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentEvent, setPaymentEvent] = useState(null);
  
  // States
  const [regErr, setRegErr] = useState("");
  const [regLoading, setRegLoading] = useState(false);
  const [regEvent, setRegEvent] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [eventReviews, setEventReviews] = useState(null);
  const [userRating, setUserRating] = useState(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [ratingLoading, setRatingLoading] = useState(false);
  const [commentLoading, setCommentLoading] = useState(false);
  const [newComment, setNewComment] = useState("");
  
  const [form, setForm] = useState({ fullName: "", email: "", schoolId: "" });

  // Data states
  const [data, setData] = useState({ count: 0, page: 1, limit: 12, results: [] });
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  // Refs for debouncing
  const qRef = useRef(q);
  const reqSeq = useRef(0);
  useEffect(() => { qRef.current = q; }, [q]);

  const totalPages = useMemo(
    () => Math.max(1, Math.ceil((data?.count || 0) / (data?.limit || limit))),
    [data, limit]
  );

const load = useCallback(async ({ resetPage = false } = {}) => {
  if (resetPage) setPage(1);

  const mySeq = ++reqSeq.current;
  setLoading(true);
  setErr("");

  try {
    let url, params;
    
    if (mode === "mine") {
      // My registrations
      url = MY_REGS_MINE;
    } else if (mode === "favorites") {
      // My favorites
      url = FAVORITES_URL;
    } else {
      // All events with filters
      params = {
        search: q || undefined,
        type: type && type !== "all" ? type : undefined,
        professor: prof || undefined,
        location: location || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        minRating: minRating || undefined,
        sortBy: sortBy || undefined,
        sortOrder: sortOrder || undefined,
        page: resetPage ? 1 : page,
        limit: limit
      };
      url = makeUrl(FILTER_URL, params);
      
      // Enhanced debugging for type filter
      console.log('🔍 FILTER DEBUG:', {
        typeFilterValue: type,
        typeIsEmpty: !type,
        typeInParams: params.type,
        allParams: params,
        finalURL: url
      });
    }

    console.log('🔄 Loading events from:', url);
    const res = await fetch(url, { headers: authHeaders, credentials: "include" });
    
    if (mySeq !== reqSeq.current) return;
    if (res.status === 401) throw new Error("Unauthorized");

    const payload = await handleResponse(res);
    
    // 🔍 ADDED: DEBUG RAW API RESPONSE
    console.log('🔍 RAW API RESPONSE:', payload);
    if (payload.events || payload.results) {
      const events = payload.events || payload.results;
      console.log('📊 EVENT TYPE BREAKDOWN:');
      events.forEach((event, index) => {
        console.log(`Event ${index + 1}:`, {
          name: event.name,
          kind: event.kind, 
          type: event.type,
          _id: event._id,
          isMine: mode === 'mine'
        });
      });
    }
    
    // Normalize response
    let normalized;
    if (mode === "mine") {
      normalized = {
        count: payload.registrations?.length || 0,
        page: 1,
        limit: limit,
        results: payload.registrations || []
      };
      
      // NEW: Filter out cancelled registrations BEFORE checking eligibility
      const activeRegistrations = normalized.results.filter(reg => 
        reg.paymentStatus !== 'cancelled' && reg.paymentStatus !== 'refunded'
      );
      
      // Check cancellation eligibility only for active registrations
      if (activeRegistrations.length > 0) {
        const registrationsWithEligibility = await Promise.all(
          activeRegistrations.map(async (reg) => {
            try {
              const eligibility = await checkCancellationEligibility(reg._id);
              return {
                ...reg,
                canCancel: eligibility.canCancel,
                cancellationEligible: eligibility.eligible,
                refundAmount: eligibility.refundAmount,
                cancellationDeadline: eligibility.cancellationDeadline
              };
            } catch (error) {
              console.error('Error checking cancellation eligibility:', error);
              return {
                ...reg,
                canCancel: false,
                cancellationEligible: false,
                refundAmount: 0
              };
            }
          })
        );
        normalized.results = registrationsWithEligibility;
      } else {
        normalized.results = [];
      }
      
      // Update count to reflect filtered results
      normalized.count = normalized.results.length;
    } else if (mode === "favorites") {
      normalized = {
        count: payload.count || 0,
        page: 1,
        limit: limit,
        results: payload.favorites || []
      };
    } else {
      normalized = {
        count: payload.total || 0,
        page: payload.page || 1,
        limit: payload.limit || limit,
        results: payload.events || payload.results || []
      };
    }

    // 🔍 ADDED: DEBUG NORMALIZED DATA
    console.log('📦 NORMALIZED DATA:', normalized);
    if (normalized.results && normalized.results.length > 0) {
      console.log('🎯 FIRST EVENT DETAILS:', normalized.results[0]);
    }

    // 🔍 ADDED: TEMPORARY FIX - Ensure correct event types
    if (normalized.results && normalized.results.length > 0) {
      normalized.results = normalized.results.map(event => {
        // Force correct type detection
        const eventType = event.kind || event.type || 'unknown';
        console.log(`🔄 Fixing event type: ${event.name}`, {
          before: { kind: event.kind, type: event.type },
          after: eventType
        });
        return {
          ...event,
          kind: eventType,
          type: eventType
        };
      });
    }

    setData(normalized);
    
  } catch (e) {
    if (mySeq !== reqSeq.current) return;
    setErr(e?.message || "Failed to load events");
    setData({ count: 0, page: 1, limit, results: [] });
  } finally {
    if (mySeq === reqSeq.current) setLoading(false);
  }
}, [page, limit, type, mode, q, prof, location, dateFrom, dateTo, minRating, sortBy, sortOrder]);
  // Initial load and reactive loads
  useEffect(() => { load(); }, [load]);

  // Load user's favorites on mount
  useEffect(() => {
    const loadFavorites = async () => {
      try {
        setFavoritesLoading(true);
        const response = await getFavorites();
        const favoriteSet = new Set();
        
        if (response?.favorites) {
          response.favorites.forEach(fav => {
            const key = `${fav.eventType}-${fav.eventId}`;
            favoriteSet.add(key);
          });
        }
        
        setFavorites(favoriteSet);
      } catch (error) {
        console.error('Failed to load favorites:', error);
      } finally {
        setFavoritesLoading(false);
      }
    };

    loadFavorites();
  }, []);
  
  // Debounced filter changes
  useEffect(() => {
    const id = setTimeout(() => load({ resetPage: true }), 500);
    return () => clearTimeout(id);
  }, [q, prof, location, dateFrom, dateTo, minRating, sortBy, sortOrder, mode, type]);

  // Registration handlers - UPDATED
const openRegisterFor = (ev) => {
  console.log('🔍 Register button clicked for event:', ev);
  
  // FIX: Check registration deadline FIRST
  const registrationDeadline = ev.registrationDeadline;
  if (registrationDeadline && new Date(registrationDeadline) < new Date()) {
    alert("❌ Registration deadline has passed. You cannot register for this event.");
    return;
  }
  
  const k = (ev?.kind || ev?.type || "").toLowerCase();
  console.log('📝 Event kind/type:', k);
  
  if (!["workshop", "trip"].includes(k)) {
    console.log('❌ Not a workshop or trip, skipping registration');
    return;
  }

  const eventId = ev._id || ev.id;
  console.log('🆔 Event ID:', eventId);
  
  if (!eventId) {
    alert("Event id missing.");
    return;
  }

 // Create the event data object once
const eventData = {
  kind: k,
  eventId,
  eventName: ev.name || ev.title || ev.eventName || "",
  price: ev.price || 0
};

// Set regEvent for the registration form
setRegEvent(eventData);

// Set paymentEvent as null initially (will be set after registration)
setPaymentEvent(null);

  const ud = JSON.parse(localStorage.getItem("userData") || "{}");
  setForm({
    fullName: `${ud.firstName || ""} ${ud.lastName || ""}`.trim(),
    email: ud.email || "",
    schoolId: ud.studentId || ud.staffId || "",
  });

  setRegErr("");
  setRegOpen(true);
};

// Updated registration submission - FIXED
const submitRegistration = async (e) => {
  e?.preventDefault?.();
  if (!regEvent) return;
  setRegLoading(true);
  setRegErr("");

  try {
    // First, complete the registration
    const res = await postRegistration({
      kind: regEvent.kind,
      eventId: regEvent.eventId,
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      schoolId: form.schoolId.trim(),
      eventName: regEvent.eventName,
    });
    
    console.log('📄 Full registration response:', res);
    
    // Extract registration ID from different possible response structures
    let registrationId;
    if (res?.registration?._id) {
      registrationId = res.registration._id;
    } else if (res?._id) {
      registrationId = res._id;
    } else if (res?.id) {
      registrationId = res.id;
    } else if (res?.data?._id) {
      registrationId = res.data._id;
    }
    
    console.log('✅ Registration successful, ID:', registrationId);
    
    if (!registrationId) {
      throw new Error('Registration ID not found in response');
    }
    
    // Check if payment is required
    const eventPrice = regEvent.price || 0;
    
    if (eventPrice > 0) {
      // Close registration modal and open payment modal
      setRegOpen(false);
      
      // Update payment event with registration ID and full registration data
      setPaymentEvent({
        kind: regEvent.kind,
        eventId: regEvent.eventId,
        eventName: regEvent.eventName,
        price: eventPrice,
        registrationId: registrationId,
        registrationData: res
      });
      
      setPaymentOpen(true);
    } else {
      // Free event - show success and refresh
      const msg = res?.message || "Registered successfully!";
      alert(msg);

      setRegOpen(false);
      setMode("mine");
      setRegWhen("upcoming");
      load({ resetPage: true });
    }
  } catch (error) {
    console.error('❌ Registration error:', error);
    setRegErr(error?.message || "Failed to register");
  } finally {
    setRegLoading(false);
  }
};

// FIXED: Handle payment success - registration already exists, just update status
const handlePaymentSuccess = async (paymentResult) => {
  console.log('💰 Payment success - refund details:', paymentResult);
  
  // Refresh wallet balance
  if (window.fetchWalletBalance) {
    window.fetchWalletBalance();
  }
  
  setPaymentOpen(false);
  alert('Payment successful! You are now registered for the event.');
  setMode("mine");
  load({ resetPage: true });
};

  const handleUnregister = async (reg) => {
  if (!reg?._id) return alert("Missing registration id");

  try {
    // Check cancellation eligibility first
    const eligibility = await checkCancellationEligibility(reg._id);
    
    if (!eligibility.canCancel) {
      alert(`❌ Cannot cancel registration: ${eligibility.reason}`);
      return;
    }

    const confirmMessage = `Cancel registration for ${reg.eventName || reg.name || "this event"}? 
    
You will receive a full refund of $${eligibility.refundAmount} to your wallet.

This action cannot be undone.`;

    if (!window.confirm(confirmMessage)) return;

    // Process cancellation
    const result = await cancelRegistration(reg._id);
    
    alert(`✅ Registration cancelled successfully! 
    
$${result.refund.amount} has been refunded to your wallet.
Your new wallet balance: $${result.refund.newWalletBalance}`);

    // Refresh the data
    load({ resetPage: true });
    
  } catch (e) {
    console.error('Cancellation error:', e);
    alert(e?.message || "Failed to cancel registration");
  }
};

  const handleToggleFavorite = async (event) => {
    const eventId = event._id || event.id;
    const eventType = event.kind || event.type;
    
    if (!eventId || !eventType) {
      console.error('Missing event ID or type:', event);
      return;
    }

    const favoriteKey = `${eventType}-${eventId}`;
    const isFavorited = favorites.has(favoriteKey);

    try {
      if (isFavorited) {
        await removeFromFavorites(eventType, eventId);
        setFavorites(prev => {
          const newSet = new Set(prev);
          newSet.delete(favoriteKey);
          return newSet;
        });
        alert('Removed from favorites!');
      } else {
        await addToFavorites(eventType, eventId);
        setFavorites(prev => new Set(prev).add(favoriteKey));
        alert('Added to favorites!');
      }
    } catch (error) {
      console.error('Failed to toggle favorite:', error);
      alert(error?.message || 'Failed to update favorites');
    }
  };

  const handleViewRatings = async (event) => {
    setSelectedEvent(event);
    setReviewsOpen(true);
    setEventReviews(null);
    
    try {
      const reviews = await getEventReviews(event.kind, event.id);
      setEventReviews(reviews);
    } catch (error) {
      console.error('Failed to load reviews:', error);
      alert('Failed to load reviews');
    }
  };

  const handleRateEvent = async (event) => {
    setSelectedEvent(event);
    setRating(0);
    setComment("");
    setRateOpen(true);
    
    try {
      const userRatingData = await getUserRating(event.kind, event.id);
      setUserRating(userRatingData);
      if (userRatingData.rating) {
        setRating(userRatingData.rating.rating);
        setComment(userRatingData.rating.comment || "");
      }
    } catch (error) {
      console.error('Failed to load user rating:', error);
    }
  };

  const handleAddComment = async (event) => {
    setSelectedEvent(event);
    setNewComment("");
    setCommentOpen(true);
    
    try {
      const userRatingData = await getUserRating(event.kind, event.id);
      setUserRating(userRatingData);
    } catch (error) {
      console.error('Failed to load user data:', error);
    }
  };

  const submitRating = async () => {
    if (!selectedEvent || rating === 0) return;
    
    setRatingLoading(true);
    try {
      await rateEvent(selectedEvent.kind, selectedEvent.id, rating, comment);
      alert('Rating submitted successfully!');
      setRateOpen(false);
      load({ resetPage: true });
    } catch (error) {
      alert(error.message || 'Failed to submit rating');
    } finally {
      setRatingLoading(false);
    }
  };

  const submitComment = async () => {
    if (!selectedEvent || !newComment.trim()) return;
    
    setCommentLoading(true);
    try {
      await commentOnEvent(selectedEvent.kind, selectedEvent.id, newComment.trim());
      alert('Comment added successfully!');
      setCommentOpen(false);
      load({ resetPage: true });
    } catch (error) {
      alert(error.message || 'Failed to add comment');
    } finally {
      setCommentLoading(false);
    }
  };

  const markEventAttendance = async (event) => {
    try {
      await markAttendance(event.kind, event.id);
      alert('Attendance marked successfully! You can now rate and comment on this event.');
      load({ resetPage: true });
    } catch (error) {
      alert(error.message || 'Failed to mark attendance');
    }
  };

  // Check if user is admin
  const isAdmin = useMemo(() => {
    try {
      const userData = JSON.parse(localStorage.getItem("userData") || "{}");
      return userData.role === "admin";
    } catch (error) {
      return false;
    }
  }, []);

 // Cancellation APIs
async function checkCancellationEligibility(registrationId) {
  const res = await fetch(`${API_ROOT}/api/payments/cancellation/eligibility/${registrationId}`, {
    method: "GET",
    headers: authHeaders,
    credentials: "include",
  });
  return handleResponse(res);
}

async function cancelRegistration(registrationId) {
  const res = await fetch(`${API_ROOT}/api/payments/cancel-registration`, {
    method: "POST",
    headers: { ...authHeaders, "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ registrationId }),
  });
  return handleResponse(res);
}

  // Delete a standalone comment (Admin only)
  const handleDeleteComment = async (commentId) => {
    if (!selectedEvent || !isAdmin) return;
    
    if (!confirm('Are you sure you want to delete this comment?')) return;

    try {
      await adminAPI.deleteComment(selectedEvent.kind, selectedEvent.id, commentId);
      alert('Comment deleted successfully!');
      
      // Refresh reviews
      const reviews = await getEventReviews(selectedEvent.kind, selectedEvent.id);
      setEventReviews(reviews);
      
      // Refresh event list
      load({ resetPage: true });
    } catch (error) {
      alert(error.message || 'Failed to delete comment');
    }
  };

  // Delete comment from a rating (Admin only)
  const handleDeleteRatingComment = async (ratingId) => {
    if (!selectedEvent || !isAdmin) return;
    
    if (!confirm('Are you sure you want to delete this comment from the rating?')) return;

    try {
      await adminAPI.deleteRatingComment(selectedEvent.kind, selectedEvent.id, ratingId);
      alert('Comment removed from rating successfully!');
      
      // Refresh reviews
      const reviews = await getEventReviews(selectedEvent.kind, selectedEvent.id);
      setEventReviews(reviews);
      
      // Refresh event list
      load({ resetPage: true });
    } catch (error) {
      alert(error.message || 'Failed to delete comment from rating');
    }
  };

  const clearFilters = () => {
    setQ("");
    setType("");
    setProf("");
    setLocation("");
    setDateFrom("");
    setDateTo("");
    setMinRating("");
    setSortBy("startDate");
    setSortOrder("asc");
    setPage(1);
  };

  const hasActiveFilters = q || type || prof || location || dateFrom || dateTo || minRating || sortBy !== "startDate";

  return (
    <div style={{ 
      minHeight: "100vh", 
      background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
      padding: "20px 0"
    }}>
      <div style={{ 
        maxWidth: 1400, 
        margin: "0 auto", 
        padding: "0 20px",
        display: "grid", 
        gap: 24 
      }}>
        
        {/* Header Section */}
        <div style={{
          background: "rgba(255,255,255,0.95)",
          borderRadius: 20,
          padding: 32,
          backdropFilter: "blur(10px)",
          boxShadow: "0 20px 60px rgba(0,0,0,0.1)",
          border: "1px solid rgba(255,255,255,0.2)"
        }}>
          {/* Back Button */}
          <div style={{ marginBottom: 24 }}>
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
                transition: "all 0.2s",
                boxShadow: "0 2px 8px rgba(0,0,0,0.05)"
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
          </div>

          {/* Main Header */}
          <div style={{ textAlign: "center", marginBottom: 32 }}>
            <h1 style={{ 
              margin: "0 0 12px 0", 
              fontSize: "48px",
              fontWeight: "800",
              background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text"
            }}>
              Events Explorer
            </h1>
            <p style={{ 
              margin: 0, 
              fontSize: "18px", 
              color: "#6B7280",
              fontWeight: "500"
            }}>
              Discover and register for amazing events around campus
            </p>
          </div>

          {/* Mode Toggle */}
          <div style={{ 
            display: "flex", 
            gap: 12, 
            alignItems: "center", 
            justifyContent: "center",
            flexWrap: "wrap",
            marginBottom: 32
          }}>
            <button
              onClick={() => { setMode("all"); setPage(1); }}
              style={{
                padding: "12px 24px",
                borderRadius: 12,
                border: "1px solid",
                background: mode === "all" ? "linear-gradient(135deg, #667eea 0%, #764ba2 100%)" : "#fff",
                color: mode === "all" ? "#fff" : "#374151",
                borderColor: mode === "all" ? "transparent" : "#E5E7EB",
                fontWeight: "600",
                fontSize: "14px",
                cursor: "pointer",
                transition: "all 0.3s ease",
                boxShadow: mode === "all" ? "0 8px 20px rgba(102, 126, 234, 0.3)" : "0 2px 8px rgba(0,0,0,0.05)"
              }}
            >
              🌟 All Events
            </button>
            <button
              onClick={() => { setMode("mine"); setPage(1); }}
              style={{
                padding: "12px 24px",
                borderRadius: 12,
                border: "1px solid",
                background: mode === "mine" ? "linear-gradient(135deg, #667eea 0%, #764ba2 100%)" : "#fff",
                color: mode === "mine" ? "#fff" : "#374151",
                borderColor: mode === "mine" ? "transparent" : "#E5E7EB",
                fontWeight: "600",
                fontSize: "14px",
                cursor: "pointer",
                transition: "all 0.3s ease",
                boxShadow: mode === "mine" ? "0 8px 20px rgba(102, 126, 234, 0.3)" : "0 2px 8px rgba(0,0,0,0.05)"
              }}
            >
              📋 My Registered
            </button>
            <button
              onClick={() => { setMode("favorites"); setPage(1); }}
              style={{
                padding: "12px 24px",
                borderRadius: 12,
                border: "1px solid",
                background: mode === "favorites" ? "linear-gradient(135deg, #667eea 0%, #764ba2 100%)" : "#fff",
                color: mode === "favorites" ? "#fff" : "#374151",
                borderColor: mode === "favorites" ? "transparent" : "#E5E7EB",
                fontWeight: "600",
                fontSize: "14px",
                cursor: "pointer",
                transition: "all 0.3s ease",
                boxShadow: mode === "favorites" ? "0 8px 20px rgba(102, 126, 234, 0.3)" : "0 2px 8px rgba(0,0,0,0.05)"
              }}
            >
              ❤️ My Favorites
            </button>

            {mode === "mine" && (
              <div style={{ display: "flex", gap: 8, marginLeft: 8 }}>
                <select
                  value={regWhen}
                  onChange={(e) => setRegWhen(e.target.value)}
                  style={{ 
                    padding: "12px 16px", 
                    borderRadius: 12, 
                    border: "1px solid #E5E7EB",
                    background: "#fff",
                    fontSize: "14px",
                    fontWeight: "500",
                    color: "#374151",
                    cursor: "pointer"
                  }}
                >
                  <option value="all">All Events</option>
                  <option value="upcoming">Upcoming</option>
                  <option value="past">Past</option>
                </select>
              </div>
            )}
          </div>

          {/* Quick Access Navigation */}
          <div style={{ 
            display: "flex", 
            gap: 12, 
            justifyContent: "center",
            flexWrap: "wrap",
            marginTop: 16,
            paddingTop: 16,
            borderTop: "1px solid #E5E7EB"
          }}>
            <button
              onClick={() => navigate('/wallet')}
              style={{
                padding: "10px 20px",
                borderRadius: 10,
                border: "1px solid #E5E7EB",
                background: "#fff",
                color: "#374151",
                fontWeight: "600",
                fontSize: "14px",
                cursor: "pointer",
                transition: "all 0.2s",
                display: "flex",
                alignItems: "center",
                gap: 8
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
              💰 My Wallet
            </button>
            
            <button
              onClick={() => navigate('/loyalty')}
              style={{
                padding: "10px 20px",
                borderRadius: 10,
                border: "1px solid #E5E7EB",
                background: "#fff",
                color: "#374151",
                fontWeight: "600",
                fontSize: "14px",
                cursor: "pointer",
                transition: "all 0.2s",
                display: "flex",
                alignItems: "center",
                gap: 8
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
              🎁 GUC Loyalty Program
            </button>
            
            <button
              onClick={() => navigate('/polls')}
              style={{
                padding: "10px 20px",
                borderRadius: 10,
                border: "1px solid #E5E7EB",
                background: "#fff",
                color: "#374151",
                fontWeight: "600",
                fontSize: "14px",
                cursor: "pointer",
                transition: "all 0.2s",
                display: "flex",
                alignItems: "center",
                gap: 8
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
              🗳️ Vote for Vendors
            </button>
          </div>

          {/* Enhanced Filters - Only show for "All Events" mode */}
          {mode === "all" && (
            <div style={{ 
              background: "#F9FAFB",
              border: "1px solid #E5E7EB", 
              borderRadius: 16, 
              padding: 24
            }}>
              <div style={{ 
                display: "grid", 
                gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", 
                gap: 16 
              }}>
                {/* Search */}
                <div>
                  <label style={{ display: "block", fontSize: 14, marginBottom: 8, fontWeight: 600, color: "#374151" }}>
                    🔍 Search Events
                  </label>
                  <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Name, description, location..."
                    style={{ 
                      width: "100%", 
                      padding: "12px 16px", 
                      borderRadius: 10, 
                      border: "1px solid #D1D5DB",
                      background: "#fff",
                      fontSize: "14px",
                      transition: "all 0.2s"
                    }}
                    onFocus={(e) => e.target.style.borderColor = "#667eea"}
                    onBlur={(e) => e.target.style.borderColor = "#D1D5DB"}
                  />
                </div>

                {/* Event Type */}
                <div>
                  <label style={{ display: "block", fontSize: 14, marginBottom: 8, fontWeight: 600, color: "#374151" }}>
                    🎯 Event Type
                  </label>
                  <select
                    value={type}
                    onChange={(e) => { setType(e.target.value); }}
                    style={{ 
                      width: "100%", 
                      padding: "12px 16px", 
                      borderRadius: 10, 
                      border: "1px solid #D1D5DB",
                      background: "#fff",
                      fontSize: "14px",
                      cursor: "pointer"
                    }}
                  >
                    <option value="all">All types</option>
                    <option value="bazaar">Bazaar</option>
                    <option value="trip">Trip</option>
                    <option value="conference">Conference</option>
                    <option value="workshop">Workshop</option>
                    <option value="gymSession">Gym Session</option>
                  </select>
                </div>

                {/* Professor */}
                <div>
                  <label style={{ display: "block", fontSize: 14, marginBottom: 8, fontWeight: 600, color: "#374151" }}>
                    👨‍🏫 Professor
                  </label>
                  <input
                    type="text"
                    value={prof}
                    onChange={(e) => setProf(e.target.value)}
                    placeholder="Professor name..."
                    style={{ 
                      width: "100%", 
                      padding: "12px 16px", 
                      borderRadius: 10, 
                      border: "1px solid #D1D5DB",
                      background: "#fff",
                      fontSize: "14px"
                    }}
                  />
                </div>

                {/* Location */}
                <div>
                  <label style={{ display: "block", fontSize: 14, marginBottom: 8, fontWeight: 600, color: "#374151" }}>
                    📍 Location
                  </label>
                  <input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Filter by location..."
                    style={{ 
                      width: "100%", 
                      padding: "12px 16px", 
                      borderRadius: 10, 
                      border: "1px solid #D1D5DB",
                      background: "#fff",
                      fontSize: "14px"
                    }}
                  />
                </div>

                {/* Date From */}
                <div>
                  <label style={{ display: "block", fontSize: 14, marginBottom: 8, fontWeight: 600, color: "#374151" }}>
                    📅 From Date
                  </label>
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    style={{ 
                      width: "100%", 
                      padding: "12px 16px", 
                      borderRadius: 10, 
                      border: "1px solid #D1D5DB",
                      background: "#fff",
                      fontSize: "14px"
                    }}
                  />
                </div>

                {/* Date To */}
                <div>
                  <label style={{ display: "block", fontSize: 14, marginBottom: 8, fontWeight: 600, color: "#374151" }}>
                    📅 To Date
                  </label>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    style={{ 
                      width: "100%", 
                      padding: "12px 16px", 
                      borderRadius: 10, 
                      border: "1px solid #D1D5DB",
                      background: "#fff",
                      fontSize: "14px"
                    }}
                  />
                </div>

                {/* Minimum Rating */}
                <div>
                  <label style={{ display: "block", fontSize: 14, marginBottom: 8, fontWeight: 600, color: "#374151" }}>
                    ⭐ Min Rating
                  </label>
                  <select
                    value={minRating}
                    onChange={(e) => setMinRating(e.target.value)}
                    style={{ 
                      width: "100%", 
                      padding: "12px 16px", 
                      borderRadius: 10, 
                      border: "1px solid #D1D5DB",
                      background: "#fff",
                      fontSize: "14px",
                      cursor: "pointer"
                    }}
                  >
                    <option value="">Any Rating</option>
                    <option value="4">4+ Stars</option>
                    <option value="3">3+ Stars</option>
                    <option value="2">2+ Stars</option>
                    <option value="1">1+ Star</option>
                  </select>
                </div>

                {/* Sort By */}
                <div>
                  <label style={{ display: "block", fontSize: 14, marginBottom: 8, fontWeight: 600, color: "#374151" }}>
                    🔄 Sort By
                  </label>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    style={{ 
                      width: "100%", 
                      padding: "12px 16px", 
                      borderRadius: 10, 
                      border: "1px solid #D1D5DB",
                      background: "#fff",
                      fontSize: "14px",
                      cursor: "pointer"
                    }}
                  >
                    <option value="startDate">Event Date</option>
                    <option value="name">Name</option>
                    <option value="averageRating">Rating</option>
                    <option value="createdAt">Date Created</option>
                  </select>
                </div>

                {/* Sort Order */}
                <div>
                  <label style={{ display: "block", fontSize: 14, marginBottom: 8, fontWeight: 600, color: "#374151" }}>
                    📊 Order
                  </label>
                  <select
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    style={{ 
                      width: "100%", 
                      padding: "12px 16px", 
                      borderRadius: 10, 
                      border: "1px solid #D1D5DB",
                      background: "#fff",
                      fontSize: "14px",
                      cursor: "pointer"
                    }}
                  >
                    <option value="asc">Ascending</option>
                    <option value="desc">Descending</option>
                  </select>
                </div>
              </div>

              {/* Filter Actions */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 24 }}>
                <div style={{ fontSize: 14, color: "#6B7280", fontWeight: "500" }}>
                  {hasActiveFilters && "🎯 Active filters applied • "}
                  Showing {data.results.length} of {data.count} events
                </div>
                <div style={{ display: "flex", gap: 12 }}>
                  <button
                    onClick={clearFilters}
                    disabled={!hasActiveFilters}
                    style={{
                      padding: "10px 20px",
                      borderRadius: 10,
                      border: "1px solid #D1D5DB",
                      background: "#fff",
                      color: "#374151",
                      fontWeight: "600",
                      fontSize: "14px",
                      cursor: hasActiveFilters ? "pointer" : "not-allowed",
                      opacity: hasActiveFilters ? 1 : 0.5,
                      transition: "all 0.2s"
                    }}
                    onMouseEnter={(e) => hasActiveFilters && (e.target.style.background = "#F9FAFB")}
                    onMouseLeave={(e) => hasActiveFilters && (e.target.style.background = "#fff")}
                  >
                    Clear Filters
                  </button>
                  <button
                    onClick={() => load({ resetPage: true })}
                    disabled={loading}
                    style={{
                      padding: "10px 20px",
                      borderRadius: 10,
                      border: "none",
                      background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                      color: "#fff",
                      fontWeight: "600",
                      fontSize: "14px",
                      cursor: loading ? "not-allowed" : "pointer",
                      opacity: loading ? 0.7 : 1,
                      transition: "all 0.3s ease",
                      boxShadow: "0 4px 12px rgba(102, 126, 234, 0.3)"
                    }}
                  >
                    {loading ? "🔄 Applying..." : "🚀 Apply Filters"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Results per page */}
        <div style={{ 
          display: "flex", 
          justifyContent: "space-between", 
          alignItems: "center",
          background: "rgba(255,255,255,0.95)",
          padding: "16px 24px",
          borderRadius: 12,
          backdropFilter: "blur(10px)",
          boxShadow: "0 4px 12px rgba(0,0,0,0.05)"
        }}>
          <div style={{ fontSize: 14, color: "#6B7280", fontWeight: "500" }}>
            {data.count > 0 ? `🎉 Found ${data.count} events` : "No events found"}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ fontSize: 14, color: "#6B7280", fontWeight: "500" }}>Results per page:</span>
            <select
              value={limit}
              onChange={(e) => { setLimit(parseInt(e.target.value)); setPage(1); }}
              style={{ 
                padding: "8px 12px", 
                borderRadius: 8, 
                border: "1px solid #D1D5DB",
                background: "#fff",
                fontSize: "14px",
                cursor: "pointer"
              }}
            >
              {[12, 24, 36, 48].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        </div>

        {/* Error and Loading States */}
        {err && (
          <div style={{ 
            background: "#FEF2F2",
            border: "1px solid #FECACA",
            color: "#DC2626", 
            padding: 16, 
            borderRadius: 12,
            display: "flex",
            alignItems: "center",
            gap: 12
          }}>
            <span style={{ fontSize: 20 }}>⚠️</span>
            <div>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>Error</div>
              <div style={{ fontSize: 14 }}>{err}</div>
            </div>
          </div>
        )}
        
        {loading && (
          <div style={{ 
            textAlign: "center", 
            padding: 60, 
            color: "#6B7280",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 16,
            background: "rgba(255,255,255,0.95)",
            borderRadius: 16,
            backdropFilter: "blur(10px)"
          }}>
            <div style={{ 
              width: 48, 
              height: 48, 
              border: "4px solid #F3F4F6", 
              borderTop: "4px solid #667eea", 
              borderRadius: "50%", 
              animation: "spin 1s linear infinite" 
            }}></div>
            <div style={{ fontSize: 16, fontWeight: "600" }}>Loading amazing events...</div>
          </div>
        )}

        {/* Events Grid */}
        {!loading && data.results.length > 0 ? (
          <>
            <div style={{ 
              display: "grid", 
              gap: 24, 
              gridTemplateColumns: "repeat(auto-fill, minmax(350px, 1fr))" 
            }}>
              {data.results.map((ev) => (
                <EventCard
key={ev._id || ev.id || `${ev.kind || 'ev'}-${(ev.id || ev.name || Math.random()).toString()}`}
                  ev={ev}
                  onRegisterClick={openRegisterFor}
                  onUnregisterClick={handleUnregister}
                  onViewRatings={handleViewRatings}
                  onRateEvent={handleRateEvent}
                  onAddComment={handleAddComment}
                  onToggleFavorite={handleToggleFavorite}
                  isFavorited={favorites.has(`${ev.kind || ev.type}-${ev._id || ev.id}`)}
                  isMine={mode === "mine"}
                />
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div style={{ 
                display: "flex", 
                alignItems: "center", 
                justifyContent: "space-between",
                padding: "24px",
                background: "rgba(255,255,255,0.95)",
                borderRadius: 16,
                backdropFilter: "blur(10px)",
                boxShadow: "0 4px 12px rgba(0,0,0,0.05)"
              }}>
                <div style={{ fontSize: 14, color: "#6B7280", fontWeight: "500" }}>
                  Page {data.page} of {totalPages} • Total: {data.count} events
                </div>
                <div style={{ display: "flex", gap: 12 }}>
                  <button
                    disabled={data.page <= 1 || loading}
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    style={{ 
                      padding: "10px 20px", 
                      borderRadius: 10, 
                      border: "none",
                      background: (data.page <= 1 || loading) ? "#F3F4F6" : "linear-gradient(135deg, #667eea 0%, #764ba2 100%)", 
                      color: (data.page <= 1 || loading) ? "#9CA3AF" : "#fff", 
                      fontWeight: "600",
                      fontSize: "14px",
                      cursor: (data.page <= 1 || loading) ? "not-allowed" : "pointer",
                      transition: "all 0.3s ease",
                      boxShadow: (data.page <= 1 || loading) ? "none" : "0 4px 12px rgba(102, 126, 234, 0.3)"
                    }}
                  >
                    ← Previous
                  </button>
                  <button
                    disabled={data.page >= totalPages || loading}
                    onClick={() => setPage(p => p + 1)}
                    style={{ 
                      padding: "10px 20px", 
                      borderRadius: 10, 
                      border: "none",
                      background: (data.page >= totalPages || loading) ? "#F3F4F6" : "linear-gradient(135deg, #667eea 0%, #764ba2 100%)", 
                      color: (data.page >= totalPages || loading) ? "#9CA3AF" : "#fff", 
                      fontWeight: "600",
                      fontSize: "14px",
                      cursor: (data.page >= totalPages || loading) ? "not-allowed" : "pointer",
                      transition: "all 0.3s ease",
                      boxShadow: (data.page >= totalPages || loading) ? "none" : "0 4px 12px rgba(102, 126, 234, 0.3)"
                    }}
                  >
                    Next →
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          !loading && (
            <div style={{ 
              textAlign: "center", 
              padding: 80, 
              color: "#6B7280",
              background: "rgba(255,255,255,0.95)",
              borderRadius: 20,
              backdropFilter: "blur(10px)",
              boxShadow: "0 20px 60px rgba(0,0,0,0.1)"
            }}>
              <div style={{ fontSize: 80, marginBottom: 24 }}>🔍</div>
              <h3 style={{ margin: "0 0 12px 0", fontSize: 24, fontWeight: "700", color: "#374151" }}>
                No events found
              </h3>
              <p style={{ margin: 0, color: "#6B7280", fontSize: 16, marginBottom: 24 }}>
                {mode === "mine" 
                  ? "You haven't registered for any events yet. Explore our events and register for something amazing!"
                  : "Try adjusting your search criteria or filters to find what you're looking for."
                }
              </p>
              {mode === "all" && hasActiveFilters && (
                <button
                  onClick={clearFilters}
                  style={{
                    padding: "12px 24px",
                    borderRadius: 10,
                    border: "none",
                    background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                    color: "#fff",
                    fontWeight: "600",
                    fontSize: "14px",
                    cursor: "pointer",
                    transition: "all 0.3s ease",
                    boxShadow: "0 4px 12px rgba(102, 126, 234, 0.3)"
                  }}
                  onMouseEnter={(e) => {
                    e.target.style.transform = "translateY(-2px)";
                    e.target.style.boxShadow = "0 8px 20px rgba(102, 126, 234, 0.4)";
                  }}
                  onMouseLeave={(e) => {
                    e.target.style.transform = "translateY(0)";
                    e.target.style.boxShadow = "0 4px 12px rgba(102, 126, 234, 0.3)";
                  }}
                >
                  Clear All Filters
                </button>
              )}
            </div>
          )
        )}
      </div>

      {/* Registration Modal */}
      <Modal open={regOpen} onClose={() => setRegOpen(false)}>
        <div style={{ paddingBottom: 16 }}>
          <h3 style={{ margin: "0 0 8px 0", fontSize: 24, fontWeight: "700", color: "#111827" }}>
            Register for {regEvent?.eventName}
          </h3>
          <p style={{ margin: "0 0 24px 0", color: "#6B7280", fontSize: 14 }}>
            Please fill in your details to complete the registration
          </p>
          
          <form onSubmit={submitRegistration} style={{ display: "grid", gap: 16 }}>
            <div style={{ display: "grid", gap: 8 }}>
              <label style={{ fontSize: 14, fontWeight: "600", color: "#374151" }}>Full name</label>
              <input
                value={form.fullName}
                onChange={(e) => setForm(f => ({ ...f, fullName: e.target.value }))}
                required
                style={{ 
                  padding: "12px 16px", 
                  borderRadius: 10, 
                  border: "1px solid #D1D5DB",
                  background: "#fff",
                  fontSize: "14px",
                  transition: "all 0.2s"
                }}
                onFocus={(e) => e.target.style.borderColor = "#667eea"}
                onBlur={(e) => e.target.style.borderColor = "#D1D5DB"}
              />
            </div>
            <div style={{ display: "grid", gap: 8 }}>
              <label style={{ fontSize: 14, fontWeight: "600", color: "#374151" }}>Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm(f => ({ ...f, email: e.target.value }))}
                required
                style={{ 
                  padding: "12px 16px", 
                  borderRadius: 10, 
                  border: "1px solid #D1D5DB",
                  background: "#fff",
                  fontSize: "14px"
                }}
                onFocus={(e) => e.target.style.borderColor = "#667eea"}
                onBlur={(e) => e.target.style.borderColor = "#D1D5DB"}
              />
            </div>
            <div style={{ display: "grid", gap: 8 }}>
              <label style={{ fontSize: 14, fontWeight: "600", color: "#374151" }}>Student/Staff ID</label>
              <input
                value={form.schoolId}
                onChange={(e) => setForm(f => ({ ...f, schoolId: e.target.value }))}
                required
                style={{ 
                  padding: "12px 16px", 
                  borderRadius: 10, 
                  border: "1px solid #D1D5DB",
                  background: "#fff",
                  fontSize: "14px"
                }}
                onFocus={(e) => e.target.style.borderColor = "#667eea"}
                onBlur={(e) => e.target.style.borderColor = "#D1D5DB"}
              />
            </div>

            {regErr && (
              <div style={{ 
                background: "#FEF2F2",
                border: "1px solid #FECACA",
                color: "#DC2626", 
                padding: 12, 
                borderRadius: 8,
                fontSize: 14
              }}>
                {regErr}
              </div>
            )}

            <div style={{ display: "flex", gap: 12, justifyContent: "flex-end", marginTop: 8 }}>
              <button
                type="button"
                onClick={() => setRegOpen(false)}
                disabled={regLoading}
                style={{ 
                  padding: "12px 20px", 
                  borderRadius: 10, 
                  border: "1px solid #D1D5DB",
                  background: "#fff",
                  color: "#374151",
                  fontWeight: "600",
                  fontSize: "14px",
                  cursor: regLoading ? "not-allowed" : "pointer",
                  transition: "all 0.2s"
                }}
                onMouseEnter={(e) => !regLoading && (e.target.style.background = "#F9FAFB")}
                onMouseLeave={(e) => !regLoading && (e.target.style.background = "#fff")}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={regLoading}
                style={{ 
                  padding: "12px 20px", 
                  borderRadius: 10, 
                  border: "none",
                  background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                  color: "#fff",
                  fontWeight: "600",
                  fontSize: "14px",
                  cursor: regLoading ? "not-allowed" : "pointer",
                  opacity: regLoading ? 0.7 : 1,
                  transition: "all 0.3s ease",
                  boxShadow: "0 4px 12px rgba(102, 126, 234, 0.3)"
                }}
              >
                {regLoading ? "🔄 Submitting..." : "Register Now"}
              </button>
            </div>
          </form>
        </div>
      </Modal>

      {/* Reviews Modal - Enhanced with Tabs */}
      <Modal open={reviewsOpen} onClose={() => setReviewsOpen(false)} size="lg">
        <div style={{ paddingBottom: 16 }}>
          <h3 style={{ margin: "0 0 8px 0", fontSize: 24, fontWeight: "700", color: "#111827" }}>
            Reviews & Comments for {selectedEvent?.name}
          </h3>
          
          {eventReviews ? (
            <div style={{ marginTop: 24 }}>
              {/* Overall Rating */}
              {eventReviews.event.averageRating > 0 && (
                <div style={{
                  background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                  padding: 24,
                  borderRadius: 16,
                  marginBottom: 24,
                  textAlign: "center",
                  color: "#fff"
                }}>
                  <div style={{ fontSize: 56, fontWeight: "800", marginBottom: 8 }}>
                    {eventReviews.event.averageRating.toFixed(1)}
                  </div>
                  <div style={{ marginBottom: 8 }}>
                    <RatingStars rating={eventReviews.event.averageRating} size={28} />
                  </div>
                  <div style={{ fontSize: 14, opacity: 0.9 }}>
                    Based on {eventReviews.event.totalRatings} {eventReviews.event.totalRatings === 1 ? 'rating' : 'ratings'}
                  </div>
                </div>
              )}

              {/* Tabs */}
              <div style={{ 
                display: "flex", 
                gap: 12, 
                marginBottom: 20,
                borderBottom: "2px solid #F3F4F6",
                paddingBottom: 12
              }}>
                <div style={{
                  padding: "8px 16px",
                  borderRadius: "8px 8px 0 0",
                  background: "#667eea",
                  color: "#fff",
                  fontWeight: "600",
                  fontSize: 14
                }}>
                  ⭐ Ratings ({eventReviews.ratings.length})
                </div>
                <div style={{
                  padding: "8px 16px",
                  borderRadius: "8px 8px 0 0",
                  background: "#F3F4F6",
                  color: "#6B7280",
                  fontWeight: "600",
                  fontSize: 14
                }}>
                  💬 Comments ({eventReviews.comments.length})
                </div>
              </div>

              {/* Ratings List */}
              <div style={{ marginBottom: 32 }}>
                <h4 style={{ margin: "0 0 16px 0", fontSize: 16, fontWeight: "700", color: "#374151" }}>
                  Ratings with Reviews
                </h4>
                <div style={{ maxHeight: 300, overflow: "auto" }}>
                  {eventReviews.ratings.length > 0 ? (
                    <div style={{ display: "grid", gap: 12 }}>
                      {eventReviews.ratings.map((review, index) => (
                        <div key={index} style={{
                          padding: 16,
                          background: "#F9FAFB",
                          border: "1px solid #E5E7EB",
                          borderRadius: 12
                        }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                            <div style={{ flex: 1 }}>
                              <div style={{ fontWeight: "600", color: "#111827", fontSize: 14 }}>
                                {review.userName || `User ${review.userId?.substring(0, 8)}...`}
                              </div>
                              <div style={{ fontSize: 12, color: "#6B7280", marginTop: 2 }}>
                                {new Date(review.createdAt).toLocaleDateString('en-US', { 
                                  year: 'numeric', 
                                  month: 'short', 
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </div>
                            </div>
                            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                              <RatingStars rating={review.rating} size={16} />
                              {isAdmin && review.comment && (
                                <button
                                  onClick={() => handleDeleteRatingComment(review._id)}
                                  style={{
                                    padding: "4px 8px",
                                    borderRadius: 6,
                                    border: "1px solid #FCA5A5",
                                    background: "#FEE2E2",
                                    color: "#DC2626",
                                    fontSize: 12,
                                    fontWeight: 500,
                                    cursor: "pointer",
                                    transition: "all 0.2s"
                                  }}
                                  onMouseEnter={(e) => {
                                    e.target.style.background = "#FECACA";
                                    e.target.style.borderColor = "#F87171";
                                  }}
                                  onMouseLeave={(e) => {
                                    e.target.style.background = "#FEE2E2";
                                    e.target.style.borderColor = "#FCA5A5";
                                  }}
                                  title="Delete comment (Admin only)"
                                >
                                  🗑️
                                </button>
                              )}
                            </div>
                          </div>
                          {review.comment && (
                            <div style={{ 
                              color: "#374151", 
                              fontSize: 14, 
                              lineHeight: 1.6, 
                              marginTop: 8,
                              padding: 12,
                              background: "#fff",
                              borderRadius: 8,
                              border: "1px solid #E5E7EB"
                            }}>
                              "{review.comment}"
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ 
                      textAlign: "center", 
                      padding: 40, 
                      color: "#9CA3AF",
                      background: "#F9FAFB",
                      borderRadius: 12
                    }}>
                      <div style={{ fontSize: 40, marginBottom: 12 }}>⭐</div>
                      <div>No ratings yet. Be the first to rate this event!</div>
                    </div>
                  )}
                </div>
              </div>

              {/* Comments List */}
              <div>
                <h4 style={{ margin: "0 0 16px 0", fontSize: 16, fontWeight: "700", color: "#374151" }}>
                  Comments
                </h4>
                <div style={{ maxHeight: 300, overflow: "auto" }}>
                  {eventReviews.comments.length > 0 ? (
                    <div style={{ display: "grid", gap: 12 }}>
                      {eventReviews.comments.map((commentItem, index) => (
                        <div key={index} style={{
                          padding: 16,
                          background: "#EFF6FF",
                          border: "1px solid #DBEAFE",
                          borderRadius: 12
                        }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                            <div style={{ flex: 1 }}>
                              <div style={{ fontWeight: "600", color: "#1E40AF", fontSize: 14 }}>
                                💬 {commentItem.userName || `User ${commentItem.userId?.substring(0, 8)}...`}
                              </div>
                              <div style={{ fontSize: 12, color: "#60A5FA", marginTop: 2 }}>
                                {new Date(commentItem.createdAt).toLocaleDateString('en-US', { 
                                  year: 'numeric', 
                                  month: 'short', 
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </div>
                            </div>
                            {isAdmin && (
                              <button
                                onClick={() => handleDeleteComment(commentItem._id)}
                                style={{
                                  padding: "4px 8px",
                                  borderRadius: 6,
                                  border: "1px solid #FCA5A5",
                                  background: "#FEE2E2",
                                  color: "#DC2626",
                                  fontSize: 12,
                                  fontWeight: 500,
                                  cursor: "pointer",
                                  transition: "all 0.2s"
                                }}
                                onMouseEnter={(e) => {
                                  e.target.style.background = "#FECACA";
                                  e.target.style.borderColor = "#F87171";
                                }}
                                onMouseLeave={(e) => {
                                  e.target.style.background = "#FEE2E2";
                                  e.target.style.borderColor = "#FCA5A5";
                                }}
                                title="Delete comment (Admin only)"
                              >
                                🗑️
                              </button>
                            )}
                          </div>
                          <div style={{ 
                            color: "#1E3A8A", 
                            fontSize: 14, 
                            lineHeight: 1.6,
                            padding: 12,
                            background: "#fff",
                            borderRadius: 8,
                            border: "1px solid #DBEAFE"
                          }}>
                            {commentItem.comment}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ 
                      textAlign: "center", 
                      padding: 40, 
                      color: "#9CA3AF",
                      background: "#F9FAFB",
                      borderRadius: 12
                    }}>
                      <div style={{ fontSize: 40, marginBottom: 12 }}>💬</div>
                      <div>No comments yet. Be the first to comment!</div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div style={{ textAlign: "center", padding: 40 }}>
              <div style={{ 
                width: 32, 
                height: 32, 
                border: "3px solid #F3F4F6", 
                borderTop: "3px solid #667eea", 
                borderRadius: "50%", 
                animation: "spin 1s linear infinite",
                margin: "0 auto 16px auto"
              }}></div>
              Loading reviews...
            </div>
          )}
        </div>
      </Modal>

      {/* Rate Event Modal */}
      <Modal open={rateOpen} onClose={() => setRateOpen(false)}>
        <div style={{ paddingBottom: 16 }}>
          <h3 style={{ margin: "0 0 8px 0", fontSize: 24, fontWeight: "700", color: "#111827" }}>
            Rate {selectedEvent?.name}
          </h3>
          
          {userRating ? (
            <div style={{ marginTop: 24 }}>
              {!userRating.hasAttended ? (
                <div style={{
                  background: "#FFFBEB",
                  border: "1px solid #FCD34D",
                  padding: 20,
                  borderRadius: 12,
                  textAlign: "center",
                  marginBottom: 20
                }}>
                  <div style={{ fontSize: 48, marginBottom: 12 }}>🎯</div>
                  <div style={{ fontWeight: "600", color: "#92400E", marginBottom: 8 }}>
                    Attendance Required
                  </div>
                  <div style={{ color: "#B45309", fontSize: 14, marginBottom: 16 }}>
                    You need to attend this event before you can rate it.
                  </div>
                  <button
                    onClick={() => markEventAttendance(selectedEvent)}
                    style={{
                      padding: "10px 20px",
                      borderRadius: 8,
                      border: "none",
                      background: "#F59E0B",
                      color: "#fff",
                      fontWeight: "600",
                      fontSize: "14px",
                      cursor: "pointer"
                    }}
                  >
                    Mark Attendance
                  </button>
                </div>
              ) : (
                <div style={{ display: "grid", gap: 20 }}>
                  {/* Rating Stars */}
                  <div style={{ textAlign: "center" }}>
                    <div style={{ fontSize: 14, color: "#6B7280", marginBottom: 12, fontWeight: "500" }}>
                      How would you rate this event?
                    </div>
                    <RatingStars 
                      rating={rating} 
                      onRate={setRating}
                      interactive={true}
                      size={32}
                      showLabel={true}
                    />
                  </div>

                  {/* Comment */}
                  <div>
                    <label style={{ display: "block", fontSize: 14, marginBottom: 8, fontWeight: "600", color: "#374151" }}>
                      Your Review (Optional)
                    </label>
                    <textarea
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="Share your experience with this event..."
                      style={{ 
                        width: "100%", 
                        padding: "12px 16px", 
                        borderRadius: 10, 
                        border: "1px solid #D1D5DB",
                        background: "#fff",
                        fontSize: "14px",
                        minHeight: 100,
                        resize: "vertical",
                        fontFamily: "inherit"
                      }}
                    />
                  </div>

                  {/* Submit Button */}
                  <button
                    onClick={submitRating}
                    disabled={rating === 0 || ratingLoading}
                    style={{
                      width: "100%",
                      padding: "14px 20px",
                      borderRadius: 10,
                      border: "none",
                      background: rating === 0 ? "#F3F4F6" : "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                      color: rating === 0 ? "#9CA3AF" : "#fff",
                      fontWeight: "600",
                      fontSize: "14px",
                      cursor: rating === 0 ? "not-allowed" : "pointer",
                      transition: "all 0.3s ease",
                      boxShadow: rating === 0 ? "none" : "0 4px 12px rgba(102, 126, 234, 0.3)"
                    }}
                  >
                    {ratingLoading ? "🔄 Submitting..." : userRating.hasRated ? "Update Rating" : "Submit Rating"}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div style={{ textAlign: "center", padding: 40 }}>
              <div style={{ 
                width: 32, 
                height: 32, 
                border: "3px solid #F3F4F6", 
                borderTop: "3px solid #667eea", 
                borderRadius: "50%", 
                animation: "spin 1s linear infinite",
                margin: "0 auto 16px auto"
              }}></div>
              Loading...
            </div>
          )}
        </div>
      </Modal>

      {/* Add Comment Modal */}
      <Modal open={commentOpen} onClose={() => setCommentOpen(false)}>
        <div style={{ paddingBottom: 16 }}>
          <h3 style={{ margin: "0 0 8px 0", fontSize: 24, fontWeight: "700", color: "#111827" }}>
            💬 Comment on {selectedEvent?.name}
          </h3>
          <p style={{ margin: "0 0 24px 0", color: "#6B7280", fontSize: 14 }}>
            Share your thoughts about this event
          </p>
          
          {userRating ? (
            <div style={{ marginTop: 24 }}>
              {!userRating.hasAttended ? (
                <div style={{
                  background: "#FFFBEB",
                  border: "1px solid #FCD34D",
                  padding: 20,
                  borderRadius: 12,
                  textAlign: "center",
                  marginBottom: 20
                }}>
                  <div style={{ fontSize: 48, marginBottom: 12 }}>🎯</div>
                  <div style={{ fontWeight: "600", color: "#92400E", marginBottom: 8 }}>
                    Attendance Required
                  </div>
                  <div style={{ color: "#B45309", fontSize: 14, marginBottom: 16 }}>
                    You need to attend this event before you can comment on it.
                  </div>
                  <button
                    onClick={() => markEventAttendance(selectedEvent)}
                    style={{
                      padding: "10px 20px",
                      borderRadius: 8,
                      border: "none",
                      background: "#F59E0B",
                      color: "#fff",
                      fontWeight: "600",
                      fontSize: "14px",
                      cursor: "pointer"
                    }}
                  >
                    Mark Attendance
                  </button>
                </div>
              ) : (
                <div style={{ display: "grid", gap: 20 }}>
                  {/* Comment Input */}
                  <div>
                    <label style={{ display: "block", fontSize: 14, marginBottom: 8, fontWeight: "600", color: "#374151" }}>
                      Your Comment
                    </label>
                    <textarea
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      placeholder="What did you think about this event? Share your experience..."
                      style={{ 
                        width: "100%", 
                        padding: "12px 16px", 
                        borderRadius: 10, 
                        border: "1px solid #D1D5DB",
                        background: "#fff",
                        fontSize: "14px",
                        minHeight: 120,
                        resize: "vertical",
                        fontFamily: "inherit"
                      }}
                      onFocus={(e) => e.target.style.borderColor = "#667eea"}
                      onBlur={(e) => e.target.style.borderColor = "#D1D5DB"}
                    />
                    <div style={{ 
                      fontSize: 12, 
                      color: "#6B7280", 
                      marginTop: 6,
                      textAlign: "right"
                    }}>
                      {newComment.length} characters
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
                    <button
                      onClick={() => setCommentOpen(false)}
                      disabled={commentLoading}
                      style={{
                        padding: "12px 20px",
                        borderRadius: 10,
                        border: "1px solid #D1D5DB",
                        background: "#fff",
                        color: "#374151",
                        fontWeight: "600",
                        fontSize: "14px",
                        cursor: commentLoading ? "not-allowed" : "pointer",
                        transition: "all 0.2s"
                      }}
                      onMouseEnter={(e) => !commentLoading && (e.target.style.background = "#F9FAFB")}
                      onMouseLeave={(e) => !commentLoading && (e.target.style.background = "#fff")}
                    >
                      Cancel
                    </button>
                    <button
                      onClick={submitComment}
                      disabled={!newComment.trim() || commentLoading}
                      style={{
                        padding: "12px 20px",
                        borderRadius: 10,
                        border: "none",
                        background: !newComment.trim() ? "#F3F4F6" : "linear-gradient(135deg, #3B82F6 0%, #1E40AF 100%)",
                        color: !newComment.trim() ? "#9CA3AF" : "#fff",
                        fontWeight: "600",
                        fontSize: "14px",
                        cursor: !newComment.trim() || commentLoading ? "not-allowed" : "pointer",
                        transition: "all 0.3s ease",
                        boxShadow: !newComment.trim() ? "none" : "0 4px 12px rgba(59, 130, 246, 0.3)"
                      }}
                    >
                      {commentLoading ? "🔄 Posting..." : "Post Comment"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div style={{ textAlign: "center", padding: 40 }}>
              <div style={{ 
                width: 32, 
                height: 32, 
                border: "3px solid #F3F4F6", 
                borderTop: "3px solid #667eea", 
                borderRadius: "50%", 
                animation: "spin 1s linear infinite",
                margin: "0 auto 16px auto"
              }}></div>
              Loading...
            </div>
          )}
        </div>
      </Modal>

      {/* Payment Modal - FIXED */}
{paymentOpen && paymentEvent && (
  <PaymentModal
    open={paymentOpen}
    onClose={() => setPaymentOpen(false)}
    registration={{
      _id: paymentEvent.registrationId, // Use the actual registration ID we captured
      kind: paymentEvent.kind,
      eventId: paymentEvent.eventId,
      eventName: paymentEvent.eventName,
      ...paymentEvent.registrationData
    }}
    amount={paymentEvent.price}
    eventName={paymentEvent.eventName}
    onPaymentSuccess={handlePaymentSuccess}
  />
)}

      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        
        * {
          box-sizing: border-box;
        }
        
        body {
          margin: 0;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          background: #f8fafc;
        }
        
        input, select, textarea, button {
          font-family: inherit;
        }
        
        input:focus, select:focus, textarea:focus {
          outline: none;
        }





        
      `}</style>
    </div>
  );
}