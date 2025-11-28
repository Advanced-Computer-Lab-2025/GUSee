import React, { useState, useEffect } from 'react';
import LogoutButton from '../components/LogoutButton';
import { vendorAPI, boothAPI, vendorApplicationsAPI } from '../services/api';
import PaymentModal from '../components/PaymentModal';
import BoothLocationPicker from '../components/BoothLocationPicker';

const VendorDashboard = () => {
  const [bazaars, setBazaars] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showList, setShowList] = useState(false);
  const [showApplyFor, setShowApplyFor] = useState(null); // bazaarId
  const [form, setForm] = useState({ boothSize: '2x2', attendees: [{ name: '', email: '', idImage: '' }] });
  const [submitting, setSubmitting] = useState(false);
  // Standalone booth application (independent from bazaars)
  const [showBoothForm, setShowBoothForm] = useState(false);
  const [boothForm, setBoothForm] = useState({ boothSize: '2x2', durationWeeks: 1, boothLocation: '', attendees: [{ name: '', email: '', idImage: '' }] });
  // Accepted applications
  const [acceptedApplications, setAcceptedApplications] = useState([]);
  const [showAcceptedApplications, setShowAcceptedApplications] = useState(false);
  const [loadingApplications, setLoadingApplications] = useState(false);
  // All applications (pending, approved, rejected)
  const [allApplications, setAllApplications] = useState([]);
  const [showAllApplications, setShowAllApplications] = useState(false);
  const [loadingAllApplications, setLoadingAllApplications] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all'); // 'all', 'pending', 'approved', 'rejected'
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [selectedApplication, setSelectedApplication] = useState(null);
  // Loyalty program application
  const [showLoyaltyForm, setShowLoyaltyForm] = useState(false);
  const [loyaltyForm, setLoyaltyForm] = useState({ discountRate: '', promoCode: '', termsAndConditions: '' });
  const [loyaltyApplication, setLoyaltyApplication] = useState(null);
  const [loadingLoyalty, setLoadingLoyalty] = useState(false);
  
  // Load loyalty application on mount
  useEffect(() => {
    loadLoyaltyApplication();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
      const apps = data.applications || [];
      console.log('📥 [VendorDashboard] Accepted applications fetched:', apps);
      setAcceptedApplications(apps);

      // Start a short-lived poll to refresh the accepted applications for 30s
      // This helps surface participationFee/paymentDeadline set by admin shortly after approval
      let elapsed = 0;
      const POLL_INTERVAL = 3000; // 3s
      const POLL_MAX = 30000; // 30s
      const pollId = setInterval(async () => {
        try {
          elapsed += POLL_INTERVAL;
          const refreshed = await vendorApplicationsAPI.getMyAcceptedApplications();
          const refreshedApps = refreshed.applications || [];
          // If there is any change in participationFee or paymentStatus, update state
          const changed = JSON.stringify(refreshedApps) !== JSON.stringify(apps);
          if (changed) {
            console.log('🔁 [VendorDashboard] Accepted applications updated during polling:', refreshedApps);
            setAcceptedApplications(refreshedApps);
          }
          if (elapsed >= POLL_MAX) {
            clearInterval(pollId);
          }
        } catch (pollErr) {
          console.error('Polling error fetching accepted applications:', pollErr);
          clearInterval(pollId);
        }
      }, POLL_INTERVAL);

      // Ensure polling stops if user closes the view quickly
      const stopPollingOnClose = () => clearInterval(pollId);
      // Attach to window so we can clear if needed when component unmounts
      window.__vendorAcceptedPollStop = stopPollingOnClose;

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
  
  const handlePaymentClick = (application) => {
    setSelectedApplication(application);
    setPaymentModalOpen(true);
  };
  
  const handlePaymentSuccess = () => {
    setPaymentModalOpen(false);
    setSelectedApplication(null);
    // Refresh accepted applications
    if (showAcceptedApplications) {
      handleToggleAcceptedApplications();
      setTimeout(() => handleToggleAcceptedApplications(), 100);
    }
  };
  
  const handleCancelApplication = async (application) => {
    if (!window.confirm(`Are you sure you want to cancel this ${application.type} application? This action cannot be undone.`)) {
      return;
    }
    
    try {
      if (application.type === 'bazaar') {
        await vendorApplicationsAPI.cancelBazaarApplication(application.id);
      } else {
        await vendorApplicationsAPI.cancelBoothApplication(application.id);
      }
      
      alert('Application cancelled successfully');
      
      // Refresh the applications list
      if (showAcceptedApplications) {
        handleToggleAcceptedApplications();
        setTimeout(() => handleToggleAcceptedApplications(), 100);
      }
      if (showAllApplications) {
        handleToggleAllApplications();
        setTimeout(() => handleToggleAllApplications(), 100);
      }
    } catch (err) {
      alert(`Error cancelling application: ${err.message}`);
    }
  };
  
  const loadLoyaltyApplication = async () => {
    try {
      setLoadingLoyalty(true);
      const data = await vendorApplicationsAPI.getMyLoyaltyApplication();
      setLoyaltyApplication(data.application);
    } catch (err) {
      console.error('Error loading loyalty application:', err);
    } finally {
      setLoadingLoyalty(false);
    }
  };

  const handleCancelLoyaltyParticipation = async () => {
    const isPending = loyaltyApplication?.status === 'pending';
    const message = isPending 
      ? 'Are you sure you want to cancel your loyalty program application? This action cannot be undone.'
      : 'Are you sure you want to cancel your participation in the GUC Loyalty Program? This action cannot be undone.';
    
    if (!window.confirm(message)) {
      return;
    }
    
    try {
      await vendorApplicationsAPI.cancelLoyaltyParticipation();
      alert(isPending 
        ? 'Loyalty program application cancelled successfully'
        : 'Loyalty program participation cancelled successfully');
      await loadLoyaltyApplication();
    } catch (err) {
      alert(`Error cancelling: ${err.message}`);
    }
  };
  
  const submitLoyaltyForm = async () => {
    // Validation
    if (!loyaltyForm.discountRate || Number(loyaltyForm.discountRate) < 0 || Number(loyaltyForm.discountRate) > 100) {
      setError('Discount rate must be between 0 and 100');
      return;
    }
    
    if (!loyaltyForm.promoCode || loyaltyForm.promoCode.trim().length === 0) {
      setError('Promo code is required');
      return;
    }
    
    if (!loyaltyForm.termsAndConditions || loyaltyForm.termsAndConditions.trim().length === 0) {
      setError('Terms and conditions are required');
      return;
    }
    
    try {
      setError('');
      await vendorApplicationsAPI.applyToLoyaltyProgram({
        discountRate: Number(loyaltyForm.discountRate),
        promoCode: loyaltyForm.promoCode.trim(),
        termsAndConditions: loyaltyForm.termsAndConditions.trim()
      });
      
      alert('Loyalty program application submitted successfully!');
      setShowLoyaltyForm(false);
      setLoyaltyForm({ discountRate: '', promoCode: '', termsAndConditions: '' });
      await loadLoyaltyApplication();
    } catch (e) {
      setError(e.message || 'Failed to submit loyalty program application');
    }
  };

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
    setForm({ ...form, attendees: [...form.attendees, { name: '', email: '', idImage: '' }] });
  };

  // Compress image before converting to base64
  const compressImage = (file, maxWidth = 1200, maxHeight = 1200, quality = 0.8) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

          // Calculate new dimensions
          if (width > height) {
            if (width > maxWidth) {
              height = (height * maxWidth) / width;
              width = maxWidth;
            }
          } else {
            if (height > maxHeight) {
              width = (width * maxHeight) / height;
              height = maxHeight;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);

          // Convert to base64 with compression
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                reject(new Error('Failed to compress image'));
                return;
              }
              const reader = new FileReader();
              reader.onloadend = () => resolve(reader.result);
              reader.onerror = () => reject(new Error('Failed to read compressed image'));
              reader.readAsDataURL(blob);
            },
            'image/jpeg',
            quality
          );
        };
        img.onerror = () => reject(new Error('Failed to load image'));
        img.src = e.target.result;
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
  };

  // Handle ID image upload and convert to base64
  const handleIdImageUpload = async (idx, file, isBooth = false) => {
    if (!file) return;
    
    // Validate file type
    if (!file.type.startsWith('image/')) {
      setError('Please upload a valid image file.');
      return;
    }
    
    // Validate file size (max 10MB before compression)
    if (file.size > 10 * 1024 * 1024) {
      setError('Image size must be less than 10MB.');
      return;
    }
    
    try {
      setError('');
      // Compress the image before converting to base64
      const compressedBase64 = await compressImage(file);
      
      if (isBooth) {
        boothUpdateAttendee(idx, 'idImage', compressedBase64);
      } else {
        updateAttendee(idx, 'idImage', compressedBase64);
      }
    } catch (err) {
      setError('Failed to process image. Please try again.');
      console.error('Image compression error:', err);
    }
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
    setForm({ boothSize: '2x2', attendees: [{ name: '', email: '', idImage: '' }] });
  };

  const submitApplication = async (bazaarId) => {
    try {
      // Frontend validation
      const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      const invalid = form.attendees.some(a => !a.name || !emailRe.test(String(a.email || '')) || !a.idImage);
      if (invalid) {
        setError('Please provide valid names, emails, and ID images for all attendees.');
        return;
      }
      setSubmitting(true);
      setError('');
      const payload = {
        boothSize: form.boothSize,
        attendees: form.attendees.filter(a => a.name && a.email && a.idImage)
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
    setBoothForm({ ...boothForm, attendees: [...boothForm.attendees, { name: '', email: '', idImage: '' }] });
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
    const invalid = boothForm.attendees.some(a => !a.name || !emailRe.test(String(a.email || '')) || !a.idImage);
    if (invalid) {
      setError('Please provide valid names, emails, and ID images for all attendees.');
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
        attendees: boothForm.attendees.filter(a => a.name && a.email && a.idImage)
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
            <button
              onClick={() => {
                setShowLoyaltyForm(v => !v);
                if (!loyaltyApplication) {
                  loadLoyaltyApplication();
                }
              }}
              className="action-btn primary"
              style={{ fontSize: 16, padding: '12px 18px', minWidth: 220 }}
            >
              Loyalty Program Application
            </button>
          </div>

          {loading && <p>Loading...</p>}
          {error && <p style={{ color: 'crimson' }}>{error}</p>}
          {showLoyaltyForm && (
            <div className="form-card" style={{ margin: '12px 0', width: '100%', maxWidth: 720 }}>
              <h3 style={{ marginTop: 0 }}>GUC Loyalty Program Application</h3>
              <p style={{ marginTop: 0, color: '#555' }}>Apply to participate in the GUC Loyalty Program. Fill in your discount details and terms below.</p>
              
              {loadingLoyalty && <p>Loading application status...</p>}
              
              {!loadingLoyalty && loyaltyApplication && (
                <div style={{ 
                  marginBottom: '16px', 
                  padding: '16px', 
                  background: loyaltyApplication.status === 'approved' ? '#d4edda' : 
                             loyaltyApplication.status === 'rejected' ? '#f8d7da' : '#fff3cd',
                  border: `1px solid ${loyaltyApplication.status === 'approved' ? '#c3e6cb' : 
                                     loyaltyApplication.status === 'rejected' ? '#f5c6cb' : '#ffeaa7'}`,
                  borderRadius: '8px'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                    <p style={{ margin: 0, fontWeight: '600', fontSize: '16px' }}>
                      <strong>Application Status:</strong> {loyaltyApplication.status.charAt(0).toUpperCase() + loyaltyApplication.status.slice(1)}
                    </p>
                    <span style={{ 
                      padding: '4px 12px',
                      borderRadius: '4px',
                      background: loyaltyApplication.status === 'approved' ? '#28a745' : 
                                 loyaltyApplication.status === 'rejected' ? '#dc3545' : '#ffc107',
                      color: 'white',
                      fontWeight: '600',
                      fontSize: '12px'
                    }}>
                      {loyaltyApplication.status === 'approved' ? '✓ Approved' : 
                       loyaltyApplication.status === 'rejected' ? '✗ Rejected' : '⏳ Pending'}
                    </span>
                  </div>
                  
                  {loyaltyApplication.status === 'pending' && (
                    <div style={{ marginTop: '12px' }}>
                      {loyaltyApplication.cancelled && (
                        <div style={{ marginBottom: '8px', padding: '8px', background: '#f8d7da', borderRadius: '4px', border: '1px solid #f5c6cb' }}>
                          <p style={{ margin: 0, color: '#721c24', fontWeight: '600' }}>
                            ⚠ Application Cancelled
                          </p>
                          <p style={{ margin: '4px 0 0 0', color: '#721c24', fontSize: '13px' }}>
                            Cancelled on: {formatDate(loyaltyApplication.cancelledAt)}
                          </p>
                        </div>
                      )}
                      {!loyaltyApplication.cancelled && (
                        <>
                          <p style={{ margin: '4px 0', color: '#856404', fontSize: '14px' }}>
                            Your application is under review. You will be notified once a decision is made.
                          </p>
                          <div style={{ marginTop: '12px', padding: '12px', background: 'white', borderRadius: '6px', border: '1px solid #dee2e6' }}>
                            <p style={{ margin: '4px 0', fontSize: '14px' }}><strong>Discount Rate:</strong> {loyaltyApplication.discountRate}%</p>
                            <p style={{ margin: '4px 0', fontSize: '14px' }}><strong>Promo Code:</strong> <code style={{ background: '#f0f0f0', padding: '2px 6px', borderRadius: '4px' }}>{loyaltyApplication.promoCode}</code></p>
                            <p style={{ margin: '4px 0', fontSize: '14px' }}><strong>Applied:</strong> {formatDate(loyaltyApplication.createdAt)}</p>
                          </div>
                          <div style={{ marginTop: '12px' }}>
                            <button
                              onClick={handleCancelLoyaltyParticipation}
                              style={{
                                padding: '10px 20px',
                                background: '#dc3545',
                                color: 'white',
                                border: 'none',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                fontWeight: '600',
                                fontSize: '14px'
                              }}
                            >
                              Cancel Application
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                  
                  {loyaltyApplication.status === 'approved' && (
                    <div style={{ marginTop: '12px' }}>
                      <p style={{ margin: '4px 0', color: '#155724', fontSize: '14px', fontWeight: '600' }}>
                        ✓ Your application has been approved! You are now part of the GUC Loyalty Program.
                      </p>
                      {loyaltyApplication.cancelled && (
                        <div style={{ marginTop: '8px', padding: '8px', background: '#f8d7da', borderRadius: '4px', border: '1px solid #f5c6cb' }}>
                          <p style={{ margin: 0, color: '#721c24', fontWeight: '600' }}>
                            ⚠ Participation Cancelled
                          </p>
                          <p style={{ margin: '4px 0 0 0', color: '#721c24', fontSize: '13px' }}>
                            Cancelled on: {formatDate(loyaltyApplication.cancelledAt)}
                          </p>
                        </div>
                      )}
                      {!loyaltyApplication.cancelled && (
                        <>
                          <div style={{ marginTop: '12px', padding: '12px', background: 'white', borderRadius: '6px', border: '1px solid #c3e6cb' }}>
                            <p style={{ margin: '4px 0', fontSize: '14px' }}><strong>Discount Rate:</strong> {loyaltyApplication.discountRate}%</p>
                            <p style={{ margin: '4px 0', fontSize: '14px' }}><strong>Promo Code:</strong> <code style={{ background: '#f0f0f0', padding: '2px 6px', borderRadius: '4px', fontWeight: '600' }}>{loyaltyApplication.promoCode}</code></p>
                            <p style={{ margin: '4px 0', fontSize: '14px' }}><strong>Approved:</strong> {formatDate(loyaltyApplication.reviewedAt || loyaltyApplication.updatedAt)}</p>
                            <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px solid #dee2e6' }}>
                              <p style={{ margin: '4px 0', fontSize: '13px', fontWeight: '600' }}>Terms and Conditions:</p>
                              <p style={{ margin: '4px 0', fontSize: '13px', color: '#666', whiteSpace: 'pre-wrap' }}>{loyaltyApplication.termsAndConditions}</p>
                            </div>
                          </div>
                          <div style={{ marginTop: '12px' }}>
                            <button
                              onClick={handleCancelLoyaltyParticipation}
                              style={{
                                padding: '10px 20px',
                                background: '#dc3545',
                                color: 'white',
                                border: 'none',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                fontWeight: '600',
                                fontSize: '14px'
                              }}
                            >
                              Cancel Participation
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                  
                  {loyaltyApplication.status === 'rejected' && loyaltyApplication.rejectionReason && (
                    <div style={{ marginTop: '12px' }}>
                      <p style={{ margin: '4px 0', color: '#721c24', fontSize: '14px', fontWeight: '600' }}>
                        Your application was rejected.
                      </p>
                      <div style={{ marginTop: '8px', padding: '12px', background: '#f8d7da', borderRadius: '6px', border: '1px solid #f5c6cb' }}>
                        <p style={{ margin: '4px 0', color: '#721c24', fontWeight: '600' }}>Rejection Reason:</p>
                        <p style={{ margin: '4px 0', color: '#721c24' }}>{loyaltyApplication.rejectionReason}</p>
                        <p style={{ margin: '8px 0 0 0', color: '#721c24', fontSize: '13px' }}>
                          <strong>Rejected:</strong> {formatDate(loyaltyApplication.reviewedAt || loyaltyApplication.updatedAt)}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}
              
              {(!loyaltyApplication || loyaltyApplication.status === 'rejected') && (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 16 }}>
                    <div>
                      <label style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>Discount Rate (%)</label>
                      <input 
                        type="number" 
                        min="0" 
                        max="100" 
                        step="0.1"
                        style={{ width: '100%', padding: 8 }} 
                        placeholder="e.g., 10"
                        value={loyaltyForm.discountRate}
                        onChange={e => setLoyaltyForm({ ...loyaltyForm, discountRate: e.target.value })}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>Promo Code</label>
                      <input 
                        type="text" 
                        style={{ width: '100%', padding: 8 }} 
                        placeholder="e.g., GUC10"
                        value={loyaltyForm.promoCode}
                        onChange={e => setLoyaltyForm({ ...loyaltyForm, promoCode: e.target.value.toUpperCase() })}
                      />
                    </div>
                  </div>
                  
                  <div style={{ marginTop: 16 }}>
                    <label style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>Terms and Conditions</label>
                    <textarea 
                      style={{ width: '100%', padding: 8, minHeight: '120px', resize: 'vertical' }} 
                      placeholder="Enter the terms and conditions for your discount offer..."
                      value={loyaltyForm.termsAndConditions}
                      onChange={e => setLoyaltyForm({ ...loyaltyForm, termsAndConditions: e.target.value })}
                    />
                  </div>
                  
                  <div style={{ marginTop: 16, display: 'flex', gap: 8 }}>
                    <button className="action-btn primary" onClick={submitLoyaltyForm} style={{ padding: '10px 16px' }}>
                      Submit Application
                    </button>
                    <button className="action-btn" onClick={() => setShowLoyaltyForm(false)} style={{ padding: '10px 16px' }}>
                      Cancel
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
          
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
                  <BoothLocationPicker
                    value={boothForm.boothLocation}
                    onChange={(location) => setBoothForm({ ...boothForm, boothLocation: location })}
                    mapImageSrc="/platform-booth-map.png"
                  />
                </div>
              </div>

              <div style={{ marginTop: 16 }}>
                <strong>Attendees (max 5) - Upload ID for each attendee</strong>
                {boothForm.attendees.map((a, idx) => (
                  <div key={idx} style={{ border: '1px solid #ddd', padding: '12px', borderRadius: '8px', margin: '12px 0' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
                      <input style={{ padding: 8 }} placeholder="Name" value={a.name} onChange={e => boothUpdateAttendee(idx, 'name', e.target.value)} />
                      <input style={{ padding: 8 }} placeholder="Email" value={a.email} onChange={e => boothUpdateAttendee(idx, 'email', e.target.value)} />
                    </div>
                    <div style={{ marginBottom: 8 }}>
                      <label style={{ display: 'block', fontWeight: 600, marginBottom: 4, fontSize: '14px' }}>
                        Upload ID Image (Required)
                      </label>
                      <input 
                        type="file" 
                        accept="image/*" 
                        style={{ padding: 8, width: '100%' }}
                        onChange={(e) => {
                          const file = e.target.files[0];
                          if (file) handleIdImageUpload(idx, file, true);
                        }}
                      />
                      {a.idImage && (
                        <div style={{ marginTop: 8 }}>
                          <img 
                            src={a.idImage} 
                            alt="ID Preview" 
                            style={{ maxWidth: '200px', maxHeight: '150px', border: '1px solid #ddd', borderRadius: '4px' }}
                          />
                          <p style={{ fontSize: '12px', color: '#28a745', marginTop: 4 }}>✓ ID uploaded</p>
                        </div>
                      )}
                    </div>
                    {boothForm.attendees.length > 1 && (
                      <button type="button" onClick={() => boothRemoveAttendee(idx)} style={{ padding: '6px 12px', background: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Remove Attendee</button>
                    )}
                  </div>
                ))}
                {boothForm.attendees.length < 5 && (
                  <button type="button" onClick={boothAddAttendee} style={{ padding: '8px 16px', background: '#007bff', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Add attendee</button>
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
                      
                      {/* Payment Section - show for both bazaar and booth accepted entries */}
                      {(app.type === 'booth' || app.type === 'bazaar') && (
                        <div style={{ 
                          marginTop: '16px', 
                          padding: '16px', 
                          background: app.paymentStatus === 'completed' ? '#d4edda' : '#fff3cd',
                          border: `1px solid ${app.paymentStatus === 'completed' ? '#c3e6cb' : '#ffeaa7'}`,
                          borderRadius: '8px'
                        }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                            <strong style={{ fontSize: '16px' }}>Participation Fee:</strong>
                            <span style={{ fontSize: '18px', fontWeight: '700', color: '#28a745' }}>
                              {app.participationFee && app.participationFee > 0 ? `$${app.participationFee.toFixed(2)}` : 'TBD'}
                            </span>
                          </div>
                          <p style={{ margin: '4px 0', fontSize: '14px', color: '#666' }}>
                            <strong>Payment Deadline:</strong> {app.paymentDeadline ? formatDate(app.paymentDeadline) : 'TBD'}
                          </p>
                          <p style={{ margin: '4px 0', fontSize: '14px' }}>
                            <strong>Status:</strong> 
                            <span style={{ 
                              marginLeft: '8px',
                              padding: '4px 8px',
                              borderRadius: '4px',
                              background: app.paymentStatus === 'completed' ? '#28a745' : 
                                         (app.paymentDeadline && new Date(app.paymentDeadline) < new Date() ? '#dc3545' : '#ffc107'),
                              color: 'white',
                              fontWeight: '600',
                              fontSize: '12px'
                            }}>
                              {app.paymentStatus === 'completed' ? '✓ Paid' : 
                               (app.paymentDeadline && new Date(app.paymentDeadline) < new Date() ? '⚠ Overdue' : '⏳ Pending')}
                            </span>
                          </p>
                          <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                            {app.paymentStatus !== 'completed' && app.participationFee > 0 && (
                              <>
                                <button
                                  onClick={() => handlePaymentClick(app)}
                                  style={{
                                    padding: '10px 20px',
                                    background: '#007bff',
                                    color: 'white',
                                    border: 'none',
                                    borderRadius: '6px',
                                    cursor: 'pointer',
                                    fontWeight: '600',
                                    fontSize: '14px'
                                  }}
                                >
                                  Pay Fees
                                </button>
                                <button
                                  onClick={() => handleCancelApplication(app)}
                                  style={{
                                    padding: '10px 20px',
                                    background: '#dc3545',
                                    color: 'white',
                                    border: 'none',
                                    borderRadius: '6px',
                                    cursor: 'pointer',
                                    fontWeight: '600',
                                    fontSize: '14px'
                                  }}
                                >
                                  Cancel Application
                                </button>
                              </>
                            )}
                            {app.paymentStatus !== 'completed' && (!app.participationFee || app.participationFee <= 0) && (
                              <p style={{ margin: 0, color: '#856404' }}>Payment information will be provided by the organizer shortly.</p>
                            )}
                          </div>
                        </div>
                      )}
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
                          <strong>Attendees (max 5) - Upload ID for each attendee</strong>
                          {form.attendees.map((a, idx) => (
                            <div key={idx} style={{ border: '1px solid #ddd', padding: '12px', borderRadius: '8px', margin: '12px 0' }}>
                              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
                                <input placeholder="Name" value={a.name} onChange={e => updateAttendee(idx, 'name', e.target.value)} style={{ padding: 8 }} />
                                <input placeholder="Email" value={a.email} onChange={e => updateAttendee(idx, 'email', e.target.value)} style={{ padding: 8 }} />
                              </div>
                              <div style={{ marginBottom: 8 }}>
                                <label style={{ display: 'block', fontWeight: 600, marginBottom: 4, fontSize: '14px' }}>
                                  Upload ID Image (Required)
                                </label>
                                <input 
                                  type="file" 
                                  accept="image/*" 
                                  style={{ padding: 8, width: '100%' }}
                                  onChange={(e) => {
                                    const file = e.target.files[0];
                                    if (file) handleIdImageUpload(idx, file, false);
                                  }}
                                />
                                {a.idImage && (
                                  <div style={{ marginTop: 8 }}>
                                    <img 
                                      src={a.idImage} 
                                      alt="ID Preview" 
                                      style={{ maxWidth: '200px', maxHeight: '150px', border: '1px solid #ddd', borderRadius: '4px' }}
                                    />
                                    <p style={{ fontSize: '12px', color: '#28a745', marginTop: 4 }}>✓ ID uploaded</p>
                                  </div>
                                )}
                              </div>
                              {form.attendees.length > 1 && (
                                <button type="button" onClick={() => removeAttendee(idx)} style={{ padding: '6px 12px', background: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Remove Attendee</button>
                              )}
                            </div>
                          ))}
                          {form.attendees.length < 5 && (
                            <button type="button" onClick={addAttendee} style={{ padding: '8px 16px', background: '#007bff', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Add attendee</button>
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
      
      {/* Payment Modal */}
      {paymentModalOpen && selectedApplication && (
        <PaymentModal
          open={paymentModalOpen}
          onClose={() => {
            setPaymentModalOpen(false);
            setSelectedApplication(null);
          }}
          registration={{
            _id: selectedApplication.id,
            kind: selectedApplication.type === 'bazaar' ? 'bazaar' : 'booth',
            eventId: selectedApplication.id
          }}
          amount={selectedApplication.participationFee}
          eventName={selectedApplication.type === 'bazaar' ? selectedApplication.bazaarName : 'Booth Setup'}
          onPaymentSuccess={handlePaymentSuccess}
          isVendorPayment={true}
          applicationId={selectedApplication.id}
          applicationType={selectedApplication.type}
        />
      )}
    </div>
  );
};

export default VendorDashboard;