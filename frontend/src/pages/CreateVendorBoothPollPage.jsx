import React, { useEffect, useState } from 'react';
import './CreateVendorBoothPollPage.css';
import { API_BASE, getSessionId } from '../services/api';

const CreateVendorBoothPollPage = () => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [vendors, setVendors] = useState([]);
  const [selectedVendorIds, setSelectedVendorIds] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    if (startDate && endDate) fetchVendors(startDate, endDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDate, endDate]);

  const fetchVendors = async (sDate, eDate) => {
    try {
      const sessionId = getSessionId();
      // include startDate & endDate as query params so helper filters by overlapping applications
      const url = new URL(`${API_BASE}/vendor-booth-polls/helpers/vendors/list`);
      if (sDate && eDate) {
        url.searchParams.set('startDate', sDate);
        url.searchParams.set('endDate', eDate);
      }
      const res = await fetch(url.toString(), {
        method: 'GET',
        headers: { 'session-id': sessionId || '' }
      });
      const data = await res.json();
      if (data && data.success) setVendors(data.vendors || []);
    } catch (err) {
      console.error('fetchVendors error', err);
    }
  };

  const toggleVendor = (id) => {
    setSelectedVendorIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage(null);
    if (!title || !startDate || !endDate || selectedVendorIds.length === 0) {
      setMessage({ type: 'error', text: 'Fill title, duration and select at least one vendor.' });
      return;
    }
    setLoading(true);
    try {
      const sessionId = getSessionId();
      const res = await fetch(`${API_BASE}/vendor-booth-polls`, {
        method: 'POST',
        headers: {
          'session-id': sessionId || '',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          title,
          description,
          startDate,
          endDate,
          vendorIds: selectedVendorIds
        })
      });
      const data = await res.json();
      if (data && data.success) {
        setMessage({ type: 'success', text: 'Poll created.' });
        setTitle(''); setDescription(''); setStartDate(''); setEndDate(''); setSelectedVendorIds([]);
      } else {
        setMessage({ type: 'error', text: data?.message || 'Failed to create poll' });
      }
    } catch (err) {
      console.error('create poll error', err);
      setMessage({ type: 'error', text: 'Server error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="create-poll-page">
      <h2>Create Vendor Booth Poll</h2>
      {message && <div className={`msg ${message.type}`}>{message.text}</div>}
      <form onSubmit={handleSubmit} className="create-poll-form">
        <label>Title</label>
        <input value={title} onChange={e => setTitle(e.target.value)} required />
        <label>Description</label>
        <textarea value={description} onChange={e => setDescription(e.target.value)} />
        <label>Poll Start</label>
        <input type="datetime-local" value={startDate} onChange={e => setStartDate(e.target.value)} required />
        <label>Poll End</label>
        <input type="datetime-local" value={endDate} onChange={e => setEndDate(e.target.value)} required />

        <div className="vendor-list">
          <p>Select vendor options (must be active vendors):</p>
          {vendors.length === 0 && <p>No vendors available</p>}
          {vendors.map(v => (
            <label key={v._id} className="vendor-item">
              <input type="checkbox" checked={selectedVendorIds.includes(v._id)} onChange={() => toggleVendor(v._id)} />
              {v.logo && <img src={v.logo} alt={v.companyName || v.email} />}
              <span>{v.companyName || v.email}</span>
            </label>
          ))}
        </div>

        <button type="submit" disabled={loading}>{loading ? 'Creating...' : 'Create Poll'}</button>
      </form>
    </div>
  );
};

export default CreateVendorBoothPollPage;