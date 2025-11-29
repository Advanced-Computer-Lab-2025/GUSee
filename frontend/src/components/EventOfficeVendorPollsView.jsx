import React, { useEffect, useState } from 'react';

const API_ROOT = (import.meta?.env?.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");
const sessionId = localStorage.getItem("sessionId") || "";

const authHeaders = sessionId
  ? {
      "Content-Type": "application/json",
      Authorization: `Session ${sessionId}`,
      "x-session-id": sessionId,
      "session-id": sessionId,
    }
  : {
      "Content-Type": "application/json",
    };


export default function EventOfficeVendorPollsView() {
  const [vendors, setVendors] = useState([]);
  const [events, setEvents] = useState([]);
  const [selectedVendorIds, setSelectedVendorIds] = useState([]);
  const [eventId, setEventId] = useState('');
  const [boothStart, setBoothStart] = useState('');
  const [boothEnd, setBoothEnd] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [maxVotesPerUser, setMaxVotesPerUser] = useState(1);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [selectedEventId, setSelectedEventId] = useState('');
const [boothSlotLabel, setBoothSlotLabel] = useState(''); // e.g. "Day 1 – 10:00–14:00"
const [pollEndDate, setPollEndDate] = useState('');       // when voting closes
const [pollStartDate, setPollStartDate] = useState('');

  // load vendors
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API_ROOT}/api/vendor`, {
          headers: authHeaders,
          credentials: 'include',
        });
  
        const data = await res.json();
  
        if (!res.ok) {
          console.error('Failed to load vendors, server said:', data);
          throw new Error(data.message || `Failed to load vendors (${res.status})`);
        }
  
        setVendors(data.vendors || data || []);
      } catch (err) {
        console.error('Failed to load vendors:', err);
        setVendors([]); // keep UI stable
      }
    })();
  }, []);
  
  // load events (you may want only bazaars or upcoming events)
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API_ROOT}/api/secure/events/admin`, {
          headers: authHeaders,
          credentials: 'include'
        });
        const data = await res.json();
        const allEvents = [
          ...(data.results?.bazaar || []),
          ...(data.results?.trip || []),
          ...(data.results?.conference || []),
          ...(data.results?.workshop || []),
        ];
        setEvents(allEvents);
      } catch (err) {
        console.error('Failed to load events:', err);
      }
    })();
  }, []);

  const toggleVendor = (id) => {
    setSelectedVendorIds((prev) =>
      prev.includes(id) ? prev.filter(v => v !== id) : [...prev, id]
    );
  };

  const handleCreatePoll = async (e) => {
    e.preventDefault();
    setMessage('');
  
    if (!selectedEventId || !boothSlotLabel || !pollEndDate || selectedVendorIds.length === 0) {
      setMessage('Please select event, booth slot, poll end time, and at least one vendor.');
      return;
    }
  
    const selectedEvent = events.find(ev => ev._id === selectedEventId);
  
    const titleToSend =
      title ||
      `${selectedEvent?.name || 'Event'} – Booth Slot Poll (${boothSlotLabel})`;
  
    const descriptionToSend =
      description ||
      `Vote which vendor should get a booth for ${selectedEvent?.name || 'this event'} during: ${boothSlotLabel}.`;
  
    const vendorsPayload = vendors
      .filter(v => selectedVendorIds.includes(v._id))
      .map(v => ({
        vendorId: v._id,
        description: `${v.companyName} booth request`
      }));
  
    try {
      setLoading(true);
      const res = await fetch(`${API_ROOT}/api/polls`, {
        method: 'POST',
        headers: authHeaders,
        credentials: 'include',
        body: JSON.stringify({
          title: titleToSend,
          description: descriptionToSend,
          vendors: vendorsPayload,
          startDate: pollStartDate || new Date().toISOString(),
          endDate: pollEndDate,
          maxVotesPerUser: Number(maxVotesPerUser) || 1,
          allowMultipleVotes: (Number(maxVotesPerUser) || 1) > 1
        })
        
      });
  
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to create poll');
  
      setMessage('Poll created successfully ✅');
      // Reset if you want
      setSelectedVendorIds([]);
      setBoothSlotLabel('');
      setPollEndDate('');
      setTitle('');
      setDescription('');
    } catch (err) {
      setMessage(err.message || 'Failed to create poll');
    } finally {
      setLoading(false);
    }
  };
  

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <h2>🗳️ Create Vendor Booth Poll</h2>
      {message && (
        <div style={{
          padding: 10,
          borderRadius: 8,
          border: '1px solid #ddd',
          background: message.includes('successfully') ? '#ECFDF5' : '#FEF2F2',
          color: message.includes('successfully') ? '#166534' : '#B91C1C'
        }}>
          {message}
        </div>
      )}

      <form onSubmit={handleCreatePoll} style={{ display: 'grid', gap: 12, maxWidth: 600 }}>
        <label>
          Poll Title
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Vendor Poll for Spring Bazaar"
            style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid #ddd' }}
          />
        </label>

        <label>
          Description
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Students and staff, please vote which vendor you prefer for this booth slot."
            style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid #ddd', minHeight: 80 }}
          />
        </label>

        <label>
  Event / Bazaar
  <select
    value={selectedEventId}
    onChange={(e) => setSelectedEventId(e.target.value)}
    style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid #ddd' }}
  >
    <option value="">Select event</option>
    {events.map(ev => (
      <option key={ev._id} value={ev._id}>
        {ev.name} ({new Date(ev.startDate).toLocaleDateString()})
      </option>
    ))}
  </select>
</label>

<label>
  Booth Slot (same for all vendors)
  <input
    value={boothSlotLabel}
    onChange={(e) => setBoothSlotLabel(e.target.value)}
    placeholder="e.g. Day 1 – 10:00–14:00"
    style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid #ddd' }}
  />
</label>
<label>
  Poll Starts At
  <input
    type="datetime-local"
    value={pollStartDate}
    onChange={(e) => setPollStartDate(e.target.value)}
    style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid #ddd' }}
  />
</label>


<label>
  Poll Ends At
  <input
    type="datetime-local"
    value={pollEndDate}
    onChange={(e) => setPollEndDate(e.target.value)}
    style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid #ddd' }}
  />
</label>


        <label>
          Max Votes Per User
          <input
            type="number"
            min="1"
            value={maxVotesPerUser}
            onChange={(e) => setMaxVotesPerUser(e.target.value)}
            style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid #ddd' }}
          />
        </label>

        <div>
          <div style={{ fontWeight: 600, marginBottom: 4 }}>
            Vendors (select those requesting booths for this duration)
          </div>
          {vendors.length === 0 ? (
            <div style={{ color: '#6B7280', fontSize: 14 }}>
              No vendors found. Make sure vendor accounts / companies are created first.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 6, maxHeight: 200, overflowY: 'auto', border: '1px solid #eee', borderRadius: 8, padding: 8 }}>
              {vendors.map(v => (
                <label key={v._id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
                  <input
                    type="checkbox"
                    checked={selectedVendorIds.includes(v._id)}
                    onChange={() => toggleVendor(v._id)}
                  />
                  <span>{v.companyName} <span style={{ color: '#6B7280' }}>({v.email})</span></span>
                </label>
              ))}
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={loading}
          style={{
            padding: '10px 16px',
            borderRadius: 8,
            border: 'none',
            background: '#111',
            color: '#fff',
            fontWeight: 600,
            cursor: loading ? 'not-allowed' : 'pointer',
            opacity: loading ? 0.7 : 1
          }}
        >
          {loading ? 'Creating Poll…' : 'Create Poll'}
        </button>
      </form>
    </div>
  );
}