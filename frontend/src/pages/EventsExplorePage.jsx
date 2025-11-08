import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";

/** ================== CONFIG ================== **/
const API_ROOT = (import.meta?.env?.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");
const UPCOMING_URL  = `${API_ROOT}/api/secure/events/upcoming`;
const FILTER_URL    = `${API_ROOT}/api/secure/events/filter`;
const MY_REGS_MINE  = `${API_ROOT}/api/secure/registrations/mine`;
const REG_URL       = `${API_ROOT}/api/secure/registrations`;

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
  const res = await fetch(REG_URL, {
    method: "POST",
    headers: { ...authHeaders, "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ kind, eventId, fullName, email, schoolId, eventName }),
  });
  return handleResponse(res);
}

async function deleteRegistration(id) {
  const res = await fetch(`${REG_URL}/${id}`, {
    method: "DELETE",
    headers: authHeaders,
    credentials: "include",
  });
  return handleResponse(res);
}

/** ================== UI COMPONENTS ================== **/
function Modal({ open, onClose, children }) {
  if (!open) return null;
  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)",
      display: "grid", placeItems: "center", zIndex: 1000
    }}>
      <div style={{
        background: "#fff", borderRadius: 12, width: "min(520px, 92vw)",
        padding: 16, boxShadow: "0 10px 30px rgba(0,0,0,0.2)"
      }}>
        {children}
        <div style={{ textAlign: "right", marginTop: 10 }}>
          <button onClick={onClose} style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #ddd" }}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

const RatingStars = ({ rating, onRate, interactive = false, size = 16 }) => {
  return (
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
            color: star <= rating ? '#ffc107' : '#e4e5e9',
            padding: 0
          }}
        >
          ★
        </button>
      ))}
    </div>
  );
};

const EventCard = ({ ev, onRegisterClick, onUnregisterClick, isMine, onViewRatings }) => {
  const k = (isMine ? ev.kind : (ev.kind || ev.type) || "").toLowerCase();
  const name = isMine ? (ev.eventName || "Untitled") : (ev.name || ev.eventName || "Untitled");
  const isWorkshopOrTrip = ["workshop", "trip"].includes(k);
  const tone =
    k === "bazaar" ? "#EDE9FE" :
    k === "trip" ? "#FEF3C7" :
    k === "conference" ? "#DBEAFE" : "#DCFCE7";

  const regOn = ev.createdAt || ev.registrationDate;
  const status = ev.status;
  const rFull = ev.fullName;
  const rEmail = ev.email;
  const rId = ev.schoolId;

  const { start, end } = getEventDates(ev);

  const vendors = ev.vendors || ev.eventVendors || ev?.event?.vendors || [];

  return (
    <div style={{ border: "1px solid #eee", borderRadius: 12, overflow: "hidden", display: "flex", flexDirection: "column" }}>
      <div style={{
        height: 120,
        background: `linear-gradient(135deg, ${tone}, #fff)`,
        display: "flex", alignItems: "flex-end", padding: 12,
        position: 'relative'
      }}>
        <div style={{ background: "#111", color: "#fff", padding: "2px 10px", borderRadius: 999, fontSize: 12 }}>
          {(k || "event").toUpperCase()}
        </div>
        
        {/* Rating Badge */}
        {ev.averageRating > 0 && (
          <div style={{
            position: 'absolute',
            top: 8,
            right: 8,
            background: 'rgba(255,255,255,0.9)',
            padding: '4px 8px',
            borderRadius: 12,
            fontSize: 12,
            display: 'flex',
            alignItems: 'center',
            gap: 4
          }}>
            <RatingStars rating={ev.averageRating} size={12} />
            <span style={{ color: '#666', fontWeight: 'bold' }}>
              {ev.averageRating.toFixed(1)}
            </span>
          </div>
        )}
      </div>

      <div style={{ padding: 12, display: "grid", gap: 6 }}>
        <div style={{ fontWeight: 700, fontSize: 16 }}>{name}</div>

        {!isMine && (
          <>
            {ev.location && <div><b>Location:</b> {ev.location}</div>}
            {start && <div><b>Starts:</b> {fmt(start)}</div>}
            {end && <div><b>Ends:</b> {fmt(end)}</div>}
            {ev.registrationDeadline && <div><b>Register by:</b> {fmt(ev.registrationDeadline)}</div>}
            {ev.capacity != null && <div><b>Capacity:</b> {ev.capacity}</div>}
            {ev.price != null && <div><b>Price:</b> {ev.price}</div>}
            {Array.isArray(ev.professors) && ev.professors.length > 0 && (
              <div>
                <b>Professors:</b>{" "}
                {ev.professors.map((p, i) => (
                  <span key={i} style={{ display: "inline-block", padding: "2px 8px", borderRadius: 999, background: "#f2f2f2", marginRight: 6, fontSize: 12 }}>
                    {p}
                  </span>
                ))}
              </div>
            )}
            {ev.description && <div style={{ color: "#333", fontSize: 14 }}>{ev.description}</div>}
          </>
        )}

        {isMine && (
          <div style={{ display: "grid", gap: 6, fontSize: 14 }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <span style={{ padding: "2px 8px", borderRadius: 999, background: "#f2f2f2" }}>
                <b>Kind:</b> {k || "-"}
              </span>
              {status && (
                <span style={{ padding: "2px 8px", borderRadius: 999, background: "#f2f2f2" }}>
                  <b>Status:</b> {status}
                </span>
              )}
              {regOn && (
                <span style={{ padding: "2px 8px", borderRadius: 999, background: "#f2f2f2" }}>
                  <b>Registered:</b> {fmt(regOn)}
                </span>
              )}
            </div>
            {(start || end) && (
              <div>
                {start && <div><b>Starts:</b> {fmt(start)}</div>}
                {end && <div><b>Ends:</b> {fmt(end)}</div>}
              </div>
            )}
            {(rFull || rEmail || rId) && (
              <div style={{ color: "#333" }}>
                {rFull && <div><b>Name:</b> {rFull}</div>}
                {rEmail && <div><b>Email:</b> {rEmail}</div>}
                {rId && <div><b>ID:</b> {rId}</div>}
              </div>
            )}
          </div>
        )}

        {/* Ratings Summary */}
        {!isMine && ev.totalRatings > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderTop: '1px solid #f0f0f0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <RatingStars rating={ev.averageRating} size={14} />
              <span style={{ fontSize: 12, color: '#666' }}>
                {ev.averageRating.toFixed(1)} ({ev.totalRatings} {ev.totalRatings === 1 ? 'rating' : 'ratings'})
              </span>
            </div>
            <button
              onClick={() => onViewRatings?.(ev)}
              style={{
                padding: "4px 8px",
                borderRadius: 6,
                border: "1px solid #ddd",
                background: "transparent",
                fontSize: 12,
                cursor: "pointer"
              }}
            >
              View Reviews
            </button>
          </div>
        )}

        {Array.isArray(vendors) && vendors.length > 0 && (
          <div>
            <b>Vendors:</b>
            <ul style={{ marginTop: 6, paddingLeft: 18 }}>
              {vendors.map((v, i) => (
                <li key={i} style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>{v?.name || v}</span>
                  {typeof v === "object" && (v.approved ? "✅" : "🕓")}
                </li>
              ))}
            </ul>
          </div>
        )}

        {ev.allowedRoles && ev.allowedRoles.length > 0 && (
          <div>
            <b>👥 Allowed Roles:</b>{" "}
            <span style={{ color: "#666" }}>
              {ev.allowedRoles.map(role => role.charAt(0).toUpperCase() + role.slice(1)).join(', ')}
            </span>
          </div>
        )}

        {isMine ? (
          <div style={{ marginTop: 8 }}>
            <button
              onClick={() => onUnregisterClick?.(ev)}
              style={{
                padding: "8px 12px",
                borderRadius: 8,
                border: "1px solid #ccc",
                background: "#b00020",
                color: "#fff",
              }}
            >
              Unregister
            </button>
          </div>
        ) : (
          ["workshop", "trip"].includes(k) && (
            <div style={{ marginTop: 8 }}>
              <button
                onClick={() => onRegisterClick?.(ev)}
                style={{
                  padding: "8px 12px",
                  borderRadius: 8,
                  border: "1px solid #ccc",
                  background: "#111",
                  color: "#fff",
                }}
              >
                Register
              </button>
            </div>
          )
        )}
      </div>
    </div>
  );
};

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
  const [mode, setMode] = useState("all");
  const [regWhen, setRegWhen] = useState("all");

  // Registration modal
  const [regOpen, setRegOpen] = useState(false);
  const [regErr, setRegErr] = useState("");
  const [regLoading, setRegLoading] = useState(false);
  const [regEvent, setRegEvent] = useState(null);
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

  // Enhanced load function with filtering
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
      } else {
        // All events with filters
        params = {
          search: q || undefined,
          type: type || undefined,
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
      }

      console.log('🔄 Loading events from:', url);
      const res = await fetch(url, { headers: authHeaders, credentials: "include" });
      
      if (mySeq !== reqSeq.current) return;
      if (res.status === 401) throw new Error("Unauthorized");

      const payload = await handleResponse(res);
      
      // Normalize response
      let normalized;
      if (mode === "mine") {
        normalized = {
          count: payload.registrations?.length || 0,
          page: 1,
          limit: limit,
          results: payload.registrations || []
        };
      } else {
        normalized = {
          count: payload.total || 0,
          page: payload.page || 1,
          limit: payload.limit || limit,
          results: payload.events || payload.results || []
        };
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
  
  // Debounced filter changes
  useEffect(() => {
    const id = setTimeout(() => load({ resetPage: true }), 500);
    return () => clearTimeout(id);
  }, [q, prof, location, dateFrom, dateTo, minRating, sortBy, sortOrder, mode]);

  // Registration handlers (same as before)
  const openRegisterFor = (ev) => {
    const k = (ev?.kind || ev?.type || "").toLowerCase();
    if (!["workshop", "trip"].includes(k)) return;

    const eventId = ev._id || ev.id;
    if (!eventId) {
      alert("Event id missing.");
      return;
    }

    setRegEvent({
      kind: k,
      eventId,
      eventName: ev.name || ev.title || ev.eventName || "",
    });

    const ud = JSON.parse(localStorage.getItem("userData") || "{}");
    setForm({
      fullName: `${ud.firstName || ""} ${ud.lastName || ""}`.trim(),
      email: ud.email || "",
      schoolId: ud.studentId || ud.staffId || "",
    });

    setRegErr("");
    setRegOpen(true);
  };

  const submitRegistration = async (e) => {
    e?.preventDefault?.();
    if (!regEvent) return;
    setRegLoading(true);
    setRegErr("");

    try {
      const res = await postRegistration({
        kind: regEvent.kind,
        eventId: regEvent.eventId,
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        schoolId: form.schoolId.trim(),
        eventName: regEvent.eventName,
      });
      
      const msg = res?.message || "Registered successfully!";
      alert(msg);

      setRegOpen(false);
      setMode("mine");
      setRegWhen("upcoming");
      load({ resetPage: true });
    } catch (error) {
      setRegErr(error?.message || "Failed to register");
    } finally {
      setRegLoading(false);
    }
  };

  const handleUnregister = async (reg) => {
    if (!reg?._id) return alert("Missing registration id");
    if (!window.confirm(`Unregister from ${reg.eventName || reg.name || "this event"}?`)) return;

    try {
      await deleteRegistration(reg._id);
      alert("Unregistered successfully!");
      load({ resetPage: true });
    } catch (e) {
      alert(e?.message || "Failed to unregister");
    }
  };

  const handleViewRatings = (event) => {
    // This will be implemented in Commit 3
    alert(`View ratings for: ${event.name}\n\nThis feature will be available in the next update!`);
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
    <div style={{ maxWidth: 1200, margin: "0 auto", padding: 16, display: "grid", gap: 16 }}>
      {/* Back Button */}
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

      {/* Header and Mode Toggle */}
      <div style={{ display: "grid", gap: 8 }}>
        <h1 style={{ margin: 0 }}>Events Explorer</h1>
        
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <button
            onClick={() => { setMode("all"); setPage(1); }}
            style={{
              padding: "6px 12px", borderRadius: 8, border: "1px solid #ddd",
              background: mode === "all" ? "#111" : "#fff", color: mode === "all" ? "#fff" : "#111"
            }}
          >
            All Events
          </button>
          <button
            onClick={() => { setMode("mine"); setPage(1); }}
            style={{
              padding: "6px 12px", borderRadius: 8, border: "1px solid #ddd",
              background: mode === "mine" ? "#111" : "#fff", color: mode === "mine" ? "#fff" : "#111"
            }}
          >
            My Registered
          </button>

          {mode === "mine" && (
            <div style={{ display: "flex", gap: 8, marginLeft: 8 }}>
              <select
                value={regWhen}
                onChange={(e) => setRegWhen(e.target.value)}
                style={{ padding: 10, borderRadius: 10, border: "1px solid #ddd" }}
              >
                <option value="all">All</option>
                <option value="upcoming">Upcoming</option>
                <option value="past">Past</option>
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Enhanced Filters - Only show for "All Events" mode */}
      {mode === "all" && (
        <div style={{ 
          border: "1px solid #eee", 
          borderRadius: 12, 
          padding: 16, 
          background: "#fafafa" 
        }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
            {/* Search */}
            <div>
              <label style={{ display: "block", fontSize: 12, marginBottom: 4, fontWeight: 600 }}>Search</label>
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Name, description, location..."
                style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #ddd" }}
              />
            </div>

            {/* Event Type */}
            <div>
              <label style={{ display: "block", fontSize: 12, marginBottom: 4, fontWeight: 600 }}>Event Type</label>
              <select
                value={type}
                onChange={(e) => { setType(e.target.value); if (e.target.value !== "workshop") setProf(""); }}
                style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #ddd" }}
              >
                <option value="">All types</option>
                <option value="bazaar">Bazaar</option>
                <option value="trip">Trip</option>
                <option value="conference">Conference</option>
                <option value="workshop">Workshop</option>
                <option value="gymSession">Gym Session</option>
              </select>
            </div>

            {/* Professor (only for workshops) */}
            {/* Professor (available for all event types) */}
<div>
  <label style={{ display: "block", fontSize: 12, marginBottom: 4, fontWeight: 600 }}>
    Professor
  </label>
  <input
    type="text"
    value={prof}
    onChange={(e) => setProf(e.target.value)}
    placeholder="Professor name..."
    style={{ 
      width: "100%", 
      padding: 10, 
      borderRadius: 8, 
      border: "1px solid #ddd"
    }}
  />
</div>

            {/* Location */}
            <div>
              <label style={{ display: "block", fontSize: 12, marginBottom: 4, fontWeight: 600 }}>Location</label>
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Filter by location..."
                style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #ddd" }}
              />
            </div>

            {/* Date From */}
            <div>
              <label style={{ display: "block", fontSize: 12, marginBottom: 4, fontWeight: 600 }}>From Date</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #ddd" }}
              />
            </div>

            {/* Date To */}
            <div>
              <label style={{ display: "block", fontSize: 12, marginBottom: 4, fontWeight: 600 }}>To Date</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #ddd" }}
              />
            </div>

            {/* Minimum Rating */}
            <div>
              <label style={{ display: "block", fontSize: 12, marginBottom: 4, fontWeight: 600 }}>Min Rating</label>
              <select
                value={minRating}
                onChange={(e) => setMinRating(e.target.value)}
                style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #ddd" }}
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
              <label style={{ display: "block", fontSize: 12, marginBottom: 4, fontWeight: 600 }}>Sort By</label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #ddd" }}
              >
                <option value="startDate">Event Date</option>
                <option value="name">Name</option>
                <option value="averageRating">Rating</option>
                <option value="createdAt">Date Created</option>
              </select>
            </div>

            {/* Sort Order */}
            <div>
              <label style={{ display: "block", fontSize: 12, marginBottom: 4, fontWeight: 600 }}>Order</label>
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #ddd" }}
              >
                <option value="asc">Ascending</option>
                <option value="desc">Descending</option>
              </select>
            </div>
          </div>

          {/* Filter Actions */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 16 }}>
            <div style={{ fontSize: 14, color: "#666" }}>
              {hasActiveFilters && "Active filters applied • "}
              Showing {data.results.length} of {data.count} events
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                onClick={clearFilters}
                disabled={!hasActiveFilters}
                style={{
                  padding: "8px 16px",
                  borderRadius: 8,
                  border: "1px solid #ddd",
                  background: "#fff",
                  cursor: hasActiveFilters ? "pointer" : "not-allowed",
                  opacity: hasActiveFilters ? 1 : 0.5
                }}
              >
                Clear Filters
              </button>
              <button
                onClick={() => load({ resetPage: true })}
                disabled={loading}
                style={{
                  padding: "8px 16px",
                  borderRadius: 8,
                  border: "1px solid #ddd",
                  background: "#111",
                  color: "#fff",
                  cursor: loading ? "not-allowed" : "pointer"
                }}
              >
                {loading ? "Applying..." : "Apply Filters"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Results per page */}
      <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 8 }}>
        <span style={{ fontSize: 14, color: "#666" }}>Results per page:</span>
        <select
          value={limit}
          onChange={(e) => { setLimit(parseInt(e.target.value)); setPage(1); }}
          style={{ padding: 8, borderRadius: 8, border: "1px solid #ddd" }}
        >
          {[12, 24, 36, 48].map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </div>

      {/* Error and Loading States */}
      {err && (
        <div style={{ 
          color: "#b00020", 
          padding: 12, 
          borderRadius: 8, 
          background: "#ffebee", 
          border: "1px solid #b00020" 
        }}>
          {err}
        </div>
      )}
      
      {loading && (
        <div style={{ 
          textAlign: "center", 
          padding: 40, 
          color: "#666",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 12
        }}>
          <div style={{ 
            width: 32, 
            height: 32, 
            border: "3px solid #f3f3f3", 
            borderTop: "3px solid #111", 
            borderRadius: "50%", 
            animation: "spin 1s linear infinite" 
          }}></div>
          Loading events...
        </div>
      )}

      {/* Events Grid */}
      {!loading && data.results.length > 0 ? (
        <>
          <div style={{ 
            display: "grid", 
            gap: 16, 
            gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))" 
          }}>
            {data.results.map((ev) => (
              <EventCard
                key={ev._id || ev.id || `${ev.kind || 'ev'}-${(ev.id || ev.name || Math.random()).toString()}`}
                ev={ev}
                onRegisterClick={openRegisterFor}
                onUnregisterClick={handleUnregister}
                onViewRatings={handleViewRatings}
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
              padding: "16px 0",
              borderTop: "1px solid #eee"
            }}>
              <div style={{ fontSize: 14, color: "#666" }}>
                Page {data.page} of {totalPages} • Total: {data.count} events
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  disabled={data.page <= 1 || loading}
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  style={{ 
                    padding: "8px 16px", 
                    borderRadius: 8, 
                    background: (data.page <= 1 || loading) ? "#f5f5f5" : "#111", 
                    color: (data.page <= 1 || loading) ? "#999" : "#fff", 
                    border: "none",
                    cursor: (data.page <= 1 || loading) ? "not-allowed" : "pointer"
                  }}
                >
                  Previous
                </button>
                <button
                  disabled={data.page >= totalPages || loading}
                  onClick={() => setPage(p => p + 1)}
                  style={{ 
                    padding: "8px 16px", 
                    borderRadius: 8, 
                    background: (data.page >= totalPages || loading) ? "#f5f5f5" : "#111", 
                    color: (data.page >= totalPages || loading) ? "#999" : "#fff", 
                    border: "none",
                    cursor: (data.page >= totalPages || loading) ? "not-allowed" : "pointer"
                  }}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      ) : (
        !loading && (
          <div style={{ 
            textAlign: "center", 
            padding: 60, 
            color: "#666",
            border: "2px dashed #ddd",
            borderRadius: 12
          }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>🔍</div>
            <h3 style={{ margin: "0 0 8px 0" }}>No events found</h3>
            <p style={{ margin: 0, color: "#999" }}>
              {mode === "mine" 
                ? "You haven't registered for any events yet."
                : "Try adjusting your search criteria or filters."
              }
            </p>
            {mode === "all" && hasActiveFilters && (
              <button
                onClick={clearFilters}
                style={{
                  marginTop: 16,
                  padding: "10px 20px",
                  borderRadius: 8,
                  border: "1px solid #ddd",
                  background: "#111",
                  color: "#fff",
                  cursor: "pointer"
                }}
              >
                Clear All Filters
              </button>
            )}
          </div>
        )
      )}

      {/* Registration Modal */}
      <Modal open={regOpen} onClose={() => setRegOpen(false)}>
        <h3 style={{ marginTop: 0 }}>Register for {regEvent?.eventName || regEvent?.eventId}</h3>
        <form onSubmit={submitRegistration} style={{ display: "grid", gap: 10 }}>
          <div style={{ display: "grid", gap: 6 }}>
            <label>Full name</label>
            <input
              value={form.fullName}
              onChange={(e) => setForm(f => ({ ...f, fullName: e.target.value }))}
              required
              style={{ padding: 10, borderRadius: 8, border: "1px solid #ddd" }}
            />
          </div>
          <div style={{ display: "grid", gap: 6 }}>
            <label>Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm(f => ({ ...f, email: e.target.value }))}
              required
              style={{ padding: 10, borderRadius: 8, border: "1px solid #ddd" }}
            />
          </div>
          <div style={{ display: "grid", gap: 6 }}>
            <label>Student/Staff ID</label>
            <input
              value={form.schoolId}
              onChange={(e) => setForm(f => ({ ...f, schoolId: e.target.value }))}
              required
              style={{ padding: 10, borderRadius: 8, border: "1px solid #ddd" }}
            />
          </div>

          {regErr && <div style={{ color: "#b00020" }}>{regErr}</div>}

          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <button
              type="button"
              onClick={() => setRegOpen(false)}
              disabled={regLoading}
              style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #ddd", background: "#fff" }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={regLoading}
              style={{ padding: "8px 12px", borderRadius: 8, border: "none", background: "#111", color: "#fff" }}
            >
              {regLoading ? "Submitting…" : "Submit"}
            </button>
          </div>
        </form>
      </Modal>

      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}