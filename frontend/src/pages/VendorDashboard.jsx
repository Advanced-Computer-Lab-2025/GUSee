import React, { useState, useEffect } from 'react';
import DashboardLayout from '../components/layout/DashboardLayout';
import { Modal } from '../components/ui';
import { vendorAPI, boothAPI, vendorApplicationsAPI } from '../services/api';
import PaymentModal from '../components/PaymentModal';
import BoothLocationPicker from '../components/BoothLocationPicker';
import { Icon, Icons } from '../utils/icons';
import './StudentDashboard.css';
import './VendorDashboard.css';

const VendorDashboard = () => {
  const [activeTab, setActiveTab] = useState('home');
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState({ type: '', text: '' });
  
  // Bazaars
  const [bazaars, setBazaars] = useState([]);
  const [showList, setShowList] = useState(false);
  const [showBazaarApplicationModal, setShowBazaarApplicationModal] = useState(false);
  const [selectedBazaar, setSelectedBazaar] = useState(null);
  const [form, setForm] = useState({ boothSize: '2x2', attendees: [{ name: '', email: '', idImage: '' }] });
  const [submitting, setSubmitting] = useState(false);
  
  // Standalone booth application
  const [showBoothForm, setShowBoothForm] = useState(false);
  const [boothForm, setBoothForm] = useState({ boothSize: '2x2', durationWeeks: 1, boothLocation: '', attendees: [{ name: '', email: '', idImage: '' }] });
  
  // Applications
  const [acceptedApplications, setAcceptedApplications] = useState([]);
  const [showAcceptedApplications, setShowAcceptedApplications] = useState(false);
  const [loadingApplications, setLoadingApplications] = useState(false);
  const [allApplications, setAllApplications] = useState([]);
  const [showAllApplications, setShowAllApplications] = useState(false);
  const [loadingAllApplications, setLoadingAllApplications] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  
  // Payment
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [selectedApplication, setSelectedApplication] = useState(null);
  
  // Loyalty program
  const [showLoyaltyForm, setShowLoyaltyForm] = useState(false);
  const [loyaltyForm, setLoyaltyForm] = useState({ discountRate: '', promoCode: '', termsAndConditions: '' });
  const [loyaltyApplication, setLoyaltyApplication] = useState(null);
  const [loadingLoyalty, setLoadingLoyalty] = useState(false);
  
  useEffect(() => {
    const stored = localStorage.getItem('userData');
    if (stored) {
      setUserData(JSON.parse(stored));
    }
    loadLoyaltyApplication();
  }, []);

  // Auto-load applications when tab is active
  useEffect(() => {
    if (activeTab === 'all' && !showAllApplications && !loadingAllApplications) {
      setShowAllApplications(true);
      loadAllApplications();
    }
  }, [activeTab]);

  // Auto-load bazaars when tab is active
  useEffect(() => {
    if (activeTab === 'bazaars' && !showList && !loading) {
      handleToggleUpcoming();
    }
  }, [activeTab]);

  // Auto-load accepted applications when tab is active
  useEffect(() => {
    if (activeTab === 'accepted' && !showAcceptedApplications && !loadingApplications) {
      handleToggleAcceptedApplications();
    }
  }, [activeTab]);

  const handleToggleUpcoming = async () => {
    if (showList) {
      setShowList(false);
      return;
    }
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
    if (showAcceptedApplications) {
      setShowAcceptedApplications(false);
      return;
    }
    setShowAcceptedApplications(true);
    
    try {
      setError('');
      setLoadingApplications(true);
      const data = await vendorApplicationsAPI.getMyAcceptedApplications();
      const apps = data.applications || [];
      setAcceptedApplications(apps);

      // Polling for 30s
      let elapsed = 0;
      const POLL_INTERVAL = 3000;
      const POLL_MAX = 30000;
      const pollId = setInterval(async () => {
        try {
          elapsed += POLL_INTERVAL;
          const refreshed = await vendorApplicationsAPI.getMyAcceptedApplications();
          const refreshedApps = refreshed.applications || [];
          const changed = JSON.stringify(refreshedApps) !== JSON.stringify(apps);
          if (changed) {
            setAcceptedApplications(refreshedApps);
          }
          if (elapsed >= POLL_MAX) {
            clearInterval(pollId);
          }
        } catch (pollErr) {
          console.error('Polling error:', pollErr);
          clearInterval(pollId);
        }
      }, POLL_INTERVAL);

      window.__vendorAcceptedPollStop = () => clearInterval(pollId);
    } catch (e) {
      setError(e.message || 'Failed to load accepted applications');
    } finally {
      setLoadingApplications(false);
    }
  };

  const loadAllApplications = async () => {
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

  const handleToggleAllApplications = async () => {
    if (showAllApplications) {
      setShowAllApplications(false);
      return;
    }
    setShowAllApplications(true);
    await loadAllApplications();
  };

  const formatDate = (d) => new Date(d).toLocaleString();
  
  const handlePaymentClick = (application) => {
    setSelectedApplication(application);
    setPaymentModalOpen(true);
  };
  
  const handlePaymentSuccess = async () => {
    setPaymentModalOpen(false);
    setSelectedApplication(null);
    
    // Refresh accepted applications to show updated payment status
    if (activeTab === 'accepted' || showAcceptedApplications) {
      await handleToggleAcceptedApplications();
      setTimeout(async () => {
        await handleToggleAcceptedApplications();
      }, 100);
    }
    
    // Also refresh all applications if that tab is active
    if (activeTab === 'all' || showAllApplications) {
      await loadAllApplications();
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
      
      setMessage({ type: 'success', text: 'Application cancelled successfully' });
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
      
      if (showAcceptedApplications) {
        handleToggleAcceptedApplications();
        setTimeout(() => handleToggleAcceptedApplications(), 100);
      }
      if (showAllApplications) {
        handleToggleAllApplications();
        setTimeout(() => handleToggleAllApplications(), 100);
      }
    } catch (err) {
      setMessage({ type: 'error', text: `Error cancelling application: ${err.message}` });
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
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
      setMessage({ 
        type: 'success', 
        text: isPending 
          ? 'Loyalty program application cancelled successfully'
          : 'Loyalty program participation cancelled successfully'
      });
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
      await loadLoyaltyApplication();
    } catch (err) {
      setMessage({ type: 'error', text: `Error cancelling: ${err.message}` });
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    }
  };
  
  const submitLoyaltyForm = async () => {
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
      
      setMessage({ type: 'success', text: 'Loyalty program application submitted successfully!' });
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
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
      pending: 'Pending',
      approved: 'Approved',
      rejected: 'Rejected'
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

  const compressImage = (file, maxWidth = 1200, maxHeight = 1200, quality = 0.8) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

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

  const handleIdImageUpload = async (idx, file, isBooth = false) => {
    if (!file) return;
    
    if (!file.type.startsWith('image/')) {
      setError('Please upload a valid image file.');
      return;
    }
    
    if (file.size > 10 * 1024 * 1024) {
      setError('Image size must be less than 10MB.');
      return;
    }
    
    try {
      setError('');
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

  const openApply = (bazaar) => {
    setSelectedBazaar(bazaar);
    setForm({ boothSize: '2x2', attendees: [{ name: '', email: '', idImage: '' }] });
    setShowBazaarApplicationModal(true);
    setError('');
  };

  const submitApplication = async () => {
    if (!selectedBazaar) return;
    
    try {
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
      await vendorAPI.applyToBazaar(selectedBazaar._id, payload);
      setShowBazaarApplicationModal(false);
      setSelectedBazaar(null);
      setForm({ boothSize: '2x2', attendees: [{ name: '', email: '', idImage: '' }] });
      setMessage({ type: 'success', text: 'Application submitted successfully!' });
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
      
      // Refresh applications list if "All Applications" tab is active
      if (activeTab === 'all' || showAllApplications) {
        await loadAllApplications();
      }
      
      // Refresh bazaars list
      if (activeTab === 'bazaars') {
        handleToggleUpcoming();
        setTimeout(() => handleToggleUpcoming(), 100);
      }
    } catch (e) {
      setError(e.message || 'Failed to submit application');
    } finally {
      setSubmitting(false);
    }
  };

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
      setMessage({ type: 'success', text: 'Booth application submitted successfully!' });
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
      setShowBoothForm(false);
      setError('');
      setBoothForm({ boothSize: '2x2', durationWeeks: 1, boothLocation: '', attendees: [{ name: '', email: '', idImage: '' }] });
      
      // Refresh applications list if "All Applications" tab is active
      if (activeTab === 'all' || showAllApplications) {
        await loadAllApplications();
      }
    } catch (e) {
      setError(e.message || 'Failed to submit booth application');
    }
  };

  // Menu items
  const menuItems = [
    { id: 'home', label: 'Home', icon: Icons.home, onClick: () => setActiveTab('home') },
    { divider: true, label: 'Applications' },
    { id: 'bazaars', label: 'Upcoming Bazaars', icon: Icons.bazaar, onClick: () => setActiveTab('bazaars') },
    { id: 'booth', label: 'Booth Application', icon: Icons.vendor, onClick: () => setActiveTab('booth') },
    { id: 'accepted', label: 'Accepted Applications', icon: Icons.success, onClick: () => setActiveTab('accepted'), badge: acceptedApplications.length || null },
    { id: 'all', label: 'All Applications', icon: Icons.ticket, onClick: () => setActiveTab('all'), badge: allApplications.length || null },
    { divider: true, label: 'Loyalty' },
    { id: 'loyalty', label: 'Loyalty Program', icon: Icons.star, onClick: () => setActiveTab('loyalty') },
  ];

  // Stats
  const stats = {
    bazaars: bazaars.length,
    accepted: acceptedApplications.length,
    all: allApplications.length,
    loyalty: loyaltyApplication ? 1 : 0
  };

  return (
    <DashboardLayout 
      menuItems={menuItems}
      title={activeTab === 'home' ? `Welcome, ${userData?.companyName || 'Vendor'}!` : undefined}
      subtitle={activeTab === 'home' ? "Manage your vendor applications and booth setups" : undefined}
    >
      {loading && activeTab === 'bazaars' ? (
        <div className="loading-container">
          <div className="loading-spinner-new"></div>
          <p>Loading bazaars...</p>
        </div>
      ) : (
        <>
          {/* HOME */}
          {activeTab === 'home' && (
            <div className="home-page">
              <div className="stats-grid">
                <div className="stat-card-new" style={{ borderColor: '#8B5CF6' }}>
                  <span className="stat-icon-new"><Icon name="bazaar" size={24} /></span>
                  <div className="stat-info">
                    <span className="stat-number">{stats.bazaars}</span>
                    <span className="stat-label-new">Upcoming Bazaars</span>
                  </div>
                </div>
                <div className="stat-card-new" style={{ borderColor: '#28a745' }}>
                  <span className="stat-icon-new"><Icon name="success" size={24} /></span>
                  <div className="stat-info">
                    <span className="stat-number">{stats.accepted}</span>
                    <span className="stat-label-new">Accepted Applications</span>
                  </div>
                </div>
                <div className="stat-card-new" style={{ borderColor: '#3B82F6' }}>
                  <span className="stat-icon-new"><Icon name="ticket" size={24} /></span>
                  <div className="stat-info">
                    <span className="stat-number">{stats.all}</span>
                    <span className="stat-label-new">Total Applications</span>
                  </div>
                </div>
                <div className="stat-card-new" style={{ borderColor: '#F59E0B' }}>
                  <span className="stat-icon-new"><Icon name="star" size={24} /></span>
                  <div className="stat-info">
                    <span className="stat-number">{stats.loyalty}</span>
                    <span className="stat-label-new">Loyalty Program</span>
                  </div>
                </div>
              </div>

              <section className="section-new">
                <div className="section-header-new">
                  <h2><Icon name="bazaar" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />Quick Actions</h2>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1rem' }}>
                  <button
                    onClick={() => setActiveTab('bazaars')}
                    className="btn-primary"
                    style={{ padding: '1rem', textAlign: 'left', display: 'flex', alignItems: 'center', gap: '0.75rem' }}
                  >
                    <Icon name="bazaar" size={24} />
                    <span>View Upcoming Bazaars</span>
                  </button>
                  <button
                    onClick={() => setActiveTab('booth')}
                    className="btn-primary"
                    style={{ padding: '1rem', textAlign: 'left', display: 'flex', alignItems: 'center', gap: '0.75rem' }}
                  >
                    <Icon name="vendor" size={24} />
                    <span>Apply for Booth</span>
                  </button>
                  <button
                    onClick={() => setActiveTab('accepted')}
                    className="btn-primary"
                    style={{ padding: '1rem', textAlign: 'left', display: 'flex', alignItems: 'center', gap: '0.75rem' }}
                  >
                    <Icon name="success" size={24} />
                    <span>My Accepted Applications</span>
                  </button>
                  <button
                    onClick={() => setActiveTab('loyalty')}
                    className="btn-primary"
                    style={{ padding: '1rem', textAlign: 'left', display: 'flex', alignItems: 'center', gap: '0.75rem' }}
                  >
                    <Icon name="star" size={24} />
                    <span>Loyalty Program</span>
                  </button>
                </div>
              </section>
            </div>
          )}

          {/* UPCOMING BAZAARS */}
          {activeTab === 'bazaars' && (
            <div className="events-page">
              <h2 className="page-title-new"><Icon name="bazaar" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />Upcoming Bazaars</h2>
              {error && <div style={{ padding: '1rem', background: '#fef2f2', color: '#dc2626', borderRadius: '8px', marginBottom: '1rem' }}>{error}</div>}
              
              {showList && !loading && !error && (
                bazaars.length === 0 ? (
                  <div className="empty-state-new full">
                    <Icon name="bazaar" size={48} />
                    <h3>No upcoming bazaars</h3>
                    <p>Check back later for new bazaar opportunities!</p>
                  </div>
                ) : (
                  <div className="events-grid-new">
                    {bazaars.map(b => (
                      <div key={b._id} className="event-card-new" style={{ borderTop: '4px solid #8B5CF6' }}>
                        <div className="event-card-header-new">
                          <span className="event-icon"><Icon name="bazaar" size={20} /></span>
                          <span className="event-type-tag" style={{ background: '#8B5CF6' }}>Bazaar</span>
                        </div>
                        <h3 className="event-title-new">{b.name}</h3>
                        <p className="event-desc-new">{b.description}</p>
                        <div className="event-details-new">
                          <div className="event-detail-item">
                            <Icon name="location" size={16} />
                            <span>{b.location}</span>
                          </div>
                          <div className="event-detail-item">
                            <Icon name="date" size={16} />
                            <span>Starts: {formatDate(b.startDate)}</span>
                          </div>
                          <div className="event-detail-item">
                            <Icon name="date" size={16} />
                            <span>Ends: {formatDate(b.endDate)}</span>
                          </div>
                          <div className="event-detail-item">
                            <Icon name="time" size={16} />
                            <span>Register by: {formatDate(b.registrationDeadline)}</span>
                          </div>
                        </div>
                        <div className="event-actions-new">
                          <button 
                            className="btn-register"
                            onClick={() => openApply(b)}
                          >
                            Apply Now
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              )}
              
              {!showList && loading && (
                <div className="loading-container">
                  <div className="loading-spinner-new"></div>
                  <p>Loading bazaars...</p>
                </div>
              )}
              
              {!showList && !loading && (
                <div className="empty-state-new full">
                  <Icon name="bazaar" size={48} />
                  <h3>No bazaars available</h3>
                  <p>Check back later for new bazaar opportunities!</p>
                </div>
              )}
            </div>
          )}

          {/* BOOTH APPLICATION */}
          {activeTab === 'booth' && (
            <div className="form-page">
              <h2 className="page-title-new"><Icon name="vendor" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />Booth Application</h2>
              {error && <div style={{ padding: '1rem', background: '#fef2f2', color: '#dc2626', borderRadius: '8px', marginBottom: '1rem' }}>{error}</div>}
              
              <div className="form-card-new">
                <p style={{ marginTop: 0, color: '#555', marginBottom: '1.5rem' }}>
                  Fill in your booth setup details below. Duration must be 1–4 weeks and you can add up to 5 attendees.
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: '1.5rem' }}>
                  <div>
                    <label style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>Booth Size</label>
                    <select 
                      style={{ width: '100%', padding: 8, borderRadius: '8px', border: '1px solid #d1d5db' }} 
                      value={boothForm.boothSize} 
                      onChange={e => setBoothForm({ ...boothForm, boothSize: e.target.value })}
                    >
                      <option value="2x2">2x2</option>
                      <option value="4x4">4x4</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>Duration (weeks)</label>
                    <select 
                      style={{ width: '100%', padding: 8, borderRadius: '8px', border: '1px solid #d1d5db' }} 
                      value={boothForm.durationWeeks} 
                      onChange={e => setBoothForm({ ...boothForm, durationWeeks: Number(e.target.value) })}
                    >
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
                        <input 
                          style={{ padding: 8, borderRadius: '8px', border: '1px solid #d1d5db' }} 
                          placeholder="Name" 
                          value={a.name} 
                          onChange={e => boothUpdateAttendee(idx, 'name', e.target.value)} 
                        />
                        <input 
                          style={{ padding: 8, borderRadius: '8px', border: '1px solid #d1d5db' }} 
                          placeholder="Email" 
                          value={a.email} 
                          onChange={e => boothUpdateAttendee(idx, 'email', e.target.value)} 
                        />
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
                            <p style={{ fontSize: '12px', color: '#28a745', marginTop: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                              <Icon name="success" size={14} />
                              ID uploaded
                            </p>
                          </div>
                        )}
                      </div>
                      {boothForm.attendees.length > 1 && (
                        <button 
                          type="button" 
                          onClick={() => boothRemoveAttendee(idx)} 
                          className="btn-secondary"
                          style={{ padding: '6px 12px', fontSize: '12px' }}
                        >
                          Remove Attendee
                        </button>
                      )}
                    </div>
                  ))}
                  {boothForm.attendees.length < 5 && (
                    <button 
                      type="button" 
                      onClick={boothAddAttendee} 
                      className="btn-secondary"
                      style={{ padding: '8px 16px' }}
                    >
                      Add Attendee
                    </button>
                  )}
                </div>

                <div style={{ marginTop: 16, display: 'flex', gap: 8 }}>
                  <button className="btn-primary" onClick={submitBoothForm} style={{ padding: '10px 16px' }}>
                    Submit Booth Application
                  </button>
                  <button 
                    className="btn-secondary" 
                    onClick={() => {
                      setBoothForm({ boothSize: '2x2', durationWeeks: 1, boothLocation: '', attendees: [{ name: '', email: '', idImage: '' }] });
                      setError('');
                    }} 
                    style={{ padding: '10px 16px' }}
                  >
                    Clear Form
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ACCEPTED APPLICATIONS */}
          {activeTab === 'accepted' && (
            <div className="applications-page">
              <h2 className="page-title-new"><Icon name="success" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />My Accepted Applications</h2>
              <p style={{ marginTop: 0, color: '#555', marginBottom: '1.5rem' }}>View all your approved bazaar and booth applications.</p>
              
              {loadingApplications && (
                <div className="loading-container">
                  <div className="loading-spinner-new"></div>
                  <p>Loading applications...</p>
                </div>
              )}
              
              {!loadingApplications && acceptedApplications.length === 0 && (
                <div className="empty-state-new full">
                  <Icon name="success" size={48} />
                  <h3>No accepted applications yet</h3>
                  <p>Your approved applications will appear here.</p>
                </div>
              )}
              
              {!loadingApplications && acceptedApplications.length > 0 && (
                <div className="events-grid-new">
                  {acceptedApplications.map((app, index) => (
                    <div key={app.id || index} className="event-card-new" style={{ borderTop: `4px solid #28a745` }}>
                      <div className="event-card-header-new">
                        <span className="event-icon"><Icon name={app.type === 'bazaar' ? 'bazaar' : 'vendor'} size={20} /></span>
                        <span style={{ 
                          background: '#28a745', 
                          color: 'white', 
                          padding: '4px 8px', 
                          borderRadius: '4px', 
                          fontSize: '12px',
                          fontWeight: '600'
                        }}>
                          <Icon name="success" size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                          Approved
                        </span>
                      </div>
                      
                      <h3 className="event-title-new">
                        {app.type === 'bazaar' ? app.bazaarName : 'Booth Setup'}
                      </h3>
                      
                      {app.type === 'bazaar' ? (
                        <div className="event-details-new">
                          <div className="event-detail-item">
                            <Icon name="location" size={16} />
                            <span>{app.location}</span>
                          </div>
                          <div className="event-detail-item">
                            <Icon name="date" size={16} />
                            <span>Start: {formatDate(app.startDate)}</span>
                          </div>
                          <div className="event-detail-item">
                            <Icon name="date" size={16} />
                            <span>End: {formatDate(app.endDate)}</span>
                          </div>
                        </div>
                      ) : (
                        <div className="event-details-new">
                          <div className="event-detail-item">
                            <Icon name="time" size={16} />
                            <span>Duration: {app.durationWeeks} week{app.durationWeeks > 1 ? 's' : ''}</span>
                          </div>
                          <div className="event-detail-item">
                            <Icon name="location" size={16} />
                            <span>Location: {app.boothLocation}</span>
                          </div>
                        </div>
                      )}
                      
                      <div className="event-details-new">
                        <div className="event-detail-item">
                          <Icon name="vendor" size={16} />
                          <span>Booth Size: {app.boothSize}</span>
                        </div>
                        <div className="event-detail-item">
                          <Icon name="people" size={16} />
                          <span>Attendees: {app.attendees.length}</span>
                        </div>
                      </div>
                      
                      <div style={{ marginTop: '8px', fontSize: '14px', color: '#666', padding: '0.75rem', background: '#f9fafb', borderRadius: '8px' }}>
                        <p style={{ margin: '4px 0' }}><strong>Applied:</strong> {formatDate(app.appliedAt)}</p>
                        <p style={{ margin: '4px 0' }}><strong>Approved:</strong> {formatDate(app.approvedAt)}</p>
                      </div>
                      
                      {/* Payment Section */}
                      {(app.type === 'booth' || app.type === 'bazaar') && (
                        <div style={{ 
                          marginTop: '1.5rem', 
                          padding: '1.5rem', 
                          background: app.paymentStatus === 'completed' 
                            ? 'linear-gradient(135deg, #d4edda 0%, #c3e6cb 100%)' 
                            : 'linear-gradient(135deg, #fff3cd 0%, #ffeaa7 100%)',
                          border: `2px solid ${app.paymentStatus === 'completed' ? '#28a745' : '#ffc107'}`,
                          borderRadius: '12px',
                          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)'
                        }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', paddingBottom: '1rem', borderBottom: '2px solid rgba(0,0,0,0.1)' }}>
                            <div>
                              <p style={{ margin: 0, fontSize: '14px', color: '#6b7280', fontWeight: '500' }}>Participation Fee</p>
                              <p style={{ margin: '4px 0 0 0', fontSize: '24px', fontWeight: '800', color: app.paymentStatus === 'completed' ? '#059669' : '#d97706' }}>
                                {app.participationFee && app.participationFee > 0 ? `$${app.participationFee.toFixed(2)}` : 'TBD'}
                              </p>
                            </div>
                            <div style={{ 
                              padding: '8px 16px',
                              borderRadius: '8px',
                              background: app.paymentStatus === 'completed' ? '#28a745' : 
                                         (app.paymentDeadline && new Date(app.paymentDeadline) < new Date() ? '#dc3545' : '#ffc107'),
                              color: 'white',
                              fontWeight: '700',
                              fontSize: '13px',
                              boxShadow: '0 2px 8px rgba(0,0,0,0.2)'
                            }}>
                              {app.paymentStatus === 'completed' ? (
                                <>
                                  <Icon name="success" size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                                  Paid
                                </>
                              ) : (
                                app.paymentDeadline && new Date(app.paymentDeadline) < new Date() ? (
                                  <>
                                    <Icon name="warning" size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                                    Overdue
                                  </>
                                ) : (
                                  <>
                                    <Icon name="time" size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                                    Pending
                                  </>
                                )
                              )}
                            </div>
                          </div>
                          
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                            <div>
                              <p style={{ margin: '0 0 4px 0', fontSize: '12px', color: '#6b7280', fontWeight: '500' }}>Payment Deadline</p>
                              <p style={{ margin: 0, fontSize: '14px', fontWeight: '600', color: '#374151' }}>
                                {app.paymentDeadline ? formatDate(app.paymentDeadline) : 'TBD'}
                              </p>
                            </div>
                            <div>
                              <p style={{ margin: '0 0 4px 0', fontSize: '12px', color: '#6b7280', fontWeight: '500' }}>Payment Status</p>
                              <p style={{ margin: 0, fontSize: '14px', fontWeight: '600', color: '#374151' }}>
                                {app.paymentStatus === 'completed' ? 'Completed' : 
                                 (app.paymentDeadline && new Date(app.paymentDeadline) < new Date() ? 'Overdue' : 'Pending')}
                              </p>
                            </div>
                          </div>
                          
                          <div style={{ display: 'flex', gap: '12px', marginTop: '1rem' }}>
                            {app.paymentStatus !== 'completed' && app.participationFee > 0 && (
                              <>
                                <button
                                  onClick={() => handlePaymentClick(app)}
                                  className="btn-primary"
                                  style={{ 
                                    padding: '12px 24px', 
                                    fontSize: '14px',
                                    fontWeight: '600',
                                    flex: 1,
                                    background: 'linear-gradient(135deg, #0d9488 0%, #14b8a6 100%)',
                                    boxShadow: '0 4px 12px rgba(13, 148, 136, 0.3)'
                                  }}
                                >
                                  <Icon name="wallet" size={16} style={{ marginRight: 6, verticalAlign: 'middle' }} />
                                  Pay Participation Fee
                                </button>
                                <button
                                  onClick={() => handleCancelApplication(app)}
                                  className="btn-secondary"
                                  style={{ 
                                    padding: '12px 20px', 
                                    fontSize: '14px', 
                                    background: '#dc3545', 
                                    color: 'white', 
                                    border: 'none',
                                    fontWeight: '600'
                                  }}
                                >
                                  Cancel
                                </button>
                              </>
                            )}
                            {app.paymentStatus !== 'completed' && (!app.participationFee || app.participationFee <= 0) && (
                              <div style={{ 
                                padding: '1rem', 
                                background: 'rgba(255,255,255,0.6)', 
                                borderRadius: '8px',
                                flex: 1,
                                textAlign: 'center'
                              }}>
                                <p style={{ margin: 0, color: '#856404', fontSize: '14px', fontWeight: '500' }}>
                                  <Icon name="info" size={16} style={{ marginRight: 6, verticalAlign: 'middle' }} />
                                  Payment information will be provided by the organizer shortly.
                                </p>
                              </div>
                            )}
                            {app.paymentStatus === 'completed' && (
                              <div style={{ 
                                padding: '1rem', 
                                background: 'rgba(255,255,255,0.6)', 
                                borderRadius: '8px',
                                flex: 1,
                                textAlign: 'center'
                              }}>
                                <p style={{ margin: 0, color: '#059669', fontSize: '14px', fontWeight: '600' }}>
                                  <Icon name="success" size={16} style={{ marginRight: 6, verticalAlign: 'middle' }} />
                                  Payment completed successfully!
                                </p>
                              </div>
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

          {/* ALL APPLICATIONS */}
          {activeTab === 'all' && (
            <div className="applications-page">
              <h2 className="page-title-new"><Icon name="ticket" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />All My Applications</h2>
              <p style={{ marginTop: 0, color: '#555', marginBottom: '1.5rem' }}>View all your applications with their current status.</p>
              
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
              
              {loadingAllApplications && (
                <div className="loading-container">
                  <div className="loading-spinner-new"></div>
                  <p>Loading applications...</p>
                </div>
              )}
              
              {!loadingAllApplications && getFilteredApplications().length === 0 && (
                <div className="empty-state-new full">
                  <Icon name="ticket" size={48} />
                  <h3>{statusFilter === 'all' ? 'No applications found' : `No ${statusFilter} applications found`}</h3>
                </div>
              )}
              
              {!loadingAllApplications && getFilteredApplications().length > 0 && (
                <div className="events-grid-new">
                  {getFilteredApplications().map((app, index) => {
                    const statusBadge = getStatusBadge(app.status);
                    return (
                      <div key={app.id || index} className="event-card-new" style={{ borderTop: `4px solid ${statusBadge.style.background}` }}>
                        <div className="event-card-header-new">
                          <span className="event-icon"><Icon name={app.type === 'bazaar' ? 'bazaar' : app.type === 'loyalty' ? 'star' : 'vendor'} size={20} /></span>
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
                        
                        <h3 className="event-title-new">
                          {app.type === 'bazaar' ? app.bazaarName : app.type === 'loyalty' ? 'GUC Loyalty Program' : 'Booth Setup'}
                        </h3>
                        
                        {app.type === 'bazaar' ? (
                          <div className="event-details-new">
                            <div className="event-detail-item">
                              <Icon name="location" size={16} />
                              <span>{app.location}</span>
                            </div>
                            <div className="event-detail-item">
                              <Icon name="date" size={16} />
                              <span>Start: {formatDate(app.startDate)}</span>
                            </div>
                            <div className="event-detail-item">
                              <Icon name="date" size={16} />
                              <span>End: {formatDate(app.endDate)}</span>
                            </div>
                          </div>
                        ) : app.type === 'loyalty' ? (
                          <div className="event-details-new">
                            <div className="event-detail-item">
                              <Icon name="star" size={16} />
                              <span>Discount: {app.discountRate}%</span>
                            </div>
                            <div className="event-detail-item">
                              <Icon name="ticket" size={16} />
                              <span>Promo Code: {app.promoCode}</span>
                            </div>
                          </div>
                        ) : (
                          <div className="event-details-new">
                            <div className="event-detail-item">
                              <Icon name="time" size={16} />
                              <span>Duration: {app.durationWeeks} week{app.durationWeeks > 1 ? 's' : ''}</span>
                            </div>
                            <div className="event-detail-item">
                              <Icon name="location" size={16} />
                              <span>Location: {app.boothLocation}</span>
                            </div>
                          </div>
                        )}
                        
                        {app.type !== 'loyalty' && (
                          <div className="event-details-new">
                            <div className="event-detail-item">
                              <Icon name="vendor" size={16} />
                              <span>Booth Size: {app.boothSize}</span>
                            </div>
                            <div className="event-detail-item">
                              <Icon name="people" size={16} />
                              <span>Attendees: {app.attendees.length}</span>
                            </div>
                          </div>
                        )}
                        
                        <div style={{ marginTop: '8px', fontSize: '14px', color: '#666', padding: '0.75rem', background: '#f9fafb', borderRadius: '8px' }}>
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
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* LOYALTY PROGRAM */}
          {activeTab === 'loyalty' && (
            <div className="loyalty-page">
              <div style={{ marginBottom: '2rem' }}>
                <h2 className="page-title-new">
                  <Icon name="star" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />
                  GUC Loyalty Program
                </h2>
                <p style={{ marginTop: '0.5rem', color: '#6b7280', fontSize: '1rem' }}>
                  Join the GUC Loyalty Program to offer special discounts to GUC students and staff. 
                  Increase your visibility and customer base!
                </p>
              </div>

              {error && (
                <div style={{ 
                  padding: '1rem', 
                  background: '#fef2f2', 
                  color: '#dc2626', 
                  borderRadius: '8px', 
                  marginBottom: '1rem',
                  border: '1px solid #fecaca'
                }}>
                  {error}
                </div>
              )}
              
              {loadingLoyalty && (
                <div className="loading-container">
                  <div className="loading-spinner-new"></div>
                  <p>Loading application status...</p>
                </div>
              )}
              
              {!loadingLoyalty && loyaltyApplication && (
                <div className="form-card-new" style={{ marginBottom: '1.5rem' }}>
                  <div style={{ 
                    padding: '1.5rem', 
                    background: loyaltyApplication.status === 'approved' 
                      ? 'linear-gradient(135deg, #d4edda 0%, #c3e6cb 100%)' 
                      : loyaltyApplication.status === 'rejected' 
                      ? 'linear-gradient(135deg, #f8d7da 0%, #f5c6cb 100%)' 
                      : 'linear-gradient(135deg, #fff3cd 0%, #ffeaa7 100%)',
                    border: `2px solid ${loyaltyApplication.status === 'approved' ? '#28a745' : 
                                       loyaltyApplication.status === 'rejected' ? '#dc3545' : '#ffc107'}`,
                    borderRadius: '12px',
                    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)'
                  }}>
                    <div style={{ 
                      display: 'flex', 
                      justifyContent: 'space-between', 
                      alignItems: 'center', 
                      marginBottom: '1.5rem',
                      paddingBottom: '1rem',
                      borderBottom: '2px solid rgba(0,0,0,0.1)'
                    }}>
                      <div>
                        <p style={{ margin: 0, fontWeight: '700', fontSize: '18px', color: '#1f2937' }}>
                          Application Status
                        </p>
                        <p style={{ margin: '4px 0 0 0', fontSize: '14px', color: '#6b7280' }}>
                          {loyaltyApplication.status.charAt(0).toUpperCase() + loyaltyApplication.status.slice(1)}
                        </p>
                      </div>
                      <span style={{ 
                        padding: '8px 16px',
                        borderRadius: '8px',
                        background: loyaltyApplication.status === 'approved' ? '#28a745' : 
                                   loyaltyApplication.status === 'rejected' ? '#dc3545' : '#ffc107',
                        color: 'white',
                        fontWeight: '700',
                        fontSize: '14px',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.2)'
                      }}>
                        {loyaltyApplication.status === 'approved' ? (
                          <>
                            <Icon name="success" size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                            Approved
                          </>
                        ) : loyaltyApplication.status === 'rejected' ? (
                          <>
                            <Icon name="error" size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                            Rejected
                          </>
                        ) : (
                          <>
                            <Icon name="time" size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                            Pending
                          </>
                        )}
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
                            <div style={{ 
                              padding: '1rem', 
                              background: 'rgba(255,255,255,0.8)', 
                              borderRadius: '8px', 
                              marginBottom: '1rem',
                              border: '1px solid rgba(0,0,0,0.1)'
                            }}>
                              <p style={{ margin: '0 0 0.75rem 0', color: '#856404', fontSize: '15px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: 8 }}>
                                <Icon name="time" size={18} style={{ color: '#856404' }} />
                                Your application is under review
                              </p>
                              <p style={{ margin: 0, color: '#6b7280', fontSize: '14px' }}>
                                You will be notified once a decision is made.
                              </p>
                            </div>
                            <div style={{ 
                              marginTop: '1rem', 
                              padding: '1.25rem', 
                              background: 'white', 
                              borderRadius: '10px', 
                              border: '2px solid #e5e7eb',
                              boxShadow: '0 2px 8px rgba(0,0,0,0.05)'
                            }}>
                              <h4 style={{ margin: '0 0 1rem 0', fontSize: '16px', fontWeight: '700', color: '#1f2937' }}>
                                Application Details
                              </h4>
                              <div style={{ display: 'grid', gap: '0.75rem' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0' }}>
                                  <span style={{ fontSize: '14px', color: '#6b7280', fontWeight: '500' }}>Discount Rate:</span>
                                  <span style={{ fontSize: '16px', fontWeight: '700', color: '#059669' }}>{loyaltyApplication.discountRate}%</span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0' }}>
                                  <span style={{ fontSize: '14px', color: '#6b7280', fontWeight: '500' }}>Promo Code:</span>
                                  <code style={{ 
                                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', 
                                    color: 'white',
                                    padding: '6px 12px', 
                                    borderRadius: '6px',
                                    fontWeight: '700',
                                    fontSize: '14px',
                                    letterSpacing: '1px'
                                  }}>
                                    {loyaltyApplication.promoCode}
                                  </code>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0', borderTop: '1px solid #e5e7eb', marginTop: '0.5rem', paddingTop: '0.75rem' }}>
                                  <span style={{ fontSize: '14px', color: '#6b7280', fontWeight: '500' }}>Applied:</span>
                                  <span style={{ fontSize: '14px', fontWeight: '600', color: '#374151' }}>{formatDate(loyaltyApplication.createdAt)}</span>
                                </div>
                              </div>
                            </div>
                            <div style={{ marginTop: '1.5rem' }}>
                              <button
                                onClick={handleCancelLoyaltyParticipation}
                                className="btn-secondary"
                                style={{ 
                                  padding: '12px 24px', 
                                  background: '#dc3545', 
                                  color: 'white', 
                                  border: 'none',
                                  borderRadius: '8px',
                                  fontWeight: '600',
                                  fontSize: '14px',
                                  cursor: 'pointer',
                                  transition: 'all 0.2s',
                                  boxShadow: '0 2px 8px rgba(220, 53, 69, 0.3)'
                                }}
                                onMouseEnter={(e) => e.target.style.background = '#c82333'}
                                onMouseLeave={(e) => e.target.style.background = '#dc3545'}
                              >
                                Cancel Application
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    )}
                    
                    {loyaltyApplication.status === 'approved' && (
                      <div style={{ marginTop: '1rem' }}>
                        <div style={{ 
                          padding: '1rem', 
                          background: 'rgba(255,255,255,0.9)', 
                          borderRadius: '8px', 
                          marginBottom: '1rem',
                          border: '2px solid #28a745'
                        }}>
                          <p style={{ margin: 0, color: '#155724', fontSize: '16px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <Icon name="success" size={20} style={{ color: '#28a745' }} />
                            Congratulations! Your application has been approved!
                          </p>
                          <p style={{ margin: '8px 0 0 0', color: '#059669', fontSize: '14px' }}>
                            You are now part of the GUC Loyalty Program. Your discount offer is now visible to all GUC students and staff.
                          </p>
                        </div>
                        {loyaltyApplication.cancelled && (
                          <div style={{ 
                            marginTop: '1rem', 
                            padding: '1rem', 
                            background: '#f8d7da', 
                            borderRadius: '8px', 
                            border: '2px solid #f5c6cb' 
                          }}>
                            <p style={{ margin: 0, color: '#721c24', fontWeight: '700', fontSize: '15px' }}>
                              ⚠ Participation Cancelled
                            </p>
                            <p style={{ margin: '8px 0 0 0', color: '#721c24', fontSize: '14px' }}>
                              Cancelled on: {formatDate(loyaltyApplication.cancelledAt)}
                            </p>
                          </div>
                        )}
                        {!loyaltyApplication.cancelled && (
                          <>
                            <div style={{ 
                              marginTop: '1rem', 
                              padding: '1.5rem', 
                              background: 'white', 
                              borderRadius: '12px', 
                              border: '2px solid #c3e6cb',
                              boxShadow: '0 4px 12px rgba(0,0,0,0.08)'
                            }}>
                              <h4 style={{ margin: '0 0 1.25rem 0', fontSize: '18px', fontWeight: '700', color: '#1f2937', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <Icon name="star" size={20} style={{ color: '#f59e0b' }} />
                                Your Loyalty Program Details
                              </h4>
                              <div style={{ display: 'grid', gap: '1rem' }}>
                                <div style={{ 
                                  display: 'flex', 
                                  justifyContent: 'space-between', 
                                  alignItems: 'center', 
                                  padding: '1rem',
                                  background: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)',
                                  borderRadius: '8px',
                                  border: '1px solid #86efac'
                                }}>
                                  <div>
                                    <span style={{ fontSize: '13px', color: '#6b7280', fontWeight: '500', display: 'block', marginBottom: '4px' }}>Discount Rate</span>
                                    <span style={{ fontSize: '24px', fontWeight: '800', color: '#059669' }}>{loyaltyApplication.discountRate}%</span>
                                  </div>
                                  <Icon name="star" size={32} style={{ color: '#f59e0b' }} />
                                </div>
                                <div style={{ 
                                  display: 'flex', 
                                  justifyContent: 'space-between', 
                                  alignItems: 'center', 
                                  padding: '1rem',
                                  background: 'linear-gradient(135deg, #faf5ff 0%, #f3e8ff 100%)',
                                  borderRadius: '8px',
                                  border: '1px solid #c084fc'
                                }}>
                                  <div>
                                    <span style={{ fontSize: '13px', color: '#6b7280', fontWeight: '500', display: 'block', marginBottom: '4px' }}>Promo Code</span>
                                    <code style={{ 
                                      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', 
                                      color: 'white',
                                      padding: '8px 16px', 
                                      borderRadius: '8px',
                                      fontWeight: '800',
                                      fontSize: '18px',
                                      letterSpacing: '2px',
                                      display: 'inline-block'
                                    }}>
                                      {loyaltyApplication.promoCode}
                                    </code>
                                  </div>
                                  <Icon name="ticket" size={28} style={{ color: '#8b5cf6' }} />
                                </div>
                                <div style={{ 
                                  padding: '1rem',
                                  background: '#f9fafb',
                                  borderRadius: '8px',
                                  border: '1px solid #e5e7eb',
                                  marginTop: '0.5rem'
                                }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                                    <span style={{ fontSize: '13px', color: '#6b7280', fontWeight: '500' }}>Approved:</span>
                                    <span style={{ fontSize: '14px', fontWeight: '600', color: '#374151' }}>
                                      {formatDate(loyaltyApplication.reviewedAt || loyaltyApplication.updatedAt)}
                                    </span>
                                  </div>
                                  <div style={{ paddingTop: '0.75rem', borderTop: '1px solid #e5e7eb' }}>
                                    <p style={{ margin: '0 0 0.5rem 0', fontSize: '13px', fontWeight: '700', color: '#374151' }}>
                                      Terms and Conditions:
                                    </p>
                                    <p style={{ 
                                      margin: 0, 
                                      fontSize: '14px', 
                                      color: '#4b5563', 
                                      whiteSpace: 'pre-wrap',
                                      lineHeight: '1.6',
                                      padding: '0.75rem',
                                      background: 'white',
                                      borderRadius: '6px',
                                      border: '1px solid #e5e7eb'
                                    }}>
                                      {loyaltyApplication.termsAndConditions}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            </div>
                            <div style={{ marginTop: '1.5rem' }}>
                              <button
                                onClick={handleCancelLoyaltyParticipation}
                                className="btn-secondary"
                                style={{ 
                                  padding: '12px 24px', 
                                  background: '#dc3545', 
                                  color: 'white', 
                                  border: 'none',
                                  borderRadius: '8px',
                                  fontWeight: '600',
                                  fontSize: '14px',
                                  cursor: 'pointer',
                                  transition: 'all 0.2s',
                                  boxShadow: '0 2px 8px rgba(220, 53, 69, 0.3)'
                                }}
                                onMouseEnter={(e) => e.target.style.background = '#c82333'}
                                onMouseLeave={(e) => e.target.style.background = '#dc3545'}
                              >
                                Cancel Participation
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                    
                    {loyaltyApplication.status === 'rejected' && loyaltyApplication.rejectionReason && (
                      <div style={{ marginTop: '1rem' }}>
                        <div style={{ 
                          padding: '1rem', 
                          background: 'rgba(255,255,255,0.9)', 
                          borderRadius: '8px', 
                          marginBottom: '1rem',
                          border: '2px solid #dc3545'
                        }}>
                          <p style={{ margin: 0, color: '#721c24', fontSize: '16px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <Icon name="error" size={20} style={{ color: '#dc3545' }} />
                            Application Rejected
                          </p>
                        </div>
                        <div style={{ 
                          padding: '1.25rem', 
                          background: '#f8d7da', 
                          borderRadius: '10px', 
                          border: '2px solid #f5c6cb',
                          boxShadow: '0 2px 8px rgba(0,0,0,0.05)'
                        }}>
                          <p style={{ margin: '0 0 0.75rem 0', color: '#721c24', fontWeight: '700', fontSize: '15px' }}>
                            Rejection Reason:
                          </p>
                          <p style={{ margin: '0 0 1rem 0', color: '#721c24', fontSize: '14px', lineHeight: '1.6' }}>
                            {loyaltyApplication.rejectionReason}
                          </p>
                          <div style={{ paddingTop: '0.75rem', borderTop: '1px solid #f5c6cb' }}>
                            <span style={{ fontSize: '13px', color: '#721c24', fontWeight: '600' }}>
                              Rejected on: {formatDate(loyaltyApplication.reviewedAt || loyaltyApplication.updatedAt)}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
                
                {(!loyaltyApplication || loyaltyApplication.status === 'rejected') && (
                  <div className="form-card-new">
                    <div style={{ 
                      padding: '1.5rem', 
                      background: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)',
                      borderRadius: '12px',
                      border: '2px solid #0ea5e9',
                      marginBottom: '1.5rem'
                    }}>
                      <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '20px', fontWeight: '700', color: '#0c4a6e', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Icon name="star" size={24} style={{ color: '#f59e0b' }} />
                        Apply to GUC Loyalty Program
                      </h3>
                      <p style={{ margin: 0, color: '#075985', fontSize: '14px', lineHeight: '1.6' }}>
                        Fill out the form below to apply for the GUC Loyalty Program. Once approved, your discount offer will be visible to all GUC students and staff.
                      </p>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
                      <div>
                        <label style={{ display: 'block', fontWeight: 600, marginBottom: 8, fontSize: '14px', color: '#374151' }}>
                          Discount Rate (%)
                        </label>
                        <input 
                          type="number" 
                          min="0" 
                          max="100" 
                          step="0.1"
                          style={{ 
                            width: '100%', 
                            padding: '12px', 
                            borderRadius: '8px', 
                            border: '2px solid #d1d5db',
                            fontSize: '14px',
                            transition: 'all 0.2s'
                          }} 
                          placeholder="e.g., 10"
                          value={loyaltyForm.discountRate}
                          onChange={e => setLoyaltyForm({ ...loyaltyForm, discountRate: e.target.value })}
                          onFocus={(e) => e.target.style.borderColor = '#0d9488'}
                          onBlur={(e) => e.target.style.borderColor = '#d1d5db'}
                        />
                        <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#6b7280' }}>
                          Enter a discount percentage (0-100%)
                        </p>
                      </div>
                      <div>
                        <label style={{ display: 'block', fontWeight: 600, marginBottom: 8, fontSize: '14px', color: '#374151' }}>
                          Promo Code
                        </label>
                        <input 
                          type="text" 
                          style={{ 
                            width: '100%', 
                            padding: '12px', 
                            borderRadius: '8px', 
                            border: '2px solid #d1d5db',
                            fontSize: '14px',
                            textTransform: 'uppercase',
                            transition: 'all 0.2s'
                          }} 
                          placeholder="e.g., GUC10"
                          value={loyaltyForm.promoCode}
                          onChange={e => setLoyaltyForm({ ...loyaltyForm, promoCode: e.target.value.toUpperCase() })}
                          onFocus={(e) => e.target.style.borderColor = '#0d9488'}
                          onBlur={(e) => e.target.style.borderColor = '#d1d5db'}
                        />
                        <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#6b7280' }}>
                          Unique code customers will use to claim discount
                        </p>
                      </div>
                    </div>
                    
                    <div style={{ marginBottom: '1.5rem' }}>
                      <label style={{ display: 'block', fontWeight: 600, marginBottom: 8, fontSize: '14px', color: '#374151' }}>
                        Terms and Conditions
                      </label>
                      <textarea 
                        style={{ 
                          width: '100%', 
                          padding: '12px', 
                          minHeight: '150px', 
                          resize: 'vertical', 
                          borderRadius: '8px', 
                          border: '2px solid #d1d5db',
                          fontSize: '14px',
                          fontFamily: 'inherit',
                          lineHeight: '1.6',
                          transition: 'all 0.2s'
                        }} 
                        placeholder="Enter the terms and conditions for your discount offer. For example: 'Valid only on weekdays', 'Minimum purchase required', 'Cannot be combined with other offers', etc."
                        value={loyaltyForm.termsAndConditions}
                        onChange={e => setLoyaltyForm({ ...loyaltyForm, termsAndConditions: e.target.value })}
                        onFocus={(e) => e.target.style.borderColor = '#0d9488'}
                        onBlur={(e) => e.target.style.borderColor = '#d1d5db'}
                      />
                      <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#6b7280' }}>
                        Clearly describe the terms and conditions for your discount offer
                      </p>
                    </div>
                    
                    <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', paddingTop: '1rem', borderTop: '2px solid #e5e7eb' }}>
                      <button 
                        className="btn-secondary" 
                        onClick={() => {
                          setLoyaltyForm({ discountRate: '', promoCode: '', termsAndConditions: '' });
                          setError('');
                        }} 
                        style={{ 
                          padding: '12px 24px',
                          fontSize: '14px',
                          fontWeight: '600'
                        }}
                      >
                        Clear Form
                      </button>
                      <button 
                        className="btn-primary" 
                        onClick={submitLoyaltyForm} 
                        style={{ 
                          padding: '12px 24px',
                          fontSize: '14px',
                          fontWeight: '600',
                          background: 'linear-gradient(135deg, #0d9488 0%, #14b8a6 100%)',
                          boxShadow: '0 4px 12px rgba(13, 148, 136, 0.3)'
                        }}
                      >
                        Submit Application
                      </button>
                    </div>
                  </div>
                )}
            </div>
          )}
        </>
      )}

      {/* Bazaar Application Modal */}
      <Modal
        isOpen={showBazaarApplicationModal}
        onClose={() => {
          setShowBazaarApplicationModal(false);
          setSelectedBazaar(null);
          setForm({ boothSize: '2x2', attendees: [{ name: '', email: '', idImage: '' }] });
          setError('');
          setMessage({ type: '', text: '' });
        }}
        title={selectedBazaar ? `Apply to ${selectedBazaar.name}` : 'Apply to Bazaar'}
        size="lg"
      >
        {selectedBazaar && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div style={{ padding: '1rem', background: '#f9fafb', borderRadius: '8px' }}>
              <p style={{ margin: '0 0 0.5rem', fontWeight: 600 }}>Bazaar Details:</p>
              <p style={{ margin: '0.25rem 0', fontSize: '0.875rem' }}><strong>Location:</strong> {selectedBazaar.location}</p>
              <p style={{ margin: '0.25rem 0', fontSize: '0.875rem' }}><strong>Start Date:</strong> {formatDate(selectedBazaar.startDate)}</p>
              <p style={{ margin: '0.25rem 0', fontSize: '0.875rem' }}><strong>End Date:</strong> {formatDate(selectedBazaar.endDate)}</p>
              <p style={{ margin: '0.25rem 0', fontSize: '0.875rem' }}><strong>Register by:</strong> {formatDate(selectedBazaar.registrationDeadline)}</p>
            </div>

            {error && (
              <div style={{ padding: '1rem', background: '#fef2f2', color: '#dc2626', borderRadius: '8px', border: '1px solid #fecaca' }}>
                {error}
              </div>
            )}

            {message.text && (
              <div className={`modal-message-new ${message.type}`}>
                {message.text}
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: 8 }}>Booth Size:</label>
              <select 
                value={form.boothSize} 
                onChange={e => setForm({ ...form, boothSize: e.target.value })}
                style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '14px' }}
              >
                <option value="2x2">2x2</option>
                <option value="4x4">4x4</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: 8 }}>
                Attendees (max 5) - Upload ID for each attendee
              </label>
              {form.attendees.map((a, idx) => (
                <div key={idx} style={{ border: '1px solid #e5e7eb', padding: '1rem', borderRadius: '8px', marginBottom: '1rem', background: '#fff' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, marginBottom: 4 }}>Name</label>
                      <input 
                        placeholder="Enter name" 
                        value={a.name} 
                        onChange={e => updateAttendee(idx, 'name', e.target.value)} 
                        style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '14px' }} 
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, marginBottom: 4 }}>Email</label>
                      <input 
                        type="email"
                        placeholder="Enter email" 
                        value={a.email} 
                        onChange={e => updateAttendee(idx, 'email', e.target.value)} 
                        style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '14px' }} 
                      />
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, marginBottom: 4 }}>
                      Upload ID Image (Required)
                    </label>
                    <input 
                      type="file" 
                      accept="image/*" 
                      style={{ padding: '8px', width: '100%', borderRadius: '8px', border: '1px solid #d1d5db' }}
                      onChange={(e) => {
                        const file = e.target.files[0];
                        if (file) handleIdImageUpload(idx, file, false);
                      }}
                    />
                    {a.idImage && (
                      <div style={{ marginTop: 12 }}>
                        <img 
                          src={a.idImage} 
                          alt="ID Preview" 
                          style={{ maxWidth: '200px', maxHeight: '150px', border: '1px solid #ddd', borderRadius: '8px', objectFit: 'cover' }}
                        />
                        <p style={{ fontSize: '12px', color: '#28a745', marginTop: 8, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 4 }}>
                          <Icon name="success" size={14} />
                          ID uploaded successfully
                        </p>
                      </div>
                    )}
                  </div>
                  {form.attendees.length > 1 && (
                    <button 
                      type="button" 
                      onClick={() => removeAttendee(idx)} 
                      className="btn-secondary"
                      style={{ marginTop: 12, padding: '8px 16px', fontSize: '14px', background: '#dc3545', color: 'white', border: 'none' }}
                    >
                      Remove Attendee
                    </button>
                  )}
                </div>
              ))}
              {form.attendees.length < 5 && (
                <button 
                  type="button" 
                  onClick={addAttendee} 
                  className="btn-secondary"
                  style={{ padding: '10px 20px', fontSize: '14px' }}
                >
                  + Add Attendee
                </button>
              )}
            </div>

            {message.text && (
              <div className={`modal-message-new ${message.type}`}>
                {message.text}
              </div>
            )}

            <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', paddingTop: '1rem', borderTop: '1px solid #e5e7eb' }}>
              <button 
                className="btn-secondary" 
                onClick={() => {
                  setShowBazaarApplicationModal(false);
                  setSelectedBazaar(null);
                  setForm({ boothSize: '2x2', attendees: [{ name: '', email: '', idImage: '' }] });
                  setError('');
                  setMessage({ type: '', text: '' });
                }}
                disabled={submitting}
                style={{ padding: '10px 20px' }}
              >
                Cancel
              </button>
              <button 
                className="btn-primary" 
                disabled={submitting} 
                onClick={submitApplication}
                style={{ padding: '10px 20px' }}
              >
                {submitting ? 'Submitting...' : 'Submit Application'}
              </button>
            </div>
          </div>
        )}
      </Modal>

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
    </DashboardLayout>
  );
};

export default VendorDashboard;
