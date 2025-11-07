import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom"; // ← ADD THIS LINE


/** ================== CONFIG ================== **/
const API_ROOT = (import.meta?.env?.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");
const UPCOMING_URL  = `${API_ROOT}/api/secure/events/upcoming`;
const MY_REGS_MINE  = `${API_ROOT}/api/secure/registrations/mine`;
const REG_URL       = `${API_ROOT}/api/secure/registrations`;

/** ================== HELPERS ================== **/
// ========= tiny helpers =========
const sessionId =
  localStorage.getItem("sessionId") ||
  (JSON.parse(localStorage.getItem("userData") || "{}")?.sessionId ?? "");

const authHeaders = sessionId
  ? {
      "Content-Type": "application/json",
      Authorization: `Session ${sessionId}`,
      "x-session-id": sessionId,
      "session-id": sessionId, // legacy compatible
    }
  : { "Content-Type": "application/json" };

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
  // support different shapes: raw events & registration rows
  const start =
    ev.startDate ||
    ev.eventStartDate ||
    ev?.event?.startDate ||
    ev?.event?.eventStartDate;
  const end =
    ev.endDate ||
    ev.eventEndDate ||
    ev?.event?.endDate ||
    ev?.event?.eventEndDate;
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

// robust JSON handler (supports non-JSON + 204)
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

/** ================== API (SECURE) ================== **/
async function postRegistration({ kind, eventId, fullName, email, schoolId, eventName }) {
  // IMPORTANT: cookie-based auth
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
  return handleResponse(res); // could be null (204) or {ok:true}
}

/** ================== UI BITS ================== **/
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

const EventCard = ({ ev, onRegisterClick, onUnregisterClick, isMine }) => {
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

  const vendors =
    ev.vendors ||
    ev.eventVendors ||
    ev?.event?.vendors ||
    [];

  return (
    <div style={{ border: "1px solid #eee", borderRadius: 12, overflow: "hidden", display: "flex", flexDirection: "column" }}>
      <div style={{
        height: 120,
        background: `linear-gradient(135deg, ${tone}, #fff)`,
        display: "flex", alignItems: "flex-end", padding: 12
      }}>
        <div style={{ background: "#111", color: "#fff", padding: "2px 10px", borderRadius: 999, fontSize: 12 }}>
          {(k || "event").toUpperCase()}
        </div>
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

        {Array.isArray(vendors) && (
          <div>
            <b>Vendors:</b>
            {vendors.length === 0 ? (
              <span style={{ marginLeft: 6, color: "#666" }}>No vendors listed</span>
            ) : (
              <ul style={{ marginTop: 6, paddingLeft: 18 }}>
                {vendors.map((v, i) => (
                  <li key={i} style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>{v?.name || v}</span>
                    {typeof v === "object" && (v.approved ? "✅" : "🕓")}
                  </li>
                ))}
              </ul>
            )}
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

/** ================== PAGE ================== **/
export default function EventsExplorePage() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [type, setType] = useState("");              // '', bazaar, trip, conference, workshop
  const [prof, setProf] = useState("");              // when type==='workshop'
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(100);

  // 'all' = All Events, 'mine' = My Registered Events
  const [mode, setMode] = useState("all");
  const [regWhen, setRegWhen] = useState("all");     // 'all' | 'upcoming' | 'past'

  const [regOpen, setRegOpen] = useState(false);
  const [regErr, setRegErr] = useState("");
  const [regLoading, setRegLoading] = useState(false);
  const [regEvent, setRegEvent] = useState(null);    // { kind, eventId, eventName }
  const [form, setForm] = useState({ fullName: "", email: "", schoolId: "" });

  // data/state
  const [data, setData] = useState({ count: 0, page: 1, limit: 100, results: [] });
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  // debounce + request seq
  const qRef = useRef(q);
  const reqSeq = useRef(0);
  useEffect(() => { qRef.current = q; }, [q]);

  const totalPages = useMemo(
    () => Math.max(1, Math.ceil((data?.count || 0) / (data?.limit || limit))),
    [data, limit]
  );

  const openRegisterFor = (ev) => {
    const k = (ev?.kind || ev?.type || "").toLowerCase();
    if (!["workshop", "trip"].includes(k)) return;

    // IMPORTANT: always use ObjectId string for eventId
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
    setForm((f) => ({
      fullName: f.fullName || `${ud.firstName || ""} ${ud.lastName || ""}`.trim(),
      email: f.email || ud.email || "",
      schoolId: f.schoolId || ud.studentId || ud.staffId || "",
    }));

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
        eventId: regEvent.eventId, // ObjectId on backend
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        schoolId: form.schoolId.trim(),
        eventName: regEvent.eventName,
      });
      // When backend returns {message:"Already registered"}, still success UX
      const msg = res?.message || "Registered successfully!";
      alert(msg);

      setRegOpen(false);
      // Flip to "My Registered" and show upcoming for nice UX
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

  // Normalize server payloads
  const normalize = (payload, { fallbackLimit = 100 } = {}) => {
    if (payload && typeof payload === "object" && Array.isArray(payload.results)) {
      const { count = payload.results.length, page = 1, limit = fallbackLimit } = payload;
      return { count, page, limit, results: payload.results };
    }
    if (payload && typeof payload === "object" && Array.isArray(payload.events)) {
      return { count: payload.events.length, page: 1, limit: fallbackLimit, results: payload.events };
    }
    if (payload && typeof payload === "object" && Array.isArray(payload.registrations)) {
      return { count: payload.registrations.length, page: 1, limit: fallbackLimit, results: payload.registrations };
    }
    if (Array.isArray(payload)) {
      return { count: payload.length, page: 1, limit: fallbackLimit, results: payload };
    }
    return { count: 0, page: 1, limit: fallbackLimit, results: [] };
  };

  // Loader (separated for ALL vs MINE)
  const load = useCallback(async ({ resetPage } = {}) => {
    if (resetPage) setPage(1);

    const mySeq = ++reqSeq.current;
    setLoading(true);
    setErr("");

    try {
      let url, params;
      if (mode === "mine") {
        url = MY_REGS_MINE; // secure, scoped by backend to req.user
      } else {
        params = { type: type || undefined, page: resetPage ? 1 : page, limit };
        url = makeUrl(UPCOMING_URL, params);
      }

      const res = await fetch(url, { headers: authHeaders, credentials: "include" });
      if (mySeq !== reqSeq.current) return;

      if (res.status === 401) {
        throw new Error("Unauthorized");
      }
      

      const payload = await handleResponse(res);
      const normalized = normalize(payload, { fallbackLimit: limit });

      // IMPORTANT: when switching modes, do not retain old results
      setData({
        count: normalized.count,
        page: mode === "mine" ? 1 : (normalized.page || page),
        limit,
        results: normalized.results,
      });
    } catch (e) {
      if (mySeq !== reqSeq.current) return;
      setErr(e?.message || "Failed to load");
      setData({ count: 0, page: 1, limit, results: [] });
    } finally {
      if (mySeq === reqSeq.current) setLoading(false);
    }
  }, [page, limit, type, mode]);

  // initial & reactive loads
  useEffect(() => { load(); }, [load]);
  useEffect(() => { load(); }, [page, limit, type, mode, load]);
  useEffect(() => {
    const id = setTimeout(() => load({ resetPage: true }), 300);
    return () => clearTimeout(id);
  }, [q, prof, mode, load]);

  // client-side filters for view only
  const filteredResults = useMemo(() => {
    const rows = Array.isArray(data?.results) ? data.results : [];
    const safe = (v) => (v ?? "").toString().toLowerCase().trim();

    const term = safe(q);
    const wantType = safe(type);
    const wantProf = wantType === "workshop" ? safe(prof) : "";

    return rows.filter(item => {
      const isMine = mode === "mine";

      const name   = safe(isMine ? item?.eventName : item?.name);
      const evType = safe(isMine ? item?.kind      : (item?.type ?? item?.kind));
      const professorStr = isMine
        ? ""
        : (Array.isArray(item?.professors) ? item.professors.map(safe).join(" | ") : safe(item?.professor));

      if (wantType && evType !== wantType) return false;
      if (!isMine && wantProf && !professorStr.includes(wantProf)) return false;

      if (term) {
        const ok = name.includes(term) || evType.includes(term) || (!isMine && professorStr.includes(term));
        if (!ok) return false;
      }

      if (isMine) {
        const past = isPastEvent(item);
        if (regWhen === "past" && !past) return false;
        if (regWhen === "upcoming" && past) return false;
      }

      return true;
    });
  }, [data?.results, q, type, prof, mode, regWhen]);

  /** ================== RENDER ================== **/
  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: 16, display: "grid", gap: 16 }}>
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
      <div style={{ display: "grid", gap: 8 }}>
        <h1 style={{ margin: 0 }}>Events</h1>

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

        <div style={{ display: "grid", gridTemplateColumns: "1.5fr 0.8fr 0.8fr 0.4fr", gap: 8 }}>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search events or professors…"
            style={{ padding: 10, borderRadius: 10, border: "1px solid #ddd" }}
          />

          <select
            value={type}
            onChange={(e) => { setType(e.target.value); if (e.target.value !== "workshop") setProf(""); }}
            style={{ padding: 10, borderRadius: 10, border: "1px solid #ddd" }}
          >
            <option value="">All types</option>
            <option value="bazaar">Bazaar</option>
            <option value="trip">Trip</option>
            <option value="conference">Conference</option>
            <option value="workshop">Workshop</option>
          </select>

          <input
            type="text"
            value={type === "workshop" ? prof : ""}
            onChange={(e) => setProf(e.target.value)}
            placeholder="Professor (workshops)"
            disabled={type !== "workshop"}
            style={{ padding: 10, borderRadius: 10, border: "1px solid #ddd", opacity: type === "workshop" ? 1 : 0.5 }}
          />

          <select
            value={limit}
            onChange={(e) => { setLimit(parseInt(e.target.value, 10)); setPage(1); }}
            style={{ padding: 10, borderRadius: 10, border: "1px solid #ddd" }}
          >
            {[10, 20, 24, 30, 50].map((n) => <option key={n} value={n}>{n}/page</option>)}
          </select>
        </div>
        <div style={{ height: 2, background: "#eee", marginTop: 6 }} />
      </div>

      {err && <div style={{ color: "#b00020" }}>{err}</div>}
      {loading && <div style={{ color: "#666" }}>Loading…</div>}

      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
        {filteredResults.length > 0 ? (
          filteredResults.map((ev) => (
            <EventCard
              key={ev._id || ev.id || `${ev.kind || 'ev'}-${(ev.id || ev.name || Math.random()).toString()}`}
              ev={ev}
              onRegisterClick={openRegisterFor}
              onUnregisterClick={handleUnregister}
              isMine={mode === "mine"}
            />
          ))
        ) : (!loading && !err) ? (
          <div style={{ color: "#666" }}>No events found.</div>
        ) : null}
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ fontSize: 13, color: "#666" }}>
          Total: {data?.count || 0} · Page {data?.page || page} of {totalPages}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            disabled={(data?.page || page) <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            style={{ padding: "8px 12px", borderRadius: 8, background: ((data?.page || page) <= 1 || loading) ? "#aaa" : "#111", color: "#fff", border: "none" }}
          >
            Prev
          </button>
          <button
            disabled={(data?.page || page) >= totalPages || loading}
            onClick={() => setPage((p) => p + 1)}
            style={{ padding: "8px 12px", borderRadius: 8, background: ((data?.page || page) >= totalPages || loading) ? "#aaa" : "#111", color: "#fff", border: "none" }}
          >
            Next
          </button>
        </div>
      </div>

      <Modal open={regOpen} onClose={() => setRegOpen(false)}>
        <h3 style={{ marginTop: 0 }}>Register for {regEvent?.eventName || regEvent?.eventId}</h3>
        <form onSubmit={submitRegistration} style={{ display: "grid", gap: 10 }}>
          <div style={{ display: "grid", gap: 6 }}>
            <label>Full name</label>
            <input
              value={form.fullName}
              onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
              required
              style={{ padding: 10, borderRadius: 8, border: "1px solid #ddd" }}
            />
          </div>
          <div style={{ display: "grid", gap: 6 }}>
            <label>Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              required
              style={{ padding: 10, borderRadius: 8, border: "1px solid #ddd" }}
            />
          </div>
          <div style={{ display: "grid", gap: 6 }}>
            <label>Student/Staff ID</label>
            <input
              value={form.schoolId}
              onChange={(e) => setForm((f) => ({ ...f, schoolId: e.target.value }))}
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
    </div>
  );
}
