import React, { useState } from 'react';
import LogoutButton from '../components/LogoutButton';
import { vendorAPI, boothAPI, vendorApplicationsAPI } from '../services/api';

const VendorDashboard = () => {
  const [bazaars, setBazaars] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showList, setShowList] = useState(false);
  const [showApplyFor, setShowApplyFor] = useState(null); // bazaarId
  const [form, setForm] = useState({ boothSize: '2x2', attendees: [{ name: '', email: '' }] });
  const [submitting, setSubmitting] = useState(false);
  // Standalone booth application (independent from bazaars)
  const [showBoothForm, setShowBoothForm] = useState(false);
  const [boothForm, setBoothForm] = useState({ boothSize: '2x2', durationWeeks: 1, boothLocation: '', attendees: [{ name: '', email: '' }] });
  // Accepted applications
  const [acceptedApplications, setAcceptedApplications] = useState([]);
  const [showAcceptedApplications, setShowAcceptedApplications] = useState(false);
  const [loadingApplications, setLoadingApplications] = useState(false);
  // All applications (pending, approved, rejected)
  const [allApplications, setAllApplications] = useState([]);
  const [showAllApplications, setShowAllApplications] = useState(false);
  const [loadingAllApplications, setLoadingAllApplications] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all'); // 'all', 'pending', 'approved', 'rejected'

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

  const handleToggleAcceptedApplications = async () => {
    // If visible, hide and return
    if (showAcceptedApplications) {
      setShowAcceptedApplications(false);
      return;
    }

    // Otherwise, show; fetch data
    setShowAcceptedApplications(true);
    
    try {
      setError('');
      setLoadingApplications(true);
      const data = await vendorApplicationsAPI.getMyAcceptedApplications();
      setAcceptedApplications(data.applications || []);
    } catch (e) {
      setError(e.message || 'Failed to load accepted applications');
    } finally {
      setLoadingApplications(false);
    }
  };

  const handleToggleAllApplications = async () => {
    // If visible, hide and return
    if (showAllApplications) {
      setShowAllApplications(false);
      return;
    }

    // Otherwise, show; fetch data
    setShowAllApplications(true);
    
    try {
      setError('');
      setLoadingAllApplications(true);
      const data = await vendorApplicationsAPI.getAllMyApplications();
      setAllApplications(data.applications || []);
    } catch (e) {
      setError(e.message || 'Failed to load applications');
    } finally {
      setLoadingAllApplications(false);
    }
  };

  const formatDate = (d) => new Date(d).toLocaleString();

  const getStatusBadge = (status) => {
    const styles = {
      pending: { background: '#ffc107', color: '#000' },
      approved: { background: '#28a745', color: '#fff' },
      rejected: { background: '#dc3545', color: '#fff' }
    };
    
    const labels = {
      pending: '⏳ Pending',
      approved: '✓ Approved',
      rejected: '✗ Rejected'
    };

    return {
      style: styles[status] || styles.pending,
      label: labels[status] || 'Unknown'
    };
  };

  const getFilteredApplications = () => {
    if (statusFilter === 'all') return allApplications;
    return allApplications.filter(app => app.status === statusFilter);
  };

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

  // ----- Standalone booth form helpers -----
  const boothAddAttendee = () => {
    if (boothForm.attendees.length >= 5) return;
    setBoothForm({ ...boothForm, attendees: [...boothForm.attendees, { name: '', email: '' }] });
  };
  const boothRemoveAttendee = (idx) => {
    const next = boothForm.attendees.filter((_, i) => i !== idx);
    setBoothForm({ ...boothForm, attendees: next });
  };
  const boothUpdateAttendee = (idx, field, value) => {
    const next = boothForm.attendees.map((a, i) => i === idx ? { ...a, [field]: value } : a);
    setBoothForm({ ...boothForm, attendees: next });
  };
  const toggleBoothForm = () => {
    setShowBoothForm(v => !v);
  };
  const submitBoothForm = async () => {
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const invalid = boothForm.attendees.some(a => !a.name || !emailRe.test(String(a.email || '')));
    if (invalid) {
      setError('Please provide valid names and emails for all attendees.');
      return;
    }
    if (![1,2,3,4].includes(Number(boothForm.durationWeeks))) {
      setError('Duration must be 1-4 weeks.');
      return;
    }
    if (!boothForm.boothLocation) {
      setError('Booth location is required.');
      return;
    }
    try {
      await boothAPI.applyForBooth({
        boothSize: boothForm.boothSize,
        durationWeeks: Number(boothForm.durationWeeks),
        boothLocation: boothForm.boothLocation,
        attendees: boothForm.attendees.filter(a => a.name && a.email)
      });
      alert('Booth application submitted');
      setShowBoothForm(false);
      setError('');
    } catch (e) {
      setError(e.message || 'Failed to submit booth application');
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
          <div className="section-header" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 10 }}>
            <button
              onClick={handleToggleUpcoming}
              className="action-btn primary"
              style={{ fontSize: 16, padding: '12px 18px', minWidth: 220 }}
            >
              Upcoming Bazaars
            </button>
            <button
              onClick={toggleBoothForm}
              className="action-btn primary"
              style={{ fontSize: 16, padding: '12px 18px', minWidth: 220 }}
            >
              Booth Application
            </button>
            <button
              onClick={handleToggleAcceptedApplications}
              className="action-btn primary"
              style={{ fontSize: 16, padding: '12px 18px', minWidth: 220 }}
            >
              My Accepted Applications
            </button>
            <button
              onClick={handleToggleAllApplications}
              className="action-btn primary"
              style={{ fontSize: 16, padding: '12px 18px', minWidth: 220 }}
            >
              All My Applications
            </button>
          </div>

          {loading && <p>Loading...</p>}
          {error && <p style={{ color: 'crimson' }}>{error}</p>}
          {showBoothForm && (
            <div className="form-card" style={{ margin: '12px 0', width: '100%', maxWidth: 720 }}>
              <h3 style={{ marginTop: 0 }}>Booth Application</h3>
              <p style={{ marginTop: 0, color: '#555' }}>Fill in your booth setup details below. Duration must be 1–4 weeks and you can add up to 5 attendees.</p>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <label style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>Booth Size</label>
                  <select style={{ width: '100%', padding: 8 }} value={boothForm.boothSize} onChange={e => setBoothForm({ ...boothForm, boothSize: e.target.value })}>
                    <option value="2x2">2x2</option>
                    <option value="4x4">4x4</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>Duration (weeks)</label>
                  <select style={{ width: '100%', padding: 8 }} value={boothForm.durationWeeks} onChange={e => setBoothForm({ ...boothForm, durationWeeks: Number(e.target.value) })}>
                    <option value={1}>1</option>
                    <option value={2}>2</option>
                    <option value={3}>3</option>
                    <option value={4}>4</option>
                  </select>
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>Booth Location</label>
                  <input style={{ width: '100%', padding: 8 }} placeholder="e.g., A3 on map" value={boothForm.boothLocation} onChange={e => setBoothForm({ ...boothForm, boothLocation: e.target.value })} />
                </div>
              </div>

              <div style={{ marginTop: 16 }}>
                <strong>Attendees (max 5)</strong>
                {boothForm.attendees.map((a, idx) => (
                  <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 8, margin: '8px 0' }}>
                    <input style={{ padding: 8 }} placeholder="Name" value={a.name} onChange={e => boothUpdateAttendee(idx, 'name', e.target.value)} />
                    <input style={{ padding: 8 }} placeholder="Email" value={a.email} onChange={e => boothUpdateAttendee(idx, 'email', e.target.value)} />
                    {boothForm.attendees.length > 1 && (
                      <button type="button" onClick={() => boothRemoveAttendee(idx)}>Remove</button>
                    )}
                  </div>
                ))}
                {boothForm.attendees.length < 5 && (
                  <button type="button" onClick={boothAddAttendee}>Add attendee</button>
                )}
              </div>

              <div style={{ marginTop: 16, display: 'flex', gap: 8 }}>
                <button className="action-btn primary" onClick={submitBoothForm} style={{ padding: '10px 16px' }}>Submit Booth Application</button>
                <button className="action-btn" onClick={() => setShowBoothForm(false)} style={{ padding: '10px 16px' }}>Cancel</button>
              </div>
            </div>
          )}
          
          {showAcceptedApplications && (
            <div className="form-card" style={{ margin: '12px 0', width: '100%', maxWidth: 800 }}>
              <h3 style={{ marginTop: 0 }}>My Accepted Applications</h3>
              <p style={{ marginTop: 0, color: '#555' }}>View all your approved bazaar and booth applications.</p>
              
              {loadingApplications && <p>Loading applications...</p>}
              
              {!loadingApplications && acceptedApplications.length === 0 && (
                <p style={{ color: '#666', fontStyle: 'italic' }}>No accepted applications yet.</p>
              )}
              
              {!loadingApplications && acceptedApplications.length > 0 && (
                <div className="event-list">
                  {acceptedApplications.map((app, index) => (
                    <div key={app.id || index} className="event-card" style={{ marginBottom: '16px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                        <h4 style={{ margin: 0, color: '#2c3e50' }}>
                          {app.type === 'bazaar' ? app.bazaarName : 'Booth Setup'}
                        </h4>
                        <span style={{ 
                          background: '#28a745', 
                          color: 'white', 
                          padding: '4px 8px', 
                          borderRadius: '4px', 
                          fontSize: '12px',
                          fontWeight: '600'
                        }}>
                          ✓ Approved
                        </span>
                      </div>
                      
                      {app.type === 'bazaar' ? (
                        <div>
                          <p><strong>Location:</strong> {app.location}</p>
                          <p><strong>Start Date:</strong> {formatDate(app.startDate)}</p>
                          <p><strong>End Date:</strong> {formatDate(app.endDate)}</p>
                          {app.description && <p><strong>Description:</strong> {app.description}</p>}
                        </div>
                      ) : (
                        <div>
                          <p><strong>Duration:</strong> {app.durationWeeks} week{app.durationWeeks > 1 ? 's' : ''}</p>
                          <p><strong>Booth Location:</strong> {app.boothLocation}</p>
                        </div>
                      )}
                      
                      <p><strong>Booth Size:</strong> {app.boothSize}</p>
                      <p><strong>Attendees:</strong> {app.attendees.length} person{app.attendees.length > 1 ? 's' : ''}</p>
                      
                      <div style={{ marginTop: '8px', fontSize: '14px', color: '#666' }}>
                        <p style={{ margin: '4px 0' }}><strong>Applied:</strong> {formatDate(app.appliedAt)}</p>
                        <p style={{ margin: '4px 0' }}><strong>Approved:</strong> {formatDate(app.approvedAt)}</p>
                      </div>
                      
                      <div style={{ marginTop: '12px' }}>
                        <strong>Attendee Details:</strong>
                        <ul style={{ margin: '8px 0', paddingLeft: '20px' }}>
                          {app.attendees.map((attendee, idx) => (
                            <li key={idx} style={{ margin: '4px 0' }}>
                              {attendee.name} ({attendee.email})
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          
          {showAllApplications && (
            <div className="form-card" style={{ margin: '12px 0', width: '100%', maxWidth: 800 }}>
              <h3 style={{ marginTop: 0 }}>All My Applications</h3>
              <p style={{ marginTop: 0, color: '#555' }}>View all your applications with their current status.</p>
              
              {/* Status Filter */}
              <div style={{ marginBottom: '16px', display: 'flex', gap: '8px', alignItems: 'center' }}>
                <label style={{ fontWeight: '600' }}>Filter by status:</label>
                <select 
                  value={statusFilter} 
                  onChange={(e) => setStatusFilter(e.target.value)}
                  style={{ padding: '6px 12px', borderRadius: '4px', border: '1px solid #ddd' }}
                >
                  <option value="all">All Applications</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
              
              {loadingAllApplications && <p>Loading applications...</p>}
              
              {!loadingAllApplications && getFilteredApplications().length === 0 && (
                <p style={{ color: '#666', fontStyle: 'italic' }}>
                  {statusFilter === 'all' ? 'No applications found.' : `No ${statusFilter} applications found.`}
                </p>
              )}
              
              {!loadingAllApplications && getFilteredApplications().length > 0 && (
                <div className="event-list">
                  {getFilteredApplications().map((app, index) => {
                    const statusBadge = getStatusBadge(app.status);
                    return (
                      <div key={app.id || index} className="event-card" style={{ marginBottom: '16px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                          <h4 style={{ margin: 0, color: '#2c3e50' }}>
                            {app.type === 'bazaar' ? app.bazaarName : 'Booth Setup'}
                          </h4>
                          <span style={{ 
                            ...statusBadge.style,
                            padding: '4px 8px', 
                            borderRadius: '4px', 
                            fontSize: '12px',
                            fontWeight: '600'
                          }}>
                            {statusBadge.label}
                          </span>
                        </div>
                        
                        {app.type === 'bazaar' ? (
                          <div>
                            <p><strong>Location:</strong> {app.location}</p>
                            <p><strong>Start Date:</strong> {formatDate(app.startDate)}</p>
                            <p><strong>End Date:</strong> {formatDate(app.endDate)}</p>
                            {app.description && <p><strong>Description:</strong> {app.description}</p>}
                          </div>
                        ) : (
                          <div>
                            <p><strong>Duration:</strong> {app.durationWeeks} week{app.durationWeeks > 1 ? 's' : ''}</p>
                            <p><strong>Booth Location:</strong> {app.boothLocation}</p>
                          </div>
                        )}
                        
                        <p><strong>Booth Size:</strong> {app.boothSize}</p>
                        <p><strong>Attendees:</strong> {app.attendees.length} person{app.attendees.length > 1 ? 's' : ''}</p>
                        
                        <div style={{ marginTop: '8px', fontSize: '14px', color: '#666' }}>
                          <p style={{ margin: '4px 0' }}><strong>Applied:</strong> {formatDate(app.appliedAt)}</p>
                          {app.status !== 'pending' && (
                            <p style={{ margin: '4px 0' }}>
                              <strong>{app.status === 'approved' ? 'Approved' : 'Reviewed'}:</strong> {formatDate(app.reviewedAt)}
                            </p>
                          )}
                          {app.status === 'rejected' && app.rejectionReason && (
                            <div style={{ marginTop: '8px', padding: '8px', background: '#f8d7da', borderRadius: '4px', border: '1px solid #f5c6cb' }}>
                              <p style={{ margin: 0, color: '#721c24', fontWeight: '600' }}>Rejection Reason:</p>
                              <p style={{ margin: '4px 0 0 0', color: '#721c24' }}>{app.rejectionReason}</p>
                            </div>
                          )}
                        </div>
                        
                        <div style={{ marginTop: '12px' }}>
                          <strong>Attendee Details:</strong>
                          <ul style={{ margin: '8px 0', paddingLeft: '20px' }}>
                            {app.attendees.map((attendee, idx) => (
                              <li key={idx} style={{ margin: '4px 0' }}>
                                {attendee.name} ({attendee.email})
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          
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