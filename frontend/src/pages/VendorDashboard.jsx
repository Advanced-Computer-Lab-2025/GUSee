import React, { useState, useEffect } from 'react';
import DashboardLayout from '../components/layout/DashboardLayout';
import { Card, Button, Modal, Input } from '../components/ui';
import { vendorAPI, boothAPI, vendorApplicationsAPI, notificationAPI } from '../services/api';
import NotificationBell from '../components/NotificationBell';
import ConfirmationModal from '../components/ConfirmationModal';
import Toast from '../components/Toast';
import { Icon, Icons } from '../utils/icons';
import './StudentDashboard.css';
import './VendorDashboard.css';

// API base for direct calls
const API_ROOT = (import.meta?.env?.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");

// Get auth headers helper
const getAuthHeaders = () => {
  const sessionId = localStorage.getItem("sessionId") || "";
  return {
    "Content-Type": "application/json",
    Authorization: `Session ${sessionId}`,
    "x-session-id": sessionId,
    "session-id": sessionId,
  };
};

const VendorDashboard = () => {
  const [activeTab, setActiveTab] = useState('home');
  const [vendorData, setVendorData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [bazaars, setBazaars] = useState([]);
  const [myApplications, setMyApplications] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  
  // Modals
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [selectedBazaar, setSelectedBazaar] = useState(null);
  const [applying, setApplying] = useState(false);
  const [applicationMessage, setApplicationMessage] = useState({ type: '', text: '' });
  
  // Loyalty Program
  const [showLoyaltyModal, setShowLoyaltyModal] = useState(false);
  const [loyaltyApplication, setLoyaltyApplication] = useState(null);
  const [loyaltyFormData, setLoyaltyFormData] = useState({
    discountRate: '',
    promoCode: '',
    termsAndConditions: ''
  });
  const [submittingLoyalty, setSubmittingLoyalty] = useState(false);
  const [loyaltyMessage, setLoyaltyMessage] = useState({ type: '', text: '' });
  
  // Application form data
  const [applicationData, setApplicationData] = useState({
    boothSize: '2x2',
    attendees: [{ name: '', email: '', idImage: '' }]
  });
  
  // Toast and Confirmation
  const [toast, setToast] = useState({ isVisible: false, message: '', type: 'info' });
  const [confirmationModal, setConfirmationModal] = useState({
    isOpen: false,
    title: '',
    message: '',
    details: null,
    type: 'warning',
    onConfirm: null
  });

  useEffect(() => {
    const stored = localStorage.getItem('userData');
    if (stored) {
      setVendorData(JSON.parse(stored));
    }
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      
      // Get upcoming bazaars
      const bazaarsRes = await vendorAPI.getUpcomingBazaars().catch(() => ({ results: [] }));
      const bazaarList = bazaarsRes?.results || bazaarsRes || [];
      setBazaars(Array.isArray(bazaarList) ? bazaarList : []);

      // Get all applications - backend returns { bazaarApplications: [], boothApplications: [] }
      const applicationsRes = await vendorApplicationsAPI.getAllMyApplications().catch((err) => {
        console.error('❌ Error fetching applications:', err);
        return { bazaarApplications: [], boothApplications: [] };
      });
      
      console.log('📋 Raw Applications Response:', applicationsRes);
      
      // Handle different response structures
      let bazaarApps = [];
      let boothApps = [];
      let loyaltyApps = [];
      
      // Backend returns: { bazaarApplications: [...], boothApplications: [...], loyaltyApplications: [...] }
      // Also supports: { applications: [...] } as fallback
      if (applicationsRes?.bazaarApplications && Array.isArray(applicationsRes.bazaarApplications)) {
        bazaarApps = applicationsRes.bazaarApplications;
        console.log('✅ Found bazaarApplications:', bazaarApps.length);
      } else if (applicationsRes?.applications && Array.isArray(applicationsRes.applications)) {
        // Fallback: if response has combined applications array, filter by type
        bazaarApps = applicationsRes.applications.filter(a => a.type === 'bazaar' || a.appType === 'bazaar');
        console.log('⚠️ Using fallback from applications array for bazaarApplications:', bazaarApps.length);
      } else if (Array.isArray(applicationsRes)) {
        // Fallback: if response is directly an array, filter by type
        bazaarApps = applicationsRes.filter(a => a.type === 'bazaar' || a.appType === 'bazaar');
        console.log('⚠️ Using fallback for bazaarApplications:', bazaarApps.length);
      } else {
        console.warn('⚠️ No bazaarApplications found in response');
      }
      
      if (applicationsRes?.boothApplications && Array.isArray(applicationsRes.boothApplications)) {
        boothApps = applicationsRes.boothApplications;
        console.log('✅ Found boothApplications:', boothApps.length);
      } else if (applicationsRes?.applications && Array.isArray(applicationsRes.applications)) {
        // Fallback: if response has combined applications array, filter by type
        boothApps = applicationsRes.applications.filter(a => a.type === 'booth' || a.appType === 'booth');
        console.log('⚠️ Using fallback from applications array for boothApplications:', boothApps.length);
      } else if (Array.isArray(applicationsRes)) {
        // Fallback: if response is directly an array, filter by type
        boothApps = applicationsRes.filter(a => a.type === 'booth' || a.appType === 'booth');
        console.log('⚠️ Using fallback for boothApplications:', boothApps.length);
      } else {
        console.warn('⚠️ No boothApplications found in response');
      }
      
      if (applicationsRes?.loyaltyApplications && Array.isArray(applicationsRes.loyaltyApplications)) {
        loyaltyApps = applicationsRes.loyaltyApplications;
        console.log('✅ Found loyaltyApplications:', loyaltyApps.length);
      } else if (applicationsRes?.applications && Array.isArray(applicationsRes.applications)) {
        // Fallback: if response has combined applications array, filter by type
        loyaltyApps = applicationsRes.applications.filter(a => a.type === 'loyalty' || a.appType === 'loyalty');
        console.log('⚠️ Using fallback from applications array for loyaltyApplications:', loyaltyApps.length);
      } else if (Array.isArray(applicationsRes)) {
        // Fallback: if response is directly an array, filter by type
        loyaltyApps = applicationsRes.filter(a => a.type === 'loyalty' || a.appType === 'loyalty');
        console.log('⚠️ Using fallback for loyaltyApplications:', loyaltyApps.length);
      } else {
        console.warn('⚠️ No loyaltyApplications found in response');
      }
      
      // Map bazaar applications - need to extract bazaarId from the populated bazaarId field
      const allApps = [
        ...bazaarApps.map(a => {
          // The backend populates bazaarId, so it might be an object with _id
          // Also check if bazaarId is in the original application data
          const bazaarIdValue = a.bazaarId?._id || 
                                 a.bazaarId || 
                                 a.bazaar?._id ||
                                 (typeof a.bazaarId === 'string' ? a.bazaarId : null);
          
          return {
            ...a, 
            _id: a.id || a._id || a.applicationId,
            appType: 'bazaar',
            type: 'bazaar',
            bazaarName: a.bazaarName || a.bazaarId?.name || 'Unknown Bazaar',
            bazaarId: bazaarIdValue,
            boothType: a.boothSize || 'N/A',
            boothSize: a.boothSize,
            status: a.status || 'pending',
            location: a.location || a.bazaarId?.location || 'TBD',
            createdAt: a.appliedAt || a.createdAt || new Date(),
            appliedAt: a.appliedAt || a.createdAt,
            startDate: a.startDate || a.bazaarId?.startDate,
            endDate: a.endDate || a.bazaarId?.endDate
          };
        }),
        ...boothApps.map(a => ({ 
          ...a, 
          _id: a.id || a._id || a.applicationId,
          appType: 'booth',
          type: 'booth',
          bazaarName: 'Standalone Booth',
          boothType: a.boothSize || 'N/A',
          boothSize: a.boothSize,
          status: a.status || 'pending',
          createdAt: a.appliedAt || a.createdAt || new Date(),
          appliedAt: a.appliedAt || a.createdAt
        })),
        ...loyaltyApps.map(a => ({
          ...a,
          _id: a.id || a._id || a.applicationId,
          appType: 'loyalty',
          type: 'loyalty',
          bazaarName: a.bazaarName || 'GUC Loyalty Program',
          status: a.status || 'pending',
          createdAt: a.appliedAt || a.createdAt || new Date(),
          appliedAt: a.appliedAt || a.createdAt
        }))
      ];
      
      console.log('📋 Final Processed Applications:', allApps);
      console.log('📋 Total Applications:', allApps.length);
      setMyApplications(allApps);

      // Load notifications
      try {
        const notifsRes = await notificationAPI.getNotifications({ limit: 50 });
        const notifs = notifsRes?.notifications || notifsRes || [];
        const notificationsArray = Array.isArray(notifs) ? notifs : [];
        setNotifications(notificationsArray);
        const unread = notifsRes?.unreadCount;
        if (unread !== undefined && unread !== null) {
          setUnreadCount(unread);
        } else {
          const unreadCount = notificationsArray.filter(n => !n.isRead).length;
          setUnreadCount(unreadCount);
        }
      } catch (e) {
        console.error('Notifications error:', e);
        setNotifications([]);
        setUnreadCount(0);
      }

      // Load loyalty application status
      try {
        const loyaltyRes = await vendorApplicationsAPI.getMyLoyaltyApplication().catch(() => null);
        if (loyaltyRes) {
          setLoyaltyApplication(loyaltyRes);
        }
      } catch (e) {
        console.error('Loyalty application error:', e);
      }

    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const showToast = (message, type = 'info') => {
    setToast({ isVisible: true, message, type });
  };

  const handleAddAttendee = () => {
    if (applicationData.attendees.length < 5) {
      setApplicationData({
        ...applicationData,
        attendees: [...applicationData.attendees, { name: '', email: '', idImage: '' }]
      });
    } else {
      showToast('Maximum 5 attendees allowed', 'warning');
    }
  };

  const handleRemoveAttendee = (index) => {
    if (applicationData.attendees.length > 1) {
      const newAttendees = applicationData.attendees.filter((_, i) => i !== index);
      setApplicationData({ ...applicationData, attendees: newAttendees });
    } else {
      showToast('At least one attendee is required', 'warning');
    }
  };

  const handleAttendeeChange = (index, field, value) => {
    const newAttendees = [...applicationData.attendees];
    newAttendees[index][field] = value;
    setApplicationData({ ...applicationData, attendees: newAttendees });
  };

  const handleImageUpload = (index, file) => {
    if (!file) return;
    
    if (file.size > 5 * 1024 * 1024) {
      showToast('Image size must be less than 5MB', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      handleAttendeeChange(index, 'idImage', reader.result);
    };
    reader.onerror = () => {
      showToast('Failed to read image file', 'error');
    };
    reader.readAsDataURL(file);
  };

  const validateApplication = () => {
    if (applicationData.attendees.length === 0) {
      showToast('At least one attendee is required', 'error');
      return false;
    }

    for (let i = 0; i < applicationData.attendees.length; i++) {
      const attendee = applicationData.attendees[i];
      if (!attendee.name.trim()) {
        showToast(`Attendee ${i + 1}: Name is required`, 'error');
        return false;
      }
      if (!attendee.email.trim()) {
        showToast(`Attendee ${i + 1}: Email is required`, 'error');
        return false;
      }
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(attendee.email)) {
        showToast(`Attendee ${i + 1}: Invalid email format`, 'error');
        return false;
      }
      if (!attendee.idImage || !attendee.idImage.startsWith('data:image/')) {
        showToast(`Attendee ${i + 1}: ID image is required`, 'error');
        return false;
      }
    }
    return true;
  };

  const handleApply = async (e) => {
    e.preventDefault();
    
    if (!validateApplication()) {
      return;
    }

    setConfirmationModal({
      isOpen: true,
      title: 'Submit Application?',
      message: `Are you sure you want to apply for a booth at "${selectedBazaar?.name}"?`,
      details: [
        `Booth Size: ${applicationData.boothSize}`,
        `Number of Attendees: ${applicationData.attendees.length}`,
        'This will submit your application for review',
        'You will be notified once your application is reviewed'
      ],
      type: 'info',
      confirmText: 'Yes, Submit',
      onConfirm: () => proceedWithApplication()
    });
  };

  const proceedWithApplication = async () => {
    setApplying(true);
    setApplicationMessage({ type: '', text: '' });
    
    try {
      const payload = {
        boothSize: applicationData.boothSize,
        attendees: applicationData.attendees.map(a => ({
          name: a.name.trim(),
          email: a.email.trim().toLowerCase(),
          idImage: a.idImage
        }))
      };

      console.log('📤 Submitting application:', {
        bazaarId: selectedBazaar._id,
        payload: { ...payload, attendees: payload.attendees.map(a => ({ ...a, idImage: a.idImage ? '[IMAGE_DATA]' : null })) }
      });
      
      const result = await vendorAPI.applyToBazaar(selectedBazaar._id, payload);
      
      console.log('✅ Application submitted successfully:', result);
      
      setApplicationMessage({ type: 'success', text: 'Application submitted successfully! You will be notified once it is reviewed.' });
      showToast('Application submitted successfully!', 'success');
      
      // Reset form
      setApplicationData({
        boothSize: '2x2',
        attendees: [{ name: '', email: '', idImage: '' }]
      });
      
      // Store the bazaarId temporarily to help with matching
      const appliedBazaarId = selectedBazaar._id;
      const appliedBazaarName = selectedBazaar.name;
      
      // Reload data immediately to show the new application
      await loadData();
      
      // After reload, ensure the new application has the bazaarId
      setMyApplications(prev => prev.map(app => {
        if (app.type === 'bazaar' && 
            (app.bazaarName === appliedBazaarName || !app.bazaarId) &&
            app.status === 'pending') {
          return { ...app, bazaarId: appliedBazaarId };
        }
        return app;
      }));
      
      // Close modal after a short delay to show success message
      setTimeout(() => {
        setShowApplyModal(false);
        setSelectedBazaar(null);
        setApplicationMessage({ type: '', text: '' });
      }, 1500);

    } catch (error) {
      console.error('❌ Error applying:', error);
      console.error('❌ Error details:', {
        message: error.message,
        status: error.status,
        data: error.data
      });
      
      // Extract error message
      let errorMsg = 'Failed to submit application. Please try again.';
      if (error.message) {
        errorMsg = error.message;
      } else if (error.data?.message) {
        errorMsg = error.data.message;
      } else if (error.data?.error) {
        errorMsg = typeof error.data.error === 'string' ? error.data.error : error.data.error.message || errorMsg;
      }
      
      setApplicationMessage({ type: 'error', text: errorMsg });
      showToast(errorMsg, 'error');
    } finally {
      setApplying(false);
    }
  };

  const handleCancelApplication = async (applicationId, appType, bazaarName) => {
    setConfirmationModal({
      isOpen: true,
      title: 'Cancel Application?',
      message: `Are you sure you want to cancel your application for "${bazaarName}"?`,
      details: ['This action cannot be undone', 'You can reapply if the deadline hasn\'t passed'],
      type: 'warning',
      confirmText: 'Yes, Cancel',
      onConfirm: () => proceedWithCancel(applicationId, appType)
    });
  };

  const proceedWithCancel = async (applicationId, appType) => {
    try {
      if (appType === 'bazaar' || appType === 'bazaar') {
        await vendorApplicationsAPI.cancelBazaarApplication(applicationId);
      } else {
        await vendorApplicationsAPI.cancelBoothApplication(applicationId);
      }
      
      showToast('Application cancelled successfully', 'success');
      
      // Reload data immediately to remove the cancelled application
      await loadData();
      
      // Also remove from local state immediately for instant feedback
      setMyApplications(prev => prev.filter(app => app._id !== applicationId));
    } catch (error) {
      console.error('Error cancelling application:', error);
      showToast(error.message || 'Failed to cancel application', 'error');
    }
  };

  const handleLoyaltyApplication = async (e) => {
    e.preventDefault();
    setSubmittingLoyalty(true);
    setLoyaltyMessage({ type: '', text: '' });

    try {
      const payload = {
        discountRate: Number(loyaltyFormData.discountRate),
        promoCode: loyaltyFormData.promoCode.trim().toUpperCase(),
        termsAndConditions: loyaltyFormData.termsAndConditions.trim()
      };

      const result = await vendorApplicationsAPI.applyToLoyaltyProgram(payload);
      
      setLoyaltyMessage({ type: 'success', text: 'Loyalty program application submitted successfully! Your application has been approved and you are now a loyalty partner.' });
      showToast('Loyalty program application submitted successfully!', 'success');
      
      // Reset form
      setLoyaltyFormData({ discountRate: '', promoCode: '', termsAndConditions: '' });
      
      // Reload data to get the updated application status
      await loadData();
      
      // Close modal after a short delay
      setTimeout(() => {
        setShowLoyaltyModal(false);
        setLoyaltyMessage({ type: '', text: '' });
      }, 2000);

    } catch (error) {
      console.error('Error submitting loyalty application:', error);
      const errorMsg = error.message || 'Failed to submit loyalty program application. Please try again.';
      setLoyaltyMessage({ type: 'error', text: errorMsg });
      showToast(errorMsg, 'error');
    } finally {
      setSubmittingLoyalty(false);
    }
  };

  // Helper function to check if a bazaar has been applied to
  const hasAppliedToBazaar = (bazaar) => {
    if (!bazaar || !bazaar._id) return false;
    
    return myApplications.some(app => {
      // Match by bazaarId (if available) or by name
      if (app.type === 'bazaar' || app.appType === 'bazaar') {
        const appBazaarId = app.bazaarId?._id || app.bazaarId;
        const bazaarIdStr = bazaar._id?.toString() || bazaar._id;
        const appBazaarIdStr = appBazaarId?.toString() || appBazaarId;
        
        return appBazaarIdStr === bazaarIdStr || 
               app.bazaarName === bazaar.name ||
               app.bazaarName === bazaarIdStr; // Fallback matching
      }
      return false;
    });
  };

  // Get application status for a bazaar
  const getBazaarApplicationStatus = (bazaar) => {
    const app = myApplications.find(a => {
      if (a.type === 'bazaar' || a.appType === 'bazaar') {
        return a.bazaarId === bazaar._id || 
               a.bazaarId?.toString() === bazaar._id?.toString() ||
               a.bazaarName === bazaar.name;
      }
      return false;
    });
    return app ? app.status : null;
  };

  const openApplyModal = (bazaar) => {
    // Check if already applied
    if (hasAppliedToBazaar(bazaar)) {
      showToast('You have already applied to this bazaar', 'warning');
      return;
    }

    // Check deadline
    const deadline = new Date(bazaar.registrationDeadline);
    if (deadline < new Date()) {
      showToast('Registration deadline has passed', 'error');
      return;
    }

    setSelectedBazaar(bazaar);
    setApplicationData({
      boothSize: '2x2',
      attendees: [{ name: '', email: '', idImage: '' }]
    });
    setApplicationMessage({ type: '', text: '' });
    setShowApplyModal(true);
  };

  const formatDate = (date) => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const getStatusColor = (status) => {
    const colors = {
      pending: '#F59E0B',
      approved: '#10B981',
      rejected: '#EF4444',
      accepted: '#10B981',
      cancelled: '#6B7280'
    };
    return colors[status] || '#6B7280';
  };

  const approvedApplications = myApplications.filter(a => a.status === 'approved' || a.status === 'accepted');
  const pendingApplications = myApplications.filter(a => a.status === 'pending');

  // Header actions
  const renderHeader = () => (
    <div className="dashboard-header-actions">
      <NotificationBell />
    </div>
  );

  const menuItems = [
    { id: 'home', label: 'Home', icon: Icons.home, onClick: () => setActiveTab('home') },
    { divider: true, label: 'Bazaars' },
    { id: 'bazaars', label: 'Upcoming Bazaars', icon: Icons.calendar, onClick: () => setActiveTab('bazaars') },
    { id: 'applications', label: 'My Applications', icon: Icons.ticket, onClick: () => setActiveTab('applications'), badge: myApplications.length || null },
    { id: 'booths', label: 'My Booths', icon: Icons.bazaar, onClick: () => setActiveTab('booths') },
    { divider: true, label: 'More' },
    { id: 'loyalty', label: 'Loyalty Program', icon: Icons.star, onClick: () => setActiveTab('loyalty') },
    { id: 'notifications', label: 'Notifications', icon: Icons.bell, onClick: () => setActiveTab('notifications'), badge: unreadCount || null },
  ];

  return (
    <DashboardLayout 
      menuItems={menuItems}
      title={activeTab === 'home' ? `Welcome, ${vendorData?.companyName || 'Vendor'}!` : undefined}
      subtitle={activeTab === 'home' ? "Manage your booth applications and sales" : undefined}
      headerActions={renderHeader()}
    >
      {loading ? (
        <div className="loading-container">
          <div className="loading-spinner-new"></div>
          <p>Loading your dashboard...</p>
        </div>
      ) : (
        <>
          {/* HOME */}
          {activeTab === 'home' && (
            <div className="home-page">
              <div className="stats-grid">
                <div className="stat-card-new" style={{ borderColor: '#3B82F6' }}>
                  <span className="stat-icon-new"><Icon name="calendar" size={24} /></span>
                  <div className="stat-info">
                    <span className="stat-number">{bazaars.length}</span>
                    <span className="stat-label-new">Upcoming Bazaars</span>
                  </div>
                </div>
                <div className="stat-card-new" style={{ borderColor: '#10B981' }}>
                  <span className="stat-icon-new"><Icon name="ticket" size={24} /></span>
                  <div className="stat-info">
                    <span className="stat-number">{myApplications.length}</span>
                    <span className="stat-label-new">Applications</span>
                  </div>
                </div>
                <div className="stat-card-new" style={{ borderColor: '#F59E0B' }}>
                  <span className="stat-icon-new"><Icon name="bazaar" size={24} /></span>
                  <div className="stat-info">
                    <span className="stat-number">{approvedApplications.length}</span>
                    <span className="stat-label-new">Active Booths</span>
                  </div>
                </div>
                <div className="stat-card-new" style={{ borderColor: '#EF4444' }}>
                  <span className="stat-icon-new"><Icon name="bell" size={24} /></span>
                  <div className="stat-info">
                    <span className="stat-number">{unreadCount}</span>
                    <span className="stat-label-new">Notifications</span>
                  </div>
                </div>
              </div>

              <section className="section-new">
                <div className="section-header-new">
                  <h2><Icon name="calendar" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />Upcoming Bazaars</h2>
                  <button className="btn-link" onClick={() => setActiveTab('bazaars')}>View All →</button>
                </div>
                {bazaars.length > 0 ? (
                  <div className="events-grid-new">
                    {bazaars.slice(0, 4).map((bazaar, index) => (
                      <div 
                        key={bazaar._id} 
                        className="event-card-new"
                        style={{ 
                          animationDelay: `${index * 0.05}s`,
                          borderTop: '4px solid #8B5CF6'
                        }}
                      >
                        <div className="event-card-header-new">
                          <span className="event-icon">
                            <Icons.bazaar size={20} />
                          </span>
                          <span className="event-type-tag" style={{ background: '#8B5CF6' }}>
                            Bazaar
                          </span>
                        </div>
                        
                        <h3 className="event-title-new">{bazaar.name}</h3>
                        <p className="event-desc-new">{bazaar.description?.slice(0, 100)}...</p>
                        
                        <div className="event-details-new">
                          <div className="event-detail-item">
                            <Icon name="date" size={16} />
                            <span>{formatDate(bazaar.startDate)}</span>
                          </div>
                          {bazaar.location && (
                            <div className="event-detail-item">
                              <Icon name="location" size={16} />
                              <span>{bazaar.location}</span>
                            </div>
                          )}
                          {bazaar.registrationDeadline && (
                            <div className="event-detail-item">
                              <Icon name="time" size={16} />
                              <span>Deadline: {formatDate(bazaar.registrationDeadline)}</span>
                            </div>
                          )}
                        </div>

                        <div className="event-actions-new">
                          {hasAppliedToBazaar(bazaar) ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', width: '100%' }}>
                              <button 
                                className="btn-secondary"
                                disabled
                                style={{ opacity: 0.7, cursor: 'not-allowed' }}
                              >
                                <Icon name="check" size={16} style={{ marginRight: 6 }} />
                                Applied ({getBazaarApplicationStatus(bazaar) || 'pending'})
                              </button>
                              {getBazaarApplicationStatus(bazaar) === 'pending' && (
                                <button 
                                  className="btn-secondary"
                                  onClick={() => {
                                    const app = myApplications.find(a => 
                                      (a.type === 'bazaar' || a.appType === 'bazaar') &&
                                      (a.bazaarId === bazaar._id || a.bazaarName === bazaar.name)
                                    );
                                    if (app) {
                                      handleCancelApplication(app._id, app.appType || app.type, app.bazaarName);
                                    }
                                  }}
                                  style={{ fontSize: '0.875rem', padding: '0.5rem' }}
                                >
                                  Cancel Application
                                </button>
                              )}
                            </div>
                          ) : (
                            <button 
                              className="btn-register"
                              onClick={() => openApplyModal(bazaar)}
                            >
                              Apply for Booth
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state-new">
                    <Icon name="calendar" size={48} />
                    <p>No upcoming bazaars</p>
                  </div>
                )}
              </section>

              {myApplications.length > 0 && (
                <section className="section-new">
                  <div className="section-header-new">
                    <h2><Icon name="ticket" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />Recent Applications</h2>
                    <button className="btn-link" onClick={() => setActiveTab('applications')}>View All →</button>
                  </div>
                  <div className="registrations-preview">
                    {myApplications.slice(0, 3).map(app => (
                      <div key={app._id} className="reg-preview-card">
                        <span className="reg-icon">
                          <Icons.bazaar size={20} />
                        </span>
                        <div className="reg-info">
                          <h4>{app.bazaarName || 'Bazaar Application'}</h4>
                          <span className="reg-type">{app.boothType || app.boothSize || 'N/A'}</span>
                        </div>
                        <span className={`reg-status ${app.status || 'pending'}`}>{app.status || 'pending'}</span>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* BAZAARS */}
          {activeTab === 'bazaars' && (
            <div className="bazaars-page">
              <h2 className="page-title-new"><Icon name="calendar" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />Upcoming Bazaars</h2>
              {bazaars.length > 0 ? (
                <div className="events-grid-new">
                  {bazaars.map((bazaar, index) => (
                    <div 
                      key={bazaar._id} 
                      className="event-card-new"
                      style={{ 
                        animationDelay: `${index * 0.05}s`,
                        borderTop: '4px solid #8B5CF6'
                      }}
                    >
                      <div className="event-card-header-new">
                        <span className="event-icon">
                          <Icons.bazaar size={20} />
                        </span>
                        <span className="event-type-tag" style={{ background: '#8B5CF6' }}>
                          Bazaar
                        </span>
                      </div>
                      
                      <h3 className="event-title-new">{bazaar.name}</h3>
                      <p className="event-desc-new">{bazaar.description}</p>
                      
                      <div className="event-details-new">
                        <div className="event-detail-item">
                          <Icon name="date" size={16} />
                          <span>{formatDate(bazaar.startDate)} - {formatDate(bazaar.endDate)}</span>
                        </div>
                        {bazaar.location && (
                          <div className="event-detail-item">
                            <Icon name="location" size={16} />
                            <span>{bazaar.location}</span>
                          </div>
                        )}
                        {bazaar.registrationDeadline && (
                          <div className="event-detail-item">
                            <Icon name="time" size={16} />
                            <span>Deadline: {formatDate(bazaar.registrationDeadline)}</span>
                          </div>
                        )}
                      </div>

                      <div className="event-actions-new">
                        {hasAppliedToBazaar(bazaar) ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', width: '100%' }}>
                            <button 
                              className="btn-secondary"
                              disabled
                              style={{ opacity: 0.7, cursor: 'not-allowed' }}
                            >
                              <Icon name="check" size={16} style={{ marginRight: 6 }} />
                              Applied ({getBazaarApplicationStatus(bazaar) || 'pending'})
                            </button>
                            {getBazaarApplicationStatus(bazaar) === 'pending' && (
                              <button 
                                className="btn-secondary"
                                onClick={() => {
                                  const app = myApplications.find(a => 
                                    (a.type === 'bazaar' || a.appType === 'bazaar') &&
                                    (a.bazaarId === bazaar._id || a.bazaarName === bazaar.name)
                                  );
                                  if (app) {
                                    handleCancelApplication(app._id, app.appType || app.type, app.bazaarName);
                                  }
                                }}
                                style={{ fontSize: '0.875rem', padding: '0.5rem' }}
                              >
                                Cancel Application
                              </button>
                            )}
                          </div>
                        ) : (
                          <button 
                            className="btn-register"
                            onClick={() => openApplyModal(bazaar)}
                          >
                            Apply for Booth
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-state-new full">
                  <Icon name="calendar" size={48} />
                  <h3>No Upcoming Bazaars</h3>
                  <p>Check back later for new bazaar opportunities!</p>
                </div>
              )}
            </div>
          )}

          {/* APPLICATIONS */}
          {activeTab === 'applications' && (
            <div className="applications-page">
              <h2 className="page-title-new"><Icon name="ticket" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />My Applications</h2>
              {myApplications.length > 0 ? (
                <div className="events-grid-new">
                  {myApplications.map((app, index) => (
                    <div 
                      key={app._id} 
                      className="event-card-new"
                      style={{ 
                        animationDelay: `${index * 0.05}s`,
                        borderTop: `4px solid ${getStatusColor(app.status)}`
                      }}
                    >
                      <div className="event-card-header-new">
                        <span className="event-icon">
                          {app.type === 'loyalty' ? (
                            <Icons.star size={20} />
                          ) : (
                            <Icons.bazaar size={20} />
                          )}
                        </span>
                        <span className="event-type-tag" style={{ background: getStatusColor(app.status) }}>
                          {app.type === 'loyalty' ? 'Loyalty Program' : app.status}
                        </span>
                      </div>
                      
                      <h3 className="event-title-new">{app.bazaarName || 'Application'}</h3>
                      <p className="event-desc-new">
                        {app.type === 'loyalty' 
                          ? `Discount: ${app.discountRate || 'N/A'}% | Promo Code: ${app.promoCode || 'N/A'}`
                          : app.type === 'bazaar' 
                          ? `Booth Size: ${app.boothSize || 'N/A'} | Location: ${app.location || 'TBD'}`
                          : `Standalone Booth | Location: ${app.boothLocation || 'TBD'}`
                        }
                      </p>
                      
                      <div className="event-details-new">
                        <div className="event-detail-item">
                          <Icon name="date" size={16} />
                          <span>Applied: {formatDate(app.createdAt || app.appliedAt)}</span>
                        </div>
                        {app.type === 'loyalty' && app.termsAndConditions && (
                          <div className="event-detail-item">
                            <Icon name="info" size={16} />
                            <span>Terms: {app.termsAndConditions.slice(0, 50)}...</span>
                          </div>
                        )}
                        {app.startDate && app.type !== 'loyalty' && (
                          <div className="event-detail-item">
                            <Icon name="calendar" size={16} />
                            <span>Event: {formatDate(app.startDate)}</span>
                          </div>
                        )}
                        {app.attendees && app.attendees.length > 0 && app.type !== 'loyalty' && (
                          <div className="event-detail-item">
                            <Icon name="people" size={16} />
                            <span>{app.attendees.length} attendee(s)</span>
                          </div>
                        )}
                      </div>

                      {app.status === 'pending' && app.type !== 'loyalty' && (
                        <div className="event-actions-new">
                          <button 
                            className="btn-secondary"
                            onClick={() => handleCancelApplication(app._id, app.appType || app.type, app.bazaarName)}
                          >
                            Cancel Application
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-state-new full">
                  <Icon name="ticket" size={48} />
                  <h3>No Applications Yet</h3>
                  <p>Apply to a bazaar to get started!</p>
                  <button className="btn-primary" onClick={() => setActiveTab('bazaars')}>
                    Browse Bazaars
                  </button>
                </div>
              )}
            </div>
          )}

          {/* BOOTHS */}
          {activeTab === 'booths' && (
            <div className="booths-page">
              <h2 className="page-title-new"><Icon name="bazaar" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />My Booths</h2>
              {approvedApplications.length > 0 ? (
                <div className="events-grid-new">
                  {approvedApplications.map((booth, index) => (
                    <div 
                      key={booth._id} 
                      className="event-card-new"
                      style={{ 
                        animationDelay: `${index * 0.05}s`,
                        borderTop: '4px solid #10B981'
                      }}
                    >
                      <div className="event-card-header-new">
                        <span className="event-icon">
                          <Icons.bazaar size={20} />
                        </span>
                        <span className="event-type-tag" style={{ background: '#10B981' }}>
                          Active
                        </span>
                      </div>
                      
                      <h3 className="event-title-new">{booth.bazaarName || 'Booth'}</h3>
                      <p className="event-desc-new">
                        {booth.type === 'bazaar' 
                          ? `Booth Size: ${booth.boothSize || 'N/A'}`
                          : `Standalone Booth | Duration: ${booth.durationWeeks || 'N/A'} weeks`
                        }
                      </p>
                      
                      <div className="event-details-new">
                        {booth.location && (
                          <div className="event-detail-item">
                            <Icon name="location" size={16} />
                            <span>{booth.location}</span>
                          </div>
                        )}
                        {booth.boothLocation && (
                          <div className="event-detail-item">
                            <Icon name="location" size={16} />
                            <span>{booth.boothLocation}</span>
                          </div>
                        )}
                        {booth.startDate && (
                          <div className="event-detail-item">
                            <Icon name="date" size={16} />
                            <span>{formatDate(booth.startDate)}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-state-new full">
                  <Icon name="bazaar" size={48} />
                  <h3>No Active Booths</h3>
                  <p>Your approved applications will appear here</p>
                  <button className="btn-primary" onClick={() => setActiveTab('bazaars')}>
                    Browse Bazaars
                  </button>
                </div>
              )}
            </div>
          )}

          {/* LOYALTY */}
          {activeTab === 'loyalty' && (
            <div className="loyalty-page">
              <h2 className="page-title-new"><Icon name="star" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />Loyalty Program</h2>
              <div className="event-card-new" style={{ maxWidth: '800px', margin: '0 auto' }}>
                <div style={{ textAlign: 'center', padding: '2rem' }}>
                  <Icon name="star" size={64} style={{ color: '#F59E0B', marginBottom: '1rem' }} />
                  <h3 style={{ marginBottom: '1rem' }}>Join Our Loyalty Program</h3>
                  <p style={{ marginBottom: '2rem', color: '#6B7280' }}>
                    Partner with GUC to offer exclusive discounts to students and staff!
                  </p>
                  <div style={{ textAlign: 'left', marginBottom: '2rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', marginBottom: '1rem' }}>
                      <Icon name="check" size={20} style={{ color: '#10B981', marginRight: '0.75rem' }} />
                      <span>Increased visibility at campus events</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', marginBottom: '1rem' }}>
                      <Icon name="check" size={20} style={{ color: '#10B981', marginRight: '0.75rem' }} />
                      <span>Featured in student newsletters</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', marginBottom: '1rem' }}>
                      <Icon name="check" size={20} style={{ color: '#10B981', marginRight: '0.75rem' }} />
                      <span>Priority booth placement</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', marginBottom: '1rem' }}>
                      <Icon name="check" size={20} style={{ color: '#10B981', marginRight: '0.75rem' }} />
                      <span>Direct marketing to 10,000+ students</span>
                    </div>
                  </div>
                  {loyaltyApplication && (loyaltyApplication.status === 'approved' || loyaltyApplication.status === 'pending') ? (
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ 
                        padding: '1rem', 
                        background: loyaltyApplication.status === 'approved' ? '#10B981' : '#F59E0B',
                        color: 'white',
                        borderRadius: '8px',
                        marginBottom: '1rem'
                      }}>
                        <Icon name="check" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />
                        <strong>
                          {loyaltyApplication.status === 'approved' 
                            ? 'Application Approved!' 
                            : 'Application Pending Review'}
                        </strong>
                      </div>
                      {loyaltyApplication.status === 'approved' && (
                        <div style={{ textAlign: 'left', background: '#F9FAFB', padding: '1rem', borderRadius: '8px', marginBottom: '1rem' }}>
                          <p><strong>Discount Rate:</strong> {loyaltyApplication.discountRate}%</p>
                          <p><strong>Promo Code:</strong> {loyaltyApplication.promoCode}</p>
                          <p><strong>Terms:</strong> {loyaltyApplication.termsAndConditions}</p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <button 
                      className="btn-primary"
                      onClick={() => setShowLoyaltyModal(true)}
                    >
                      Apply to Loyalty Program
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* NOTIFICATIONS */}
          {activeTab === 'notifications' && (
            <div className="notifications-page">
              <h2 className="page-title-new"><Icon name="bell" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />Notifications</h2>
              {notifications.length > 0 ? (
                <div className="notifications-list-new">
                  {notifications.map((notif, index) => {
                    const getNotifIcon = () => {
                      if (notif.type?.includes('vendor') || notif.type?.includes('application')) return Icons.bazaar;
                      if (notif.type?.includes('approved')) return Icons.success;
                      if (notif.type?.includes('rejected')) return Icons.error;
                      return Icons.bell;
                    };
                    const NotifIcon = getNotifIcon();
                    return (
                    <div 
                      key={notif._id} 
                      className={`notification-card ${notif.isRead ? '' : 'unread'}`}
                      style={{ animationDelay: `${index * 0.05}s` }}
                    >
                      <span className="notif-icon">
                        <NotifIcon size={20} />
                      </span>
                      <div className="notif-content">
                        <h4>{notif.title}</h4>
                        <p>{notif.message}</p>
                        <span className="notif-time">{formatDate(notif.createdAt)}</span>
                      </div>
                      {!notif.isRead && <span className="unread-dot"></span>}
                    </div>
                    );
                  })}
                </div>
              ) : (
                <div className="empty-state-new full">
                  <Icon name="bell" size={48} />
                  <h3>No notifications</h3>
                  <p>You're all caught up!</p>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* APPLY MODAL */}
      <Modal
        isOpen={showApplyModal}
        onClose={() => {
          setShowApplyModal(false);
          setSelectedBazaar(null);
          setApplicationData({
            boothSize: '2x2',
            attendees: [{ name: '', email: '', idImage: '' }]
          });
          setApplicationMessage({ type: '', text: '' });
        }}
        title={`Apply to ${selectedBazaar?.name || 'Bazaar'}`}
        size="lg"
        className="apply-bazaar-modal"
      >
        <form onSubmit={handleApply} className="apply-bazaar-form">
          {applicationMessage.text && (
            <div className={`modal-message-new ${applicationMessage.type}`} style={{ marginBottom: '1rem' }}>
              {applicationMessage.text}
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Booth Size *</label>
            <select
              className="form-input"
              value={applicationData.boothSize}
              onChange={(e) => setApplicationData({ ...applicationData, boothSize: e.target.value })}
              required
            >
              <option value="2x2">2x2 (Standard)</option>
              <option value="4x4">4x4 (Premium)</option>
            </select>
          </div>

          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <label className="form-label">Attendees (1-5 required) *</label>
              {applicationData.attendees.length < 5 && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleAddAttendee}
                  style={{ padding: '0.25rem 0.75rem', fontSize: '0.875rem' }}
                >
                  <Icon name="plus" size={14} style={{ marginRight: 4 }} />
                  Add Attendee
                </button>
              )}
            </div>
            
            {applicationData.attendees.map((attendee, index) => (
              <div key={index} className="attendee-form-card" style={{ 
                border: '1px solid #E5E7EB', 
                borderRadius: '12px', 
                padding: '1rem', 
                marginBottom: '1rem',
                background: '#F9FAFB'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <h4 style={{ margin: 0, fontSize: '0.875rem', fontWeight: 600 }}>Attendee {index + 1}</h4>
                  {applicationData.attendees.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveAttendee(index)}
                      style={{ 
                        background: 'transparent', 
                        border: 'none', 
                        color: '#EF4444', 
                        cursor: 'pointer',
                        padding: '0.25rem'
                      }}
                      title="Remove attendee"
                    >
                      <Icon name="close" size={16} />
                    </button>
                  )}
                </div>
                
                <div className="form-row" style={{ marginBottom: '0.75rem' }}>
                  <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Full Name *</label>
                    <input
                      type="text"
                      className="form-input"
                      value={attendee.name}
                      onChange={(e) => handleAttendeeChange(index, 'name', e.target.value)}
                      placeholder="Enter full name"
                      required
                    />
                  </div>
                  <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Email *</label>
                    <input
                      type="email"
                      className="form-input"
                      value={attendee.email}
                      onChange={(e) => handleAttendeeChange(index, 'email', e.target.value)}
                      placeholder="email@example.com"
                      required
                    />
                  </div>
                </div>
                
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>ID Image *</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files[0];
                      if (file) handleImageUpload(index, file);
                    }}
                    className="form-input"
                    style={{ padding: '0.5rem' }}
                    required={!attendee.idImage}
                  />
                  {attendee.idImage && (
                    <div style={{ marginTop: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <img 
                        src={attendee.idImage} 
                        alt="ID preview" 
                        style={{ width: '60px', height: '60px', objectFit: 'cover', borderRadius: '8px', border: '1px solid #E5E7EB' }}
                      />
                      <span style={{ fontSize: '0.75rem', color: '#10B981' }}>
                        <Icon name="check" size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                        ID uploaded
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="modal-footer-new">
            <button 
              type="button"
              className="btn-secondary" 
              onClick={() => {
                setShowApplyModal(false);
                setSelectedBazaar(null);
                setApplicationData({
                  boothSize: '2x2',
                  attendees: [{ name: '', email: '', idImage: '' }]
                });
              }}
            >
              Cancel
            </button>
            <button 
              type="submit" 
              className="btn-primary"
              disabled={applying}
            >
              {applying ? 'Submitting...' : 'Submit Application'}
            </button>
          </div>
        </form>
      </Modal>

      {/* CONFIRMATION MODAL */}
      <ConfirmationModal
        isOpen={confirmationModal.isOpen}
        onClose={() => setConfirmationModal({ ...confirmationModal, isOpen: false })}
        onConfirm={confirmationModal.onConfirm || (() => {})}
        title={confirmationModal.title}
        message={confirmationModal.message}
        details={confirmationModal.details}
        type={confirmationModal.type}
        confirmText={confirmationModal.confirmText}
      />

      {/* LOYALTY APPLICATION MODAL */}
      <Modal
        isOpen={showLoyaltyModal}
        onClose={() => {
          setShowLoyaltyModal(false);
          setLoyaltyFormData({ discountRate: '', promoCode: '', termsAndConditions: '' });
          setLoyaltyMessage({ type: '', text: '' });
        }}
        title="Apply to Loyalty Program"
        size="md"
        className="loyalty-application-modal"
      >
        <form onSubmit={handleLoyaltyApplication} className="loyalty-application-form">
          {loyaltyMessage.text && (
            <div className={`modal-message-new ${loyaltyMessage.type}`} style={{ marginBottom: '1rem' }}>
              {loyaltyMessage.text}
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Discount Rate (%) *</label>
            <input
              type="number"
              className="form-input"
              value={loyaltyFormData.discountRate}
              onChange={(e) => setLoyaltyFormData({ ...loyaltyFormData, discountRate: e.target.value })}
              placeholder="e.g., 10"
              min="0"
              max="100"
              step="0.1"
              required
            />
            <small className="form-hint">Enter a discount percentage between 0 and 100</small>
          </div>

          <div className="form-group">
            <label className="form-label">Promo Code *</label>
            <input
              type="text"
              className="form-input"
              value={loyaltyFormData.promoCode}
              onChange={(e) => setLoyaltyFormData({ ...loyaltyFormData, promoCode: e.target.value.toUpperCase() })}
              placeholder="e.g., GUC10"
              required
            />
            <small className="form-hint">This code will be used by students to get the discount</small>
          </div>

          <div className="form-group">
            <label className="form-label">Terms and Conditions *</label>
            <textarea
              className="form-textarea"
              value={loyaltyFormData.termsAndConditions}
              onChange={(e) => setLoyaltyFormData({ ...loyaltyFormData, termsAndConditions: e.target.value })}
              placeholder="Enter the terms and conditions for your discount offer..."
              rows={5}
              required
            />
            <small className="form-hint">Describe any restrictions, validity period, or special conditions</small>
          </div>

          <div className="modal-footer-new">
            <button 
              type="button"
              className="btn-secondary" 
              onClick={() => {
                setShowLoyaltyModal(false);
                setLoyaltyFormData({ discountRate: '', promoCode: '', termsAndConditions: '' });
                setLoyaltyMessage({ type: '', text: '' });
              }}
            >
              Cancel
            </button>
            <button 
              type="submit" 
              className="btn-primary"
              disabled={submittingLoyalty}
            >
              {submittingLoyalty ? 'Submitting...' : 'Submit Application'}
            </button>
          </div>
        </form>
      </Modal>

      {/* TOAST */}
      <Toast
        isVisible={toast.isVisible}
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ ...toast, isVisible: false })}
        duration={toast.type === 'error' ? 6000 : 5000}
      />
    </DashboardLayout>
  );
};

export default VendorDashboard;
