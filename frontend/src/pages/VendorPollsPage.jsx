import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import VendorPollCard from '../components/VendorPollCard';

const API_ROOT = (import.meta?.env?.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");
const sessionId = localStorage.getItem("sessionId") || "";

const authHeaders = sessionId ? {
  "Content-Type": "application/json",
  Authorization: `Session ${sessionId}`,
  "x-session-id": sessionId,
} : { "Content-Type": "application/json" };

export default function VendorPollsPage() {
  const navigate = useNavigate();
  const [polls, setPolls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadPolls();
  }, []);

  const loadPolls = async () => {
    try {
      setLoading(true);
      setError("");
      
      const response = await fetch(`${API_ROOT}/api/polls/active`, {
        headers: authHeaders,
        credentials: "include"
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      setPolls(data.polls || []);
    } catch (err) {
      console.error('Failed to load polls:', err);
      setError(err.message || "Failed to load polls");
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
              🗳️ Vendor Polls
            </h1>
            <p style={{ 
              margin: 0, 
              fontSize: "18px", 
              color: "#6B7280",
              fontWeight: "500"
            }}>
              Vote for your favorite vendors for upcoming bazaars
            </p>
          </div>
        </div>

        {/* Loading State */}
        {loading && (
          <div style={{ 
            textAlign: "center", 
            padding: 60,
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
              animation: "spin 1s linear infinite",
              margin: "0 auto 16px"
            }}></div>
            <div style={{ fontSize: 16, fontWeight: "600", color: "#6B7280" }}>
              Loading polls...
            </div>
          </div>
        )}

        {/* Error State */}
        {error && !loading && (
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
              <div style={{ fontSize: 14 }}>{error}</div>
            </div>
          </div>
        )}

        {/* Polls Grid */}
        {!loading && !error && polls.length > 0 && (
          <div style={{ 
            display: "grid", 
            gap: 24, 
            gridTemplateColumns: "repeat(auto-fill, minmax(400px, 1fr))" 
          }}>
            {polls.map((poll) => (
              <VendorPollCard
                key={poll._id}
                poll={poll}
                onVoteSuccess={loadPolls}
              />
            ))}
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && polls.length === 0 && (
          <div style={{ 
            textAlign: "center", 
            padding: 80,
            background: "rgba(255,255,255,0.95)",
            borderRadius: 20,
            backdropFilter: "blur(10px)",
            boxShadow: "0 20px 60px rgba(0,0,0,0.1)"
          }}>
            <div style={{ fontSize: 80, marginBottom: 24 }}>🗳️</div>
            <h3 style={{ margin: "0 0 12px 0", fontSize: 24, fontWeight: "700", color: "#374151" }}>
              No Active Polls
            </h3>
            <p style={{ margin: 0, color: "#6B7280", fontSize: 16 }}>
              There are no vendor polls available at the moment. Check back later!
            </p>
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
}
