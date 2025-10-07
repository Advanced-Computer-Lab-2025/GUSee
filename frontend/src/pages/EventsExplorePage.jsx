import React, { useEffect, useMemo, useRef, useState } from "react";

// ========= config (uses your API) =========
const API_ROOT = (import.meta?.env?.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");
const UPCOMING_URL = `${API_ROOT}/api/secure/events/upcoming`;
const SEARCH_URL   = `${API_ROOT}/api/secure/events/search`;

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
const EventCard = ({ ev }) => {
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
        <div style={{ fontWeight: 700, fontSize: 16 }}>{ev.name}</div>
        {ev.location && <div><b>Location:</b> {ev.location}</div>}
        <div><b>Starts:</b> {fmt(ev.startDate)}</div>
        <div><b>Ends:</b> {fmt(ev.endDate)}</div>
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
  useEffect(() => { qRef.current = q; }, [q]);

  const totalPages = useMemo(
    () => Math.max(1, Math.ceil((data?.count || 0) / (data?.limit || limit))),
    [data, limit]
  );

  // loader: if user typed something in q, use /search. Otherwise /upcoming
  const load = async ({ resetPage } = {}) => {
    if (resetPage) setPage(1);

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
      type: type || undefined,
      prof: type === "workshop" ? (prof || undefined) : undefined,
      page: resetPage ? 1 : page,
      limit
    };

    const isSearching = !!qRef.current; // behave like Facebook: typing switches to search

    try {
      const url = isSearching ? makeUrl(SEARCH_URL, paramsSearch) : makeUrl(UPCOMING_URL, paramsUpcoming);
      const res = await fetch(url, { headers: authHeaders, credentials: "include" });
      const text = await res.text();
      let json;
      try { json = JSON.parse(text); } catch { /* ignore */ }

      if (!res.ok) throw new Error(json?.message || text || `HTTP ${res.status}`);
      setData(json || { count: 0, page: 1, limit, results: [] });
    } catch (e) {
      setErr(e?.message || "Failed to load");
      setData({ count: 0, page: 1, limit, results: [] });
    } finally {
      setLoading(false);
    }
  };

  // initial load (upcoming)
  useEffect(() => { load(); /* eslint-disable react-hooks/exhaustive-deps */ }, []);

  // re-load when page/limit/type/from/to change (but ignore q here to debounce it separately)
  useEffect(() => { load(); /* eslint-disable react-hooks/exhaustive-deps */ }, [page, limit, type, from, to]);

  // debounce q changes (300ms)
  useEffect(() => {
    const id = setTimeout(() => load({ resetPage: true }), 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line
  }, [q, prof]);

  // UI
  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: 16, display: "grid", gap: 16 }}>
      {/* top bar like Facebook Events */}
      <div style={{ display: "grid", gap: 8 }}>
        <h1 style={{ margin: 0 }}>Events</h1>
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
        {Array.isArray(data?.results) && data.results.length > 0 ? (
          data.results.map((ev) => <EventCard key={`${ev.kind}-${ev.id}`} ev={ev} />)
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
    </div>
  );
}
