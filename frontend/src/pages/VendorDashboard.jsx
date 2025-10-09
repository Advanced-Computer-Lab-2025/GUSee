import React, { useState } from 'react';
import LogoutButton from '../components/LogoutButton';
import { vendorAPI } from '../services/api';

const VendorDashboard = () => {
  const [bazaars, setBazaars] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showList, setShowList] = useState(false);
  const [showApplyFor, setShowApplyFor] = useState(null); // bazaarId
  const [form, setForm] = useState({ boothSize: '2x2', attendees: [{ name: '', email: '' }] });
  const [submitting, setSubmitting] = useState(false);

  const handleToggleUpcoming = async () => {
    // If visible, hide and return
    if (showList) {
      setShowList(false);
      return;
    }

    // Otherwise, show; fetch only if we don't have data yet
    setShowList(true);
    if (bazaars && bazaars.length > 0) return;

    try {
      setError('');
      setLoading(true);
      const data = await vendorAPI.getUpcomingBazaars();
      setBazaars(data.results || []);
    } catch (e) {
      setError(e.message || 'Failed to load bazaars');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (d) => new Date(d).toLocaleString();

  const addAttendee = () => {
    if (form.attendees.length >= 5) return;
    setForm({ ...form, attendees: [...form.attendees, { name: '', email: '' }] });
  };

  const removeAttendee = (idx) => {
    const next = form.attendees.filter((_, i) => i !== idx);
    setForm({ ...form, attendees: next });
  };

  const updateAttendee = (idx, field, value) => {
    const next = form.attendees.map((a, i) => i === idx ? { ...a, [field]: value } : a);
    setForm({ ...form, attendees: next });
  };

  const openApply = (bazaarId) => {
    setShowApplyFor(bazaarId);
    setForm({ boothSize: '2x2', attendees: [{ name: '', email: '' }] });
  };

  const submitApplication = async (bazaarId) => {
    try {
      // Frontend email validation
      const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      const invalid = form.attendees.some(a => !a.name || !emailRe.test(String(a.email || '')));
      if (invalid) {
        setError('Please provide valid names and emails for all attendees.');
        return;
      }
      setSubmitting(true);
      setError('');
      const payload = {
        boothSize: form.boothSize,
        attendees: form.attendees.filter(a => a.name && a.email)
      };
      await vendorAPI.applyToBazaar(bazaarId, payload);
      setShowApplyFor(null);
      alert('Application submitted');
    } catch (e) {
      setError(e.message || 'Failed to submit application');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div className="header-info">
          <h1>Vendor Dashboard</h1>
          <p>Welcome!</p>
        </div>
        <LogoutButton />
      </header>

      <main className="dashboard-main">
        <div className="content-section">
          <div className="section-header">
            <button onClick={handleToggleUpcoming} className="action-btn primary">Upcoming Bazaars</button>
          </div>

          {loading && <p>Loading...</p>}
          {error && <p style={{ color: 'crimson' }}>{error}</p>}
          {showList && !loading && !error && (
            bazaars.length === 0 ? (
              <p>No upcoming bazaars.</p>
            ) : (
              <div className="event-list">
                {bazaars.map(b => (
                  <div key={b._id} className="event-card">
                    <h4>{b.name}</h4>
                    <p><strong>Location:</strong> {b.location}</p>
                    <p><strong>Starts:</strong> {formatDate(b.startDate)}</p>
                    <p><strong>Ends:</strong> {formatDate(b.endDate)}</p>
                    <p><strong>Register by:</strong> {formatDate(b.registrationDeadline)}</p>
                    <p>{b.description}</p>
                    <button className="action-btn" onClick={() => openApply(b._id)}>Apply</button>

                    {showApplyFor === b._id && (
                      <div className="form-card" style={{ marginTop: 12 }}>
                        <div style={{ marginBottom: 8 }}>
                          <label>Booth Size:&nbsp;</label>
                          <select value={form.boothSize} onChange={e => setForm({ ...form, boothSize: e.target.value })}>
                            <option value="2x2">2x2</option>
                            <option value="4x4">4x4</option>
                          </select>
                        </div>
                        <div>
                          <strong>Attendees (max 5)</strong>
                          {form.attendees.map((a, idx) => (
                            <div key={idx} style={{ display: 'flex', gap: 8, margin: '6px 0' }}>
                              <input placeholder="Name" value={a.name} onChange={e => updateAttendee(idx, 'name', e.target.value)} />
                              <input placeholder="Email" value={a.email} onChange={e => updateAttendee(idx, 'email', e.target.value)} />
                              {form.attendees.length > 1 && (
                                <button type="button" onClick={() => removeAttendee(idx)}>Remove</button>
                              )}
                            </div>
                          ))}
                          {form.attendees.length < 5 && (
                            <button type="button" onClick={addAttendee}>Add attendee</button>
                          )}
                        </div>
                        <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
                          <button className="action-btn primary" disabled={submitting} onClick={() => submitApplication(b._id)}>
                            {submitting ? 'Submitting...' : 'Submit Application'}
                          </button>
                          <button className="action-btn" onClick={() => setShowApplyFor(null)}>Cancel</button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )
          )}
        </div>
      </main>
    </div>
  );
};

export default VendorDashboard;