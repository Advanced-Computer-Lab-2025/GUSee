import React, { useEffect, useState } from 'react';
import { Icon } from '../utils/icons';
import { eventOfficeAPI, eventAPI } from '../services/api';
import '../pages/EventOfficeDashboard.css';

export default function EventOfficeVendorPollsView() {
  const [vendors, setVendors] = useState([]);
  const [events, setEvents] = useState([]);
  const [selectedVendorIds, setSelectedVendorIds] = useState([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [maxVotesPerUser, setMaxVotesPerUser] = useState(1);
  const [loading, setLoading] = useState(false);
  const [loadingVendors, setLoadingVendors] = useState(true);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [selectedEventId, setSelectedEventId] = useState('');
  const [boothSlotLabel, setBoothSlotLabel] = useState('');
  const [pollEndDate, setPollEndDate] = useState('');
  const [vendorSearch, setVendorSearch] = useState('');

  // Load vendors
  useEffect(() => {
    (async () => {
      try {
        setLoadingVendors(true);
        const data = await eventOfficeAPI.getAllVendors();
        setVendors(data.vendors || data || []);
      } catch (err) {
        console.error('Failed to load vendors:', err);
        setMessage({ type: 'error', text: err.message || 'Failed to load vendors. Please refresh the page.' });
      } finally {
        setLoadingVendors(false);
      }
    })();
  }, []);

  // Load events
  useEffect(() => {
    (async () => {
      try {
        const [bazaarsRes, tripsRes, conferencesRes, workshopsRes] = await Promise.all([
          eventAPI.getBazaars().catch(() => ({ bazaars: [] })),
          eventAPI.getTrips().catch(() => ({ trips: [] })),
          eventAPI.getConferences().catch(() => ({ conferences: [] })),
          eventAPI.getWorkshops().catch(() => ({ workshops: [] }))
        ]);
        
        const allEvents = [
          ...(bazaarsRes?.bazaars || []),
          ...(tripsRes?.trips || []),
          ...(conferencesRes?.conferences || []),
          ...(workshopsRes?.workshops || [])
        ];
        
        setEvents(allEvents);
      } catch (err) {
        console.error('Failed to load events:', err);
      }
    })();
  }, []);

  const toggleVendor = (vendorId) => {
    setSelectedVendorIds((prev) =>
      prev.includes(vendorId) ? prev.filter(v => v !== vendorId) : [...prev, vendorId]
    );
  };

  const filteredVendors = vendors.filter(v => 
    v.companyName?.toLowerCase().includes(vendorSearch.toLowerCase()) ||
    v.email?.toLowerCase().includes(vendorSearch.toLowerCase())
  );

  const handleCreatePoll = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });
  
    if (!selectedEventId || !boothSlotLabel || !pollEndDate || selectedVendorIds.length === 0) {
      setMessage({ type: 'error', text: 'Please fill in all required fields and select at least one vendor.' });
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
      const data = await eventOfficeAPI.createVendorPoll({
        title: titleToSend,
        description: descriptionToSend,
        vendors: vendorsPayload,
        startDate: new Date().toISOString(),
        endDate: pollEndDate,
        maxVotesPerUser: Number(maxVotesPerUser) || 1,
        allowMultipleVotes: (Number(maxVotesPerUser) || 1) > 1
      });
  
      setMessage({ type: 'success', text: 'Poll created successfully! ✅' });
      // Reset form
      setSelectedVendorIds([]);
      setBoothSlotLabel('');
      setPollEndDate('');
      setTitle('');
      setDescription('');
      setSelectedEventId('');
      setVendorSearch('');
      setMaxVotesPerUser(1);
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'Failed to create poll' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="create-poll-container">
      <div className="create-poll-form">
        <div className="form-header">
          <h2 className="form-title">
            <Icon name="vote" size={24} style={{ marginRight: 12 }} />
            Create Vendor Booth Poll
          </h2>
          <p className="form-subtitle">Create a poll to let students and staff vote for their preferred vendors</p>
        </div>

        {message.text && (
          <div className={`poll-message poll-message-${message.type}`}>
            {message.text}
          </div>
        )}

        <form onSubmit={handleCreatePoll}>
          <div className="form-grid">
            {/* Event Selection */}
            <div className="form-group">
              <label className="form-label">
                <Icon name="calendar" size={16} style={{ marginRight: 6 }} />
                Event / Bazaar *
              </label>
              <select
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="form-select"
                required
              >
                <option value="">Select an event</option>
                {events.map(ev => (
                  <option key={ev._id} value={ev._id}>
                    {ev.name} ({new Date(ev.startDate).toLocaleDateString()})
                  </option>
                ))}
              </select>
            </div>

            {/* Booth Slot */}
            <div className="form-group">
              <label className="form-label">
                <Icon name="time" size={16} style={{ marginRight: 6 }} />
                Booth Slot Duration *
              </label>
              <input
                type="text"
                value={boothSlotLabel}
                onChange={(e) => setBoothSlotLabel(e.target.value)}
                placeholder="e.g. Day 1 – 10:00–14:00"
                className="form-input"
                required
              />
            </div>

            {/* Poll End Date */}
            <div className="form-group">
              <label className="form-label">
                <Icon name="date" size={16} style={{ marginRight: 6 }} />
                Poll Ends At *
              </label>
              <input
                type="datetime-local"
                value={pollEndDate}
                onChange={(e) => setPollEndDate(e.target.value)}
                className="form-input"
                required
              />
            </div>

            {/* Max Votes */}
            <div className="form-group">
              <label className="form-label">
                <Icon name="people" size={16} style={{ marginRight: 6 }} />
                Max Votes Per User
              </label>
              <input
                type="number"
                min="1"
                value={maxVotesPerUser}
                onChange={(e) => setMaxVotesPerUser(e.target.value)}
                className="form-input"
              />
            </div>
          </div>

          {/* Poll Title */}
          <div className="form-group">
            <label className="form-label">
              <Icon name="edit" size={16} style={{ marginRight: 6 }} />
              Poll Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Auto-generated if left empty"
              className="form-input"
            />
            <small className="form-hint">Leave empty to auto-generate from event name</small>
          </div>

          {/* Description */}
          <div className="form-group">
            <label className="form-label">
              <Icon name="comment" size={16} style={{ marginRight: 6 }} />
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Auto-generated if left empty"
              className="form-textarea"
              rows={3}
            />
            <small className="form-hint">Leave empty to auto-generate from event details</small>
          </div>

          {/* Vendor Selection */}
          <div className="form-group">
            <label className="form-label">
              <Icon name="vendor" size={16} style={{ marginRight: 6 }} />
              Select Vendors * ({selectedVendorIds.length} selected)
            </label>

            {/* Vendor Search */}
            <div className="vendor-search-wrapper">
              <Icon name="search" size={18} className="vendor-search-icon" />
              <input
                type="text"
                value={vendorSearch}
                onChange={(e) => setVendorSearch(e.target.value)}
                placeholder="Search vendors by name or email..."
                className="vendor-search-input"
              />
              {vendorSearch && (
                <button
                  type="button"
                  onClick={() => setVendorSearch('')}
                  className="vendor-search-clear"
                >
                  <Icon name="close" size={14} />
                </button>
              )}
            </div>

            {/* Vendor Checkboxes */}
            {loadingVendors ? (
              <div className="vendor-loading">
                <div className="loading-spinner-small"></div>
                <span>Loading vendors...</span>
              </div>
            ) : filteredVendors.length === 0 ? (
              <div className="vendor-empty">
                {vendorSearch ? (
                  <>
                    <Icon name="search" size={24} style={{ opacity: 0.3, marginBottom: 8 }} />
                    <p>No vendors found matching "{vendorSearch}"</p>
                  </>
                ) : (
                  <>
                    <Icon name="vendor" size={24} style={{ opacity: 0.3, marginBottom: 8 }} />
                    <p>No vendors found</p>
                    <p className="vendor-empty-hint">Make sure vendor accounts are created first</p>
                  </>
                )}
              </div>
            ) : (
              <div className="vendor-checkbox-list">
                {filteredVendors.map(vendor => (
                  <label key={vendor._id} className="vendor-checkbox-item">
                    <input
                      type="checkbox"
                      checked={selectedVendorIds.includes(vendor._id)}
                      onChange={() => toggleVendor(vendor._id)}
                      className="vendor-checkbox"
                    />
                    <div className="vendor-checkbox-content">
                      <div className="vendor-checkbox-name">{vendor.companyName}</div>
                      <div className="vendor-checkbox-email">{vendor.email}</div>
                    </div>
                    {selectedVendorIds.includes(vendor._id) && (
                      <Icon name="check" size={18} className="vendor-checkbox-check" />
                    )}
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Submit Button */}
          <div className="form-actions">
            <button
              type="submit"
              disabled={loading || selectedVendorIds.length === 0}
              className="btn-primary btn-large"
            >
              {loading ? (
                <>
                  <div className="loading-spinner-small" style={{ marginRight: 8 }}></div>
                  Creating Poll...
                </>
              ) : (
                <>
                  <Icon name="check" size={18} style={{ marginRight: 8 }} />
                  Create Poll
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
