import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";

// ========= config (uses your API) =========
const API_ROOT = (import.meta?.env?.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");
const UPCOMING_URL = `${API_ROOT}/api/secure/events/upcoming`;
const SEARCH_URL   = `${API_ROOT}/api/secure/events/search`;
const MY_REGS_MINE = `${API_ROOT}/api/secure/registrations/mine`;

// //req 27
const REG_URL = `${API_ROOT}/api/secure/registrations`;
async function deleteRegistration(id) {
  const res = await fetch(`${REG_URL}/${id}`, {
    method: "DELETE",
    headers: authHeaders,
    credentials: "include",
  });
  if (!res.ok) throw new Error("Failed to unregister");
  return res.json();
}
async function postRegistration({ kind, eventId, fullName, email, schoolId, eventName }) {
  const res = await fetch(REG_URL, {
    method: "POST",
    headers: { ...authHeaders, "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ kind, eventId, fullName, email, schoolId, eventName }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.message || "Registration failed");
  return json;
}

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

const toISODate = (yyyy_mm_dd) =>
  yyyy_mm_dd ? new Date(`${yyyy_mm_dd}T00:00:00.000Z`).toISOString() : undefined;

const fmt = (s) => (s ? new Date(s).toLocaleString() : "-");

// ========= card component =========
const EventCard = ({ ev, onRegisterClick, onUnregisterClick, hideRegister }) => {
  const k = (ev.kind || ev.type || "").toLowerCase();
  const name = ev.name || ev.eventName || "Untitled";
  const isWorkshopOrTrip = ["workshop", "trip"].includes(k);
  const tone =
    ev.kind === "bazaar" ? "#EDE9FE" :
    ev.kind === "trip" ? "#FEF3C7" :
    ev.kind === "conference" ? "#DBEAFE" : "#DCFCE7";

  return (
    <div style={{ border: "1px solid #eee", borderRadius: 12, overflow: "hidden", display: "flex", flexDirection: "column" }}>
      {/* header / cover */}
      <div style={{
        height: 120,
        background: `linear-gradient(135deg, ${tone}, #fff)`,
        display: "flex", alignItems: "flex-end", padding: 12
      }}>
        <div style={{ background: "#111", color: "#fff", padding: "2px 10px", borderRadius: 999, fontSize: 12 }}>
          {ev.kind?.toUpperCase() || "EVENT"}
        </div>
      </div>

      {/* body */}
      <div style={{ padding: 12, display: "grid", gap: 6 }}>
        <div style={{ fontWeight: 700, fontSize: 16 }}>{name}</div>
        {ev.location && <div><b>Location:</b> {ev.location}</div>}
        {ev.startDate && <div><b>Starts:</b> {fmt(ev.startDate)}</div>}
        {ev.endDate && <div><b>Ends:</b> {fmt(ev.endDate)}</div>}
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

        {/* Action area */}
        {/* If we're on "My Registered", show Unregister */}
        {hideRegister ? (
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
          // Otherwise show Register only for workshop/trip
          isWorkshopOrTrip && (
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

        {/* Vendors for bazaars */}
        {ev.kind === "bazaar" && Array.isArray(ev.vendors) && (
          <div>
            <b>Vendors:</b>
            {ev.vendors.length === 0 ? (
              <span style={{ marginLeft: 6, color: "#666" }}>No vendors listed</span>
            ) : (
              <ul style={{ marginTop: 6, paddingLeft: 18 }}>
                {ev.vendors.map((v, i) => (
                  <li key={i} style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>{v?.name || v}</span>
                    {typeof v === "object" && (v.approved ? "✅" : "🕓")}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

   
// --- Normalize any backend response shape to one consistent shape ---
function normalize(payload, { fallbackLimit = 100 } = {}) {
  // Case 1: already in desired shape
  if (payload && typeof payload === 'object' && Array.isArray(payload.results)) {
    const { count = payload.results.length, page = 1, limit = fallbackLimit } = payload;
    return { count, page, limit, results: payload.results };
    }
  // Case 2: server returns { events: [...] }
  if (payload && typeof payload === 'object' && Array.isArray(payload.events)) {
    return { count: payload.events.length, page: 1, limit: fallbackLimit, results: payload.events };
  }
   // Case 2.5: server returns { registrations: [...] } for "my events"
   if (payload && typeof payload === 'object' && Array.isArray(payload.registrations)) {
    return { count: payload.registrations.length, page: 1, limit: fallbackLimit, results: payload.registrations };
  }
  // Case 3: bare array
  if (Array.isArray(payload)) {
    return { count: payload.length, page: 1, limit: fallbackLimit, results: payload };
  }
  // Fallback
  return { count: 0, page: 1, limit: fallbackLimit, results: [] };
}
// ========= main page =========
export default function EventsExplorePage() {
  // UI state
  const [q, setQ] = useState("");               // event/prof name
  const [type, setType] = useState("");         // '', bazaar, trip, conference, workshop
  const [prof, setProf] = useState("");         // only used when type==='workshop'
  const [from, setFrom] = useState("");         // yyyy-mm-dd
  const [to, setTo]   = useState("");           // yyyy-mm-dd
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(100);
// 'all' = All Events, 'mine' = My Registered Events
 const [mode, setMode] = useState('all');
// const [myIds, setMyIds] = useState(null);        // Set of eventId strings
// const [myKeyMap, setMyKeyMap] = useState(null);  // Map of `${kind}:${eventId}` => true
const [regOpen, setRegOpen] = useState(false);
const [regErr, setRegErr] = useState("");
const [regLoading, setRegLoading] = useState(false);
const [regEvent, setRegEvent] = useState(null); // { kind, id, name }
const [form, setForm] = useState({ fullName: "", email: "", schoolId: "" });

function openRegisterFor(ev) {
  // only for workshop or trip
  const k = (ev?.kind || ev?.type || "").toLowerCase();
  if (!["workshop", "trip"].includes(k)) return; // ignore other kinds
  setRegEvent({ kind: k, eventId: ev._id || ev.id, eventName: ev.name || "" });
  // if you want to prefill from userData:
  const ud = JSON.parse(localStorage.getItem("userData") || "{}");
  setForm((f) => ({
    fullName: f.fullName || `${ud.firstName || ""} ${ud.lastName || ""}`.trim(),
    email: f.email || ud.email || "",
    schoolId: f.schoolId || ud.studentId || ud.staffId || "",
  }));
  setRegErr("");
  setRegOpen(true);
}

async function submitRegistration(e) {
  e?.preventDefault?.();
  if (!regEvent) return;
  setRegLoading(true);
  setRegErr("");
  try {
    await postRegistration({
      kind: regEvent.kind,
      eventId: regEvent.eventId,
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      schoolId: form.schoolId.trim(),
      eventName: regEvent.eventName,
    });
    setRegOpen(false);
    alert("Registered successfully!");
    setMode('mine');
    load({ resetPage: true });

  } catch (err) {
    setRegErr(err?.message || "Failed to register");
  } finally {
    setRegLoading(false);
  }
}
// --- UNREGISTER HANDLER (Step 3) ---
async function handleUnregister(reg) {
  if (!reg?._id) return alert("Missing registration id");
  if (!window.confirm(`Unregister from ${reg.eventName || reg.name || "this event"}?`)) return;

  try {
    const res = await fetch(`${REG_URL}/${reg._id}`, {
      method: "DELETE",
      headers: authHeaders,
      credentials: "include",
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json?.message || "Failed to unregister");

    alert("Unregistered successfully!");
    // Refresh the list so “My Registered” updates immediately
    load({ resetPage: true });
  } catch (e) {
    alert(e?.message || "Failed to unregister");
  }
}


  // data
  const [data, setData] = useState({ count: 0, page: 1, limit: 100, results: [] });
  // after: const [data, setData] = useState(...)
useEffect(() => {
  // This shows exactly what the backend returned
  console.log('[EventsExplore] payload:', data);
}, [data]);

  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  // search debounce
  const qRef = useRef(q);
  const reqSeq = useRef(0); // sequence token to ignore stale responses

  useEffect(() => { qRef.current = q; }, [q]);

  const totalPages = useMemo(
    () => Math.max(1, Math.ceil((data?.count || 0) / (data?.limit || limit))),
    [data, limit]
  );

  // loader: if user typed something in q, use /search. Otherwise /upcoming
  const load = useCallback(async ({ resetPage } = {}) => {
    if (resetPage) setPage(1);
  
    const mySeq = ++reqSeq.current;
    setLoading(true);
    setErr("");
  
    const paramsUpcoming = {
      type: type || undefined,
      from: from ? toISODate(from) : undefined,
      to: to ? toISODate(to) : undefined,
      page: resetPage ? 1 : page,
      limit
    };
  
    const paramsSearch = {
      q: qRef.current || undefined,
      type: type || undefined,   // if backend supports 'type'
      kind: type || undefined,   // if backend uses 'kind'
      prof: type === "workshop" ? (prof || undefined) : undefined,
      page: resetPage ? 1 : page,
      limit
    };
  
    // Keep server-side search OFF to avoid “extra cards” issue
  // Always load UPCOMING; search stays client-side
// choose endpoint
let url;
if (mode === "mine") {
  // Only my registrations
  url = MY_REGS_MINE;
} else {
  // Keep your existing behavior for "All"
  // (you can keep paramsSearch around if you want later)
  url = makeUrl(UPCOMING_URL, paramsUpcoming);
}

try {
  const res = await fetch(url, { headers: authHeaders, credentials: "include" });

  if (mySeq !== reqSeq.current) return;

  if (res.status === 401) {
    localStorage.setItem("postLoginRedirect", window.location.pathname + window.location.search);
    window.location.href = "/login";
    return;
  }

  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch {}

  if (!res.ok) throw new Error(json?.message || text || `HTTP ${res.status}`);

  // normalize per-mode
  if (mode === "mine") {
    // backend returns { registrations: [...] }
    setData({
      count: (json?.registrations || []).length,
      page: 1,
      limit,
      results: json?.registrations || []
    });
  } else {
    setData(normalize(json, { fallbackLimit: limit }));
  }
} catch (e) {
  if (mySeq !== reqSeq.current) return;
  setErr(e?.message || "Failed to load");
  setData({ count: 0, page: 1, limit, results: [] });
} finally {
  if (mySeq === reqSeq.current) setLoading(false);
}

  }, [page, limit, type, prof, from, to,mode]);
  

// initial load
useEffect(() => { load(); }, [load]);

// reload on controlled changes (leave q/prof to debounced effect)
useEffect(() => { load(); }, [page, limit, type, from, to, mode, load]);

// debounce q/prof
useEffect(() => {
  const id = setTimeout(() => load({ resetPage: true }), 300);
  return () => clearTimeout(id);
}, [q, prof, mode, load]);
// Load my registrations when entering "My Registered" tab (and once on first mount)
// useEffect(() => {
//   let mounted = true;
//   (async () => {
//     try {
//       // If you want them available also in "All", you can fetch regardless of mode
//       const { ids, map } = await apiFetchMyRegistrationIds();
//       if (!mounted) return;
//       setMyIds(ids);
//       setMyKeyMap(map);
//     } catch (e) {
//       // optional: console.warn('fetch my regs failed', e);
//       setMyIds(new Set());
//       setMyKeyMap(new Map());
//     }
//   })();
//   return () => { mounted = false; };
// }, [mode]); // or [] if you want only once on mount


const filteredResults = useMemo(() => {
  const rows = Array.isArray(data?.results) ? data.results : [];
  const safe = (v) => (v ?? "").toString().toLowerCase().trim();

  const term = safe(q);
  const wantType = safe(type);
  const wantProf = wantType === "workshop" ? safe(prof) : "";

  return rows.filter(item => {
    const isReg = mode === "mine";

    const name   = safe(isReg ? item?.eventName : item?.name);
    const evType = safe(isReg ? item?.kind      : (item?.type ?? item?.kind));
    const professorStr = isReg
      ? ""
      : (Array.isArray(item?.professors) ? item.professors.map(safe).join(" | ") : safe(item?.professor));

    if (wantType && evType !== wantType) return false;
    if (!isReg && wantProf && !professorStr.includes(wantProf)) return false;

    if (term) {
      const ok = name.includes(term) || evType.includes(term) || (!isReg && professorStr.includes(term));
      if (!ok) return false;
    }
    return true;
  });
}, [data?.results, q, type, prof, mode]);



  // UI
  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: 16, display: "grid", gap: 16 }}>
      {/* top bar like Facebook Events */}
      <div style={{ display: "grid", gap: 8 }}>
        <h1 style={{ margin: 0 }}>Events</h1>
         {/* mode tabs */}
  <div style={{ display: "flex", gap: 8 }}>
    <button
      onClick={() => { setMode('all'); setPage(1); }}
      style={{
        padding: "6px 12px",
        borderRadius: 8,
        border: "1px solid #ddd",
        background: mode === 'all' ? "#111" : "#fff",
        color: mode === 'all' ? "#fff" : "#111",
        cursor: "pointer"
      }}
    >
      All Events
    </button>
    <button
      onClick={() => { setMode('mine'); setPage(1); }}
      style={{
        padding: "6px 12px",
        borderRadius: 8,
        border: "1px solid #ddd",
        background: mode === 'mine' ? "#111" : "#fff",
        color: mode === 'mine' ? "#fff" : "#111",
        cursor: "pointer"
      }}
    >
      My Registered
    </button>
  </div>
        <div style={{ display: "grid", gridTemplateColumns: "1.5fr 0.8fr 0.8fr 0.5fr 0.5fr 0.4fr", gap: 8 }}>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search events or professors…"
            style={{ padding: 10, borderRadius: 10, border: "1px solid #ddd" }}
          />

          <select value={type} onChange={(e) => { setType(e.target.value); if (e.target.value !== "workshop") setProf(""); }}
                  style={{ padding: 10, borderRadius: 10, border: "1px solid #ddd" }}>
            <option value="">All types</option>
            <option value="bazaar">Bazaar</option>
            <option value="trip">Trip</option>
            <option value="conference">Conference</option>
            <option value="workshop">Workshop</option>
          </select>

          <input type="text"
            value={type === "workshop" ? prof : ""}
            onChange={(e) => setProf(e.target.value)}
            placeholder="Professor (workshops)"
            disabled={type !== "workshop"}
            style={{ padding: 10, borderRadius: 10, border: "1px solid #ddd", opacity: type === "workshop" ? 1 : 0.5 }}
          />

          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)}
                 style={{ padding: 10, borderRadius: 10, border: "1px solid #ddd" }}/>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)}
                 style={{ padding: 10, borderRadius: 10, border: "1px solid #ddd" }}/>

          <select value={limit} onChange={(e) => { setLimit(parseInt(e.target.value, 10)); setPage(1); }}
                  style={{ padding: 10, borderRadius: 10, border: "1px solid #ddd" }}>
            {[10, 20, 24, 30, 50].map((n) => <option key={n} value={n}>{n}/page</option>)}
          </select>
        </div>
        <div style={{ height: 2, background: "#eee", marginTop: 6 }} />
      </div>

      {/* results grid like Facebook */}
      {err && <div style={{ color: "#b00020" }}>{err}</div>}
      {loading && <div style={{ color: "#666" }}>Loading…</div>}

      <div style={{
  display: "grid",
  gap: 16,
  gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))"
}}>
{filteredResults.length > 0 ? (
  filteredResults.map((ev) => (
    <EventCard
      key={ev._id || ev.id || `${ev.kind || 'ev'}-${(ev.id || ev.name || Math.random()).toString()}`}
      ev={ev}
      onRegisterClick={openRegisterFor}
      onUnregisterClick={handleUnregister}   
      hideRegister={mode === "mine"}
    />
  ))
) : (!loading && !err) ? (
  <div style={{ color: "#666" }}>No events found.</div>
) : null}



</div>

      {/* pagination */}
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
