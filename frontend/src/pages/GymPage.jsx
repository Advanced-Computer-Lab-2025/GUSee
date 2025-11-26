import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom"; // ← ADD THIS IMPORT
import { registrationAPI } from '../services/api';

const API = (import.meta.env?.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");

function getUserFromStorage() {
  try {
    const userStr = localStorage.getItem('userData'); 
    if (!userStr) return null;
    const userData = JSON.parse(userStr);
    return {
      fullName: `${userData.firstName} ${userData.lastName}`,
      email: userData.email,
      schoolId: userData.idNumber || userData.schoolId || '',
      roles: userData.roles || []
    };
  } catch {
    return null;
  }
}

export default function GymPage() {
  const navigate = useNavigate(); // ← ADD THIS LINE

  const [month, setMonth] = useState(() => {
    const d = new Date();
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
  const [type, setType] = useState("");
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [registeringSessionId, setRegisteringSessionId] = useState(null);
  const [myRegistrations, setMyRegistrations] = useState([]);

  const user = getUserFromStorage();
  const userRoles = user?.roles || [];
  const allowedRoles = ['Student', 'Staff', 'TA', 'Professor'];

  // Temporarily override canRegister to always true to show Register button for testing
  const canRegister = () => true;

  // Load user's registrations
useEffect(() => {
  const loadMyRegistrations = async () => {
    try {
      const response = await registrationAPI.mine();
      setMyRegistrations(response.registrations || []);
    } catch (error) {
      console.error('Failed to load registrations:', error);
    }
  };
  loadMyRegistrations();
}, []);

const isAlreadyRegistered = (sessionId) => {
  return myRegistrations.some(reg => reg.eventId === sessionId);
};

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setErr("");
      try {
        const url = `${API}/api/secure/gym/sessions?month=${month}${type ? `&type=${type}` : ""}`;
        const res = await fetch(url, { credentials: "include" });
        const json = await res.json();
        if (!res.ok) throw new Error(json?.message || "Failed to load sessions");
        if (!cancelled) setSessions(json.results || []);
      } catch (e) {
        if (!cancelled) {
          setErr(e.message || "Failed to load sessions");
          setSessions([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [month, type]);

  const niceMonth = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });
  }, [month]);

  const colorsByType = {
    yoga: "#DCFCE7",
    pilates: "#DBEAFE",
    aerobics: "#FEF3C7",
    zumba: "#FFE4E6",
    cross_circuit: "#E9D5FF",
    kick_boxing: "#FDE68A",
  };
  const statusTone = (status) => {
    const s = (status || "").toLowerCase();
    if (s.includes("open")) return { bg: "#DCFCE7", fg: "#14532D" };
    if (s.includes("full") || s.includes("closed")) return { bg: "#FEE2E2", fg: "#7F1D1D" };
    return { bg: "#E5E7EB", fg: "#111827" };
  };

  const typeLabel = (t) => (t || "").replace(/_/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());

  const handleRegisterSession = async (session) => {
  if (!canRegister()) {
    alert('You are not authorized to register for gym sessions.');
    return;
  }
  if (!user) {
    alert('Please log in to register.');
    return;
  }
  if (registeringSessionId === session._id) {
    return;
  }

  try {
    setRegisteringSessionId(session._id);
    
    const regData = {
      kind: 'gymSession', // Make sure this matches backend
      eventId: session._id,
      fullName: user.fullName,
      email: user.email,
      schoolId: user.schoolId,
      eventName: session.name
    };

    console.log('Registering for gym session:', regData);
    
    const response = await registrationAPI.register(regData);
    
    if (response.success !== false) {
      alert(`✅ Successfully registered for ${session.name}`);
      // Optional: Refresh sessions to update capacity/status
    } else {
      alert(response.message || 'Registration failed');
    }
  } catch (err) {
    console.error('Registration error', err);
    alert('Error during registration: ' + (err.message || 'Unknown error'));
  } finally {
    setRegisteringSessionId(null);
  }
};

  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: 16 }}>
      {/* === BACK BUTTON === */}
      <div style={{ marginBottom: 16 }}>
        <button
          onClick={() => navigate(-1)}
          style={{
            padding: "8px 16px",
            borderRadius: "8px",
            border: "1px solid #ddd",
            background: "#fff",
            cursor: "pointer",
            fontSize: "14px",
            fontWeight: "500"
          }}
        >
          ← Back to Dashboard
        </button>
      </div>
      {/* === END BACK BUTTON === */}

      {/* page styles (kept here so you don't need extra files) */}
      <style>{`
        .toolbar {
          position: sticky; top: 0; z-index: 5;
          backdrop-filter: blur(6px);
          background: rgba(255,255,255,0.75);
          border-bottom: 1px solid #eee;
          padding: 12px 0;
          margin-bottom: 14px;
        }
        .heading {
          display: flex; align-items: baseline; gap: 10px; margin: 0 0 8px 0;
        }
        .heading h1 { margin: 0; font-size: 24px; }
        .muted { color: #6B7280; font-size: 14px; }
        .controls { display: flex; gap: 10px; flex-wrap: wrap; }
        .input, .select {
          padding: 10px 12px; border-radius: 10px; border: 1px solid #e5e7eb; background: #fff;
        }
        .grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
          gap: 14px;
        }
        .card {
          border: 1px solid #eee; border-radius: 14px; overflow: hidden; background: #fff;
          display: flex; flex-direction: column; transition: transform .06s ease, box-shadow .06s ease;
        }
        .card:hover { transform: translateY(-2px); box-shadow: 0 8px 18px rgba(0,0,0,0.06); }
        .cover { height: 110px; display: flex; align-items: end; padding: 12px; }
        .pill {
          display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 600;
        }
        .body { padding: 12px; display: grid; gap: 6px; }
        .title { font-weight: 700; font-size: 16px; line-height: 1.2; }
        .meta { color: #374151; font-size: 14px; }
        .row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        .skeleton {
          height: 170px; border-radius: 14px; background: linear-gradient(90deg,#f3f4f6 25%,#e5e7eb 37%,#f3f4f6 63%);
          background-size: 400% 100%; animation: skeleton 1.2s ease-in-out infinite;
        }
        @keyframes skeleton { 0% { background-position: 100% 0 } 100% { background-position: -100% 0 } }
        .empty {
          border: 1px dashed #ddd; border-radius: 14px; padding: 24px; text-align: center; color: #6B7280;
        }
        .err { color: #b00020; margin: 8px 0; }
        .register-btn {
          margin-top: 10px;
          padding: 8px 12px;
          background-color: #007bff;
          color: #fff;
          border: none;
          border-radius: 4px;
          font-size: 14px;
          cursor: pointer;
          transition: background-color 0.2s ease;
        }
        .register-btn:disabled {
          background-color: #6c757d;
          cursor: not-allowed;
        }
      `}</style>

      {/* toolbar */}
      <div className="toolbar">
        <div className="heading">
          <h1>Gym Schedule</h1>
          <span className="muted">for {niceMonth}</span>
        </div>
        <div className="controls">
          <input
            className="input"
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
          <select
            className="select"
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            <option value="">All types</option>
            <option value="yoga">Yoga</option>
            <option value="pilates">Pilates</option>
            <option value="aerobics">Aerobics</option>
            <option value="zumba">Zumba</option>
            <option value="cross_circuit">Cross Circuit</option>
            <option value="kick_boxing">Kick Boxing</option>
          </select>
        </div>
      </div>

      {/* error + loading */}
      {err && <div className="err">{err}</div>}
      {loading && (
        <div className="grid" style={{ marginTop: 8 }}>
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton" />)}
        </div>
      )}

      {/* content */}
      {!loading && sessions.length === 0 && !err ? (
        <div className="empty">No sessions found for this month.</div>
      ) : !loading ? (
        <div className="grid">
          {sessions.map((s) => {
            const tone = colorsByType[s.type] || "#E5E7EB";
            const toneText = "#111";
            const st = statusTone(s.status);
            return (
              <div key={s._id} className="card">
                <div
                  className="cover"
                  style={{ background: `linear-gradient(135deg, ${tone}, #fff)` }}
                >
                  <span className="pill" style={{ background: "#111", color: "#fff" }}>
                    {typeLabel(s.type || "Session")}
                  </span>
                </div>
                <div className="body">
                  <div className="title">{s.name || "Unnamed Session"}</div>
                  <div className="row meta">
                    <span>🗓 {new Date(s.date).toLocaleDateString()}</span>
                    <span>⏱ {s.startTime} – {s.endTime}</span>
                  </div>
                  <div className="row meta">
                    <span>📍 {s.location || "Location TBA"}</span>
                    <span>👤 {s.instructor || "Instructor TBA"}</span>
                  </div>
                  <div className="row">
                    <span className="pill" style={{ background: st.bg, color: st.fg }}>
                      {s.status || "Unspecified"}
                    </span>
                    {s.capacity != null && (
                      <span className="pill" style={{ background: tone, color: toneText }}>
                        Capacity: {s.capacity}
                      </span>
                    )}
                  </div>
                   {canRegister() && !isAlreadyRegistered(s._id) && (
                      <button
                        className="register-btn"
                        disabled={registeringSessionId === s._id}
                        onClick={() => handleRegisterSession(s)}
                      >
                        {registeringSessionId === s._id ? 'Registering...' : 'Register'}
                      </button>
                    )}
                    {isAlreadyRegistered(s._id) && (
                      <button className="register-btn" disabled style={{background: '#28a745'}}>
                        ✓ Registered
                      </button>
                    )}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
