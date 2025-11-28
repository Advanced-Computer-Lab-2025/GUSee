import React, { useState, useEffect } from 'react';
import DashboardLayout from '../components/layout/DashboardLayout';
import { Card, Button, Input, Modal } from '../components/ui';
import { adminAPI, eventAPI } from '../services/api';
import NotificationBell from '../components/NotificationBell';
import ConfirmationModal from '../components/ConfirmationModal';
import Toast from '../components/Toast';
import AllEventsView from '../components/AllEventsView';
import { Icon, Icons } from '../utils/icons';
import './StudentDashboard.css';
import './AdminDashboard.css';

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

const AdminDashboard = () => {
  const [activeTab, setActiveTab] = useState('home');
  const [loading, setLoading] = useState(true);
  const [userData, setUserData] = useState(null);
  
  // Data
  const [users, setUsers] = useState([]);
  const [registrationRequests, setRegistrationRequests] = useState([]);
  const [vendorApplications, setVendorApplications] = useState([]);
  const [loyaltyPartners, setLoyaltyPartners] = useState([]);
  const [loyaltyApplications, setLoyaltyApplications] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectingApplication, setRejectingApplication] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [approvingApplication, setApprovingApplication] = useState(null);
  const [participationFee, setParticipationFee] = useState('');
  const [loyaltyTab, setLoyaltyTab] = useState('applications'); // 'applications' or 'partners'
  
  // Reports
  const [reportType, setReportType] = useState(null); // 'attendance', 'sales', 'engagement'
  const [reportData, setReportData] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportFilters, setReportFilters] = useState({
    kind: '',
    search: '',
    dateFrom: '',
    dateTo: '',
    role: '',
    sortBy: '',
    sortByRevenue: ''
  });
  
  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createType, setCreateType] = useState('');
  const [formData, setFormData] = useState({ email: '', password: '', firstName: '', lastName: '' });
  const [creating, setCreating] = useState(false);
  const [createMessage, setCreateMessage] = useState({ type: '', text: '' });
  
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
      setUserData(JSON.parse(stored));
    }
    
    // Verify session exists
    const sessionId = localStorage.getItem('sessionId');
    if (!sessionId) {
      console.warn('⚠️ No session ID found in localStorage');
      // Optionally redirect to login if no session
      // window.location.href = '/auth';
    } else {
      console.log('✅ Session ID found:', sessionId);
    }
    
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      
      // Verify session before making API calls
      const sessionId = localStorage.getItem('sessionId');
      if (!sessionId) {
        console.error('❌ No session ID found. Redirecting to login...');
        showToast('Session expired. Please log in again.', 'error');
        setTimeout(() => {
          window.location.href = '/auth';
        }, 2000);
        return;
      }
      
      // Load all data in parallel
      const [usersRes, requestsRes, bazaarAppsRes, boothAppsRes] = await Promise.all([
        adminAPI.getUsers().catch((err) => {
          console.error('Error fetching users:', err);
          if (err.message?.includes('session') || err.message?.includes('Unauthorized')) {
            showToast('Session expired. Please log in again.', 'error');
            setTimeout(() => {
              window.location.href = '/auth';
            }, 2000);
          }
          return { users: [] };
        }),
        adminAPI.getRegistrationRequests().catch(() => ({ requests: [] })),
        adminAPI.getVendorApplications().catch(() => ({ results: [] })),
        adminAPI.getBoothApplications().catch(() => ({ results: [] }))
      ]);
      
      setUsers(usersRes?.users || []);
      setRegistrationRequests(requestsRes?.requests || []);
      
      // Combine bazaar and booth applications
      const bazaarApps = bazaarAppsRes?.results || bazaarAppsRes || [];
      const boothApps = boothAppsRes?.results || boothAppsRes || [];
      const allVendorApps = [
        ...bazaarApps.map(app => ({ ...app, appType: 'bazaar' })),
        ...boothApps.map(app => ({ ...app, appType: 'booth' }))
      ];
      setVendorApplications(allVendorApps);

      // Load loyalty partners
      try {
        const loyaltyRes = await eventAPI.getLoyaltyPartners().catch(() => ({ partners: [] }));
        setLoyaltyPartners(loyaltyRes?.partners || loyaltyRes || []);
      } catch (e) {
        console.error('Loyalty partners error:', e);
        setLoyaltyPartners([]);
      }

      // Load loyalty applications
      try {
        const loyaltyAppsRes = await adminAPI.getLoyaltyApplications().catch(() => ({ results: [] }));
        setLoyaltyApplications(loyaltyAppsRes?.results || loyaltyAppsRes || []);
      } catch (e) {
        console.error('Loyalty applications error:', e);
        setLoyaltyApplications([]);
      }

      // Load notifications
      try {
        const { notificationAPI } = await import('../services/api');
        const notifsRes = await notificationAPI.getNotifications({ limit: 50 }).catch(() => ({ notifications: [] }));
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

    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const showToast = (message, type = 'info') => {
    setToast({ isVisible: true, message, type });
  };

  // Calculate fee based on application details (same logic as events office)
  const calculateFee = (application, type) => {
    if (type === 'bazaar') {
      // For bazaar: based on location and booth size
      const location = application.bazaarId?.location || application.bazaarName || 'default';
      const boothSize = application.boothSize || '2x2';
      
      // Simple calculation (can be enhanced)
      const baseFee = boothSize === '4x4' ? 200 : 100;
      const locationMultiplier = location.includes('Main') || location.includes('Hall') ? 1.2 : 
                                 location.includes('Outdoor') ? 0.8 : 1.0;
      return Math.round(baseFee * locationMultiplier);
    } else {
      // For booth: based on duration and location
      const durationWeeks = application.durationWeeks || 1;
      const location = application.boothLocation || 'default';
      
      const baseFeePerWeek = 50;
      const locationMultiplier = location.includes('Main') || location.includes('Entrance') ? 1.3 :
                                 location.includes('Food') ? 1.1 : 1.0;
      return Math.max(Math.round(baseFeePerWeek * durationWeeks * locationMultiplier), 50);
    }
  };

  const handleAction = async (action, type, id, extra) => {
    try {
      let confirmMessage = '';
      let confirmDetails = [];
      
      switch (action) {
        case 'approve':
          if (type === 'request') {
            const req = registrationRequests.find(r => r._id === id);
            confirmMessage = `Approve registration request for ${req?.firstName} ${req?.lastName}?`;
            confirmDetails = ['User will be able to login', 'Email verification will be sent'];
            setConfirmationModal({
              isOpen: true,
              title: 'Approve Registration Request?',
              message: confirmMessage,
              details: confirmDetails,
              type: 'info',
              confirmText: 'Yes, Approve',
              onConfirm: () => proceedWithAction(action, type, id, extra, req)
            });
            return;
          }
          if (type === 'vendor') {
            const vendor = vendorApplications.find(v => v._id === id || v.vendorId === id);
            confirmMessage = `Approve vendor application for ${vendor?.companyName || vendor?.name}?`;
            confirmDetails = ['Vendor will be able to access the platform', 'They can start applying to bazaars'];
            setConfirmationModal({
              isOpen: true,
              title: 'Approve Vendor Application?',
              message: confirmMessage,
              details: confirmDetails,
              type: 'info',
              confirmText: 'Yes, Approve',
              onConfirm: () => proceedWithAction(action, type, id, extra, vendor)
            });
            return;
          }
          if (type === 'bazaar' || type === 'booth') {
            const vendor = vendorApplications.find(v => (v._id === id || v.vendorId?._id === id || v.vendorId === id));
            if (!vendor) {
              showToast('Application not found', 'error');
              return;
            }
            // Calculate initial fee
            const calculatedFee = calculateFee(vendor, type);
            setApprovingApplication({ ...vendor, appType: type });
            setParticipationFee(calculatedFee.toString());
            setShowApproveModal(true);
            return;
          }
          if (type === 'loyalty') {
            const loyaltyApp = loyaltyApplications.find(a => a._id === id);
            confirmMessage = `Approve loyalty program application for ${loyaltyApp?.vendorId?.companyName || 'vendor'}?`;
            confirmDetails = [
              `Discount: ${loyaltyApp?.discountRate}%`,
              `Promo Code: ${loyaltyApp?.promoCode}`,
              'Partner will be added to the loyalty program',
              'All users will be notified'
            ];
            setConfirmationModal({
              isOpen: true,
              title: 'Approve Loyalty Application?',
              message: confirmMessage,
              details: confirmDetails,
              type: 'info',
              confirmText: 'Yes, Approve',
              onConfirm: () => proceedWithAction(action, type, id, extra, loyaltyApp)
            });
            return;
          }
          break;
        case 'reject':
          if (type === 'request') {
            const req = registrationRequests.find(r => r._id === id);
            confirmMessage = `Reject registration request for ${req?.firstName} ${req?.lastName}?`;
            confirmDetails = ['This action cannot be undone', 'User will not be able to register'];
            setConfirmationModal({
              isOpen: true,
              title: 'Reject Registration Request?',
              message: confirmMessage,
              details: confirmDetails,
              type: 'warning',
              confirmText: 'Yes, Reject',
              onConfirm: () => proceedWithAction(action, type, id, extra)
            });
            return;
          }
          if (type === 'vendor') {
            const vendor = vendorApplications.find(v => v._id === id || v.vendorId === id);
            confirmMessage = `Reject vendor application for ${vendor?.companyName || vendor?.name}?`;
            confirmDetails = ['This action cannot be undone', 'Vendor will not be able to access the platform'];
            setConfirmationModal({
              isOpen: true,
              title: 'Reject Vendor Application?',
              message: confirmMessage,
              details: confirmDetails,
              type: 'warning',
              confirmText: 'Yes, Reject',
              onConfirm: () => proceedWithAction(action, type, id, extra)
            });
            return;
          }
          if (type === 'bazaar' || type === 'booth') {
            const vendor = vendorApplications.find(v => (v._id === id || v.vendorId?._id === id || v.vendorId === id));
            setRejectingApplication(vendor);
            setRejectionReason('');
            setShowRejectModal(true);
            return;
          }
          if (type === 'loyalty') {
            const loyaltyApp = loyaltyApplications.find(a => a._id === id);
            setRejectingApplication(loyaltyApp);
            setRejectionReason('');
            setShowRejectModal(true);
            return;
          }
          break;
        case 'block':
          const userToBlock = users.find(u => u._id === id);
          confirmMessage = `Block user ${userToBlock?.firstName} ${userToBlock?.lastName}?`;
          confirmDetails = ['User will not be able to login', 'They can be unblocked later'];
          setConfirmationModal({
            isOpen: true,
            title: 'Block User?',
            message: confirmMessage,
            details: confirmDetails,
            type: 'warning',
            confirmText: 'Yes, Block',
            onConfirm: () => proceedWithAction(action, type, id, extra)
          });
          return;
        case 'unblock':
          const userToUnblock = users.find(u => u._id === id);
          confirmMessage = `Unblock user ${userToUnblock?.firstName} ${userToUnblock?.lastName}?`;
          confirmDetails = ['User will be able to login again'];
          setConfirmationModal({
            isOpen: true,
            title: 'Unblock User?',
            message: confirmMessage,
            details: confirmDetails,
            type: 'info',
            confirmText: 'Yes, Unblock',
            onConfirm: () => proceedWithAction(action, type, id, extra)
          });
          return;
        case 'delete':
          const userToDelete = users.find(u => u._id === id);
          confirmMessage = `Delete user ${userToDelete?.firstName} ${userToDelete?.lastName}?`;
          confirmDetails = ['This action is PERMANENT and cannot be undone', 'All user data will be deleted', 'This includes registrations, applications, and history'];
          setConfirmationModal({
            isOpen: true,
            title: 'Delete User?',
            message: confirmMessage,
            details: confirmDetails,
            type: 'danger',
            confirmText: 'Yes, Delete',
            onConfirm: () => proceedWithAction(action, type, id, extra)
          });
          return;
      }
    } catch (error) {
      console.error(`Error preparing ${action}:`, error);
      showToast(`Failed to ${action}. Please try again.`, 'error');
    }
  };

  const proceedWithAction = async (action, type, id, extra, data) => {
    try {
      switch (action) {
        case 'approve':
          if (type === 'request') {
            const req = data || registrationRequests.find(r => r._id === id);
            await adminAPI.approveRequest(id, req?.requestedRole || req?.role || extra || 'student');
            showToast('Registration request approved successfully!', 'success');
          }
          if (type === 'vendor') {
            await adminAPI.approveVendor(id);
            showToast('Vendor application approved successfully!', 'success');
          }
          if (type === 'bazaar') {
            // Use fee from modal or calculate if not provided (same logic as events office)
            let feeToUse = participationFee;
            if (!feeToUse || feeToUse === '' || Number(feeToUse) < 0) {
              const vendor = vendorApplications.find(v => (v._id === id || v.vendorId?._id === id || v.vendorId === id));
              if (vendor) {
                feeToUse = calculateFee(vendor, 'bazaar');
              } else {
                showToast('Unable to calculate fee. Please enter a participation fee.', 'error');
                return;
              }
            }
            await adminAPI.approveBazaarApplication(id, Number(feeToUse));
            showToast(`Bazaar application approved successfully! Fee: EGP ${Number(feeToUse).toFixed(2)}. Vendor can now pay from their dashboard.`, 'success');
            setShowApproveModal(false);
            setApprovingApplication(null);
            setParticipationFee('');
          }
          if (type === 'booth') {
            // Use fee from modal or calculate if not provided (same logic as events office)
            let feeToUse = participationFee;
            if (!feeToUse || feeToUse === '' || Number(feeToUse) < 0) {
              const vendor = vendorApplications.find(v => (v._id === id || v.vendorId?._id === id || v.vendorId === id));
              if (vendor) {
                feeToUse = calculateFee(vendor, 'booth');
              } else {
                showToast('Unable to calculate fee. Please enter a participation fee.', 'error');
                return;
              }
            }
            await adminAPI.approveBoothApplication(id, Number(feeToUse));
            showToast(`Booth application approved successfully! Fee: EGP ${Number(feeToUse).toFixed(2)}. Vendor can now pay from their dashboard.`, 'success');
            setShowApproveModal(false);
            setApprovingApplication(null);
            setParticipationFee('');
          }
          if (type === 'loyalty') {
            await adminAPI.approveLoyaltyApplication(id);
            showToast('Loyalty application approved successfully!', 'success');
          }
          break;
        case 'reject':
          if (type === 'request') {
            await adminAPI.rejectRequest(id);
            showToast('Registration request rejected.', 'success');
          }
          if (type === 'vendor') {
            await adminAPI.rejectVendor(id);
            showToast('Vendor application rejected.', 'success');
          }
          if (type === 'bazaar') {
            if (!rejectionReason || !rejectionReason.trim()) {
              showToast('Please provide a rejection reason.', 'error');
              return;
            }
            await adminAPI.rejectBazaarApplication(id, rejectionReason);
            showToast('Bazaar application rejected.', 'success');
            setShowRejectModal(false);
            setRejectingApplication(null);
            setRejectionReason('');
          }
          if (type === 'booth') {
            if (!rejectionReason || !rejectionReason.trim()) {
              showToast('Please provide a rejection reason.', 'error');
              return;
            }
            await adminAPI.rejectBoothApplication(id, rejectionReason);
            showToast('Booth application rejected.', 'success');
            setShowRejectModal(false);
            setRejectingApplication(null);
            setRejectionReason('');
          }
          if (type === 'loyalty') {
            if (!rejectionReason || !rejectionReason.trim()) {
              showToast('Please provide a rejection reason.', 'error');
              return;
            }
            await adminAPI.rejectLoyaltyApplication(id, rejectionReason);
            showToast('Loyalty application rejected.', 'success');
            setShowRejectModal(false);
            setRejectingApplication(null);
            setRejectionReason('');
          }
          break;
        case 'block':
          await adminAPI.blockUser(id);
          showToast('User blocked successfully.', 'success');
          break;
        case 'unblock':
          await adminAPI.unblockUser(id);
          showToast('User unblocked successfully.', 'success');
          break;
        case 'delete':
          await adminAPI.deleteUser(id);
          showToast('User deleted successfully.', 'success');
          break;
      }
      await loadData();
    } catch (error) {
      console.error(`Error ${action}:`, error);
      showToast(error.message || `Failed to ${action}. Please try again.`, 'error');
    }
  };

  const openCreateModal = (type) => {
    setCreateType(type);
    setFormData({ email: '', password: '', firstName: '', lastName: '' });
    setCreateMessage({ type: '', text: '' });
    setShowCreateModal(true);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    setCreateMessage({ type: '', text: '' });
    
    try {
      await adminAPI.createAccount({
        firstName: formData.firstName,
        lastName: formData.lastName,
        email: formData.email,
        password: formData.password,
        role: createType
      });
      
      setCreateMessage({ type: 'success', text: `${createType === 'admin' ? 'Admin' : 'Event Office'} account created successfully!` });
      showToast(`${createType === 'admin' ? 'Admin' : 'Event Office'} account created successfully!`, 'success');
      
      setFormData({ email: '', password: '', firstName: '', lastName: '' });
      await loadData();
      
      setTimeout(() => {
        setShowCreateModal(false);
        setCreateMessage({ type: '', text: '' });
      }, 2000);
    } catch (error) {
      console.error('Error creating account:', error);
      const errorMsg = error.message || 'Failed to create account. Please try again.';
      setCreateMessage({ type: 'error', text: errorMsg });
      showToast(errorMsg, 'error');
    } finally {
      setCreating(false);
    }
  };

  const formatDate = (date) => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const formatDateTime = (date) => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const downloadCSV = (data, filename) => {
    if (!data || !data.events || data.events.length === 0) {
      showToast('No data to download', 'warning');
      return;
    }

    // Convert data to CSV
    let csv = '';
    
    if (reportType === 'attendance') {
      // CSV headers for attendance
      csv = 'Event Name,Type,Date,Attendees,Capacity,Utilization (%)\n';
      data.events.forEach(event => {
        csv += `"${event.eventName || ''}","${event.kindLabel || ''}","${formatDate(event.startDate)}","${event.totalRegistrations || 0}","${event.capacity || 'N/A'}","${event.capacityUtilization !== null ? event.capacityUtilization : 'N/A'}"\n`;
      });
    } else if (reportType === 'sales') {
      // CSV headers for sales
      csv = 'Event Name,Type,Revenue (EGP),Transactions,Average Ticket (EGP)\n';
      data.events.forEach(event => {
        csv += `"${event.eventName || ''}","${event.kindLabel || ''}","${event.totalRevenue || 0}","${event.transactions || 0}","${event.averageRevenuePerTransaction || 'N/A'}"\n`;
      });
    } else if (reportType === 'engagement') {
      // CSV headers for engagement
      csv = 'User Name,Email,Role,Registrations,Total Spent (EGP),Transactions,Engagement Score\n';
      data.users.forEach(user => {
        csv += `"${user.userName || ''}","${user.email || ''}","${user.role || ''}","${user.totalRegistrations || 0}","${user.totalSpent || 0}","${user.totalTransactions || 0}","${user.engagementScore || 0}"\n`;
      });
    }

    // Create blob and download
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `${filename}_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Report downloaded successfully!', 'success');
  };

  const renderAttendanceReport = (data) => {
    if (!data) return null;
    return (
      <div style={{ background: 'white', padding: '1.5rem', borderRadius: '12px', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h3 style={{ margin: 0 }}>Attendance Report</h3>
          <button 
            className="btn-secondary"
            onClick={() => downloadCSV(data, 'attendance_report')}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
          >
            <Icon name="download" size={16} />
            Download CSV
          </button>
        </div>
        {data.summary && (
          <div style={{ marginBottom: '1.5rem', padding: '1rem', background: '#F9FAFB', borderRadius: '8px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
              <div>
                <div style={{ fontSize: '0.875rem', color: '#6B7280' }}>Total Events</div>
                <div style={{ fontSize: '1.5rem', fontWeight: '600' }}>{data.summary.totalEvents || 0}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.875rem', color: '#6B7280' }}>Overall Attendees</div>
                <div style={{ fontSize: '1.5rem', fontWeight: '600' }}>{data.summary.overallAttendees || 0}</div>
              </div>
            </div>
            {data.summary.byType && Object.keys(data.summary.byType).length > 0 && (
              <div style={{ marginTop: '1rem' }}>
                <div style={{ fontSize: '0.875rem', color: '#6B7280', marginBottom: '0.5rem' }}>By Event Type:</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
                  {Object.entries(data.summary.byType).map(([kind, info]) => (
                    <div key={kind} style={{ padding: '0.5rem 1rem', background: 'white', borderRadius: '6px' }}>
                      <strong>{info.label}:</strong> {info.events} events, {info.attendees} attendees
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        {data.events && data.events.length > 0 ? (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #E5E7EB' }}>
                  <th style={{ padding: '0.75rem', textAlign: 'left', fontWeight: '600' }}>Event Name</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', fontWeight: '600' }}>Type</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', fontWeight: '600' }}>Date</th>
                  <th style={{ padding: '0.75rem', textAlign: 'right', fontWeight: '600' }}>Attendees</th>
                  <th style={{ padding: '0.75rem', textAlign: 'right', fontWeight: '600' }}>Capacity</th>
                  <th style={{ padding: '0.75rem', textAlign: 'right', fontWeight: '600' }}>Utilization</th>
                </tr>
              </thead>
              <tbody>
                {data.events.map((event, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid #E5E7EB' }}>
                    <td style={{ padding: '0.75rem' }}>{event.eventName}</td>
                    <td style={{ padding: '0.75rem' }}>{event.kindLabel}</td>
                    <td style={{ padding: '0.75rem' }}>{formatDate(event.startDate)}</td>
                    <td style={{ padding: '0.75rem', textAlign: 'right' }}>{event.totalRegistrations}</td>
                    <td style={{ padding: '0.75rem', textAlign: 'right' }}>{event.capacity || 'N/A'}</td>
                    <td style={{ padding: '0.75rem', textAlign: 'right' }}>
                      {event.capacityUtilization !== null ? `${event.capacityUtilization}%` : 'N/A'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state-new">
            <Icon name="vote" size={48} />
            <h3>No Events Found</h3>
            <p>Try adjusting your filters.</p>
          </div>
        )}
      </div>
    );
  };

  const renderSalesReport = (data) => {
    if (!data) return null;
    return (
      <div style={{ background: 'white', padding: '1.5rem', borderRadius: '12px', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h3 style={{ margin: 0 }}>Sales Report</h3>
          <button 
            className="btn-secondary"
            onClick={() => downloadCSV(data, 'sales_report')}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
          >
            <Icon name="download" size={16} />
            Download CSV
          </button>
        </div>
        {data.summary && (
          <div style={{ marginBottom: '1.5rem', padding: '1rem', background: '#F9FAFB', borderRadius: '8px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
              <div>
                <div style={{ fontSize: '0.875rem', color: '#6B7280' }}>Total Revenue</div>
                <div style={{ fontSize: '1.5rem', fontWeight: '600' }}>EGP {data.summary.totalRevenue || 0}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.875rem', color: '#6B7280' }}>Total Transactions</div>
                <div style={{ fontSize: '1.5rem', fontWeight: '600' }}>{data.summary.totalTransactions || 0}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.875rem', color: '#6B7280' }}>Wallet Revenue</div>
                <div style={{ fontSize: '1.5rem', fontWeight: '600' }}>EGP {data.summary.walletRevenue || 0}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.875rem', color: '#6B7280' }}>Card Revenue</div>
                <div style={{ fontSize: '1.5rem', fontWeight: '600' }}>EGP {data.summary.cardRevenue || 0}</div>
              </div>
            </div>
          </div>
        )}
        {data.events && data.events.length > 0 ? (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #E5E7EB' }}>
                  <th style={{ padding: '0.75rem', textAlign: 'left', fontWeight: '600' }}>Event Name</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', fontWeight: '600' }}>Type</th>
                  <th style={{ padding: '0.75rem', textAlign: 'right', fontWeight: '600' }}>Revenue</th>
                  <th style={{ padding: '0.75rem', textAlign: 'right', fontWeight: '600' }}>Transactions</th>
                  <th style={{ padding: '0.75rem', textAlign: 'right', fontWeight: '600' }}>Avg Ticket</th>
                </tr>
              </thead>
              <tbody>
                {data.events.map((event, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid #E5E7EB' }}>
                    <td style={{ padding: '0.75rem' }}>{event.eventName}</td>
                    <td style={{ padding: '0.75rem' }}>{event.kindLabel}</td>
                    <td style={{ padding: '0.75rem', textAlign: 'right', fontWeight: '600' }}>EGP {event.totalRevenue}</td>
                    <td style={{ padding: '0.75rem', textAlign: 'right' }}>{event.transactions}</td>
                    <td style={{ padding: '0.75rem', textAlign: 'right' }}>
                      {event.averageRevenuePerTransaction ? `EGP ${event.averageRevenuePerTransaction}` : 'N/A'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state-new">
            <Icon name="money" size={48} />
            <h3>No Sales Data Found</h3>
            <p>Try adjusting your filters.</p>
          </div>
        )}
      </div>
    );
  };

  const renderEngagementReport = (data) => {
    if (!data) return null;
    return (
      <div style={{ background: 'white', padding: '1.5rem', borderRadius: '12px', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h3 style={{ margin: 0 }}>User Engagement Report</h3>
          <button 
            className="btn-secondary"
            onClick={() => downloadCSV(data, 'engagement_report')}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
          >
            <Icon name="download" size={16} />
            Download CSV
          </button>
        </div>
        {data.summary && (
          <div style={{ marginBottom: '1.5rem', padding: '1rem', background: '#F9FAFB', borderRadius: '8px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
              <div>
                <div style={{ fontSize: '0.875rem', color: '#6B7280' }}>Total Users</div>
                <div style={{ fontSize: '1.5rem', fontWeight: '600' }}>{data.summary.totalUsers || 0}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.875rem', color: '#6B7280' }}>Active Users</div>
                <div style={{ fontSize: '1.5rem', fontWeight: '600' }}>{data.summary.activeUsers || 0}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.875rem', color: '#6B7280' }}>Total Registrations</div>
                <div style={{ fontSize: '1.5rem', fontWeight: '600' }}>{data.summary.totalRegistrations || 0}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.875rem', color: '#6B7280' }}>Total Spent</div>
                <div style={{ fontSize: '1.5rem', fontWeight: '600' }}>EGP {data.summary.totalSpent || 0}</div>
              </div>
            </div>
          </div>
        )}
        {data.users && data.users.length > 0 ? (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #E5E7EB' }}>
                  <th style={{ padding: '0.75rem', textAlign: 'left', fontWeight: '600' }}>User</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', fontWeight: '600' }}>Role</th>
                  <th style={{ padding: '0.75rem', textAlign: 'right', fontWeight: '600' }}>Registrations</th>
                  <th style={{ padding: '0.75rem', textAlign: 'right', fontWeight: '600' }}>Total Spent</th>
                  <th style={{ padding: '0.75rem', textAlign: 'right', fontWeight: '600' }}>Transactions</th>
                  <th style={{ padding: '0.75rem', textAlign: 'right', fontWeight: '600' }}>Engagement Score</th>
                </tr>
              </thead>
              <tbody>
                {data.users.map((user, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid #E5E7EB' }}>
                    <td style={{ padding: '0.75rem' }}>
                      <div>{user.userName}</div>
                      <div style={{ fontSize: '0.875rem', color: '#6B7280' }}>{user.email}</div>
                    </td>
                    <td style={{ padding: '0.75rem' }}>{user.role}</td>
                    <td style={{ padding: '0.75rem', textAlign: 'right' }}>{user.totalRegistrations}</td>
                    <td style={{ padding: '0.75rem', textAlign: 'right' }}>EGP {user.totalSpent}</td>
                    <td style={{ padding: '0.75rem', textAlign: 'right' }}>{user.totalTransactions}</td>
                    <td style={{ padding: '0.75rem', textAlign: 'right', fontWeight: '600' }}>{user.engagementScore}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state-new">
            <Icon name="people" size={48} />
            <h3>No Users Found</h3>
            <p>Try adjusting your filters.</p>
          </div>
        )}
      </div>
    );
  };

  const getStatusColor = (status) => {
    const colors = { 
      pending: '#F59E0B', 
      approved: '#10B981', 
      rejected: '#EF4444', 
      active: '#10B981', 
      blocked: '#EF4444',
      cancelled: '#6B7280'
    };
    return colors[status] || '#6B7280';
  };

  const pendingRequests = registrationRequests.filter(r => r.status === 'pending').length;
  const pendingVendors = vendorApplications.filter(v => v.status === 'pending').length;

  // Header actions
  const renderHeader = () => (
    <div className="dashboard-header-actions">
      <NotificationBell />
    </div>
  );

  const menuItems = [
    { id: 'home', label: 'Dashboard', icon: Icons.home, onClick: () => setActiveTab('home') },
    { divider: true, label: 'Events' },
    { id: 'browse-events', label: 'Browse Events', icon: Icons.calendar, onClick: () => setActiveTab('browse-events') },
    { divider: true, label: 'User Management' },
    { id: 'users', label: 'All Users', icon: Icons.people, onClick: () => setActiveTab('users'), badge: users.length || null },
    { id: 'requests', label: 'Registration Requests', icon: Icons.ticket, onClick: () => setActiveTab('requests'), badge: pendingRequests || null },
    { id: 'vendors', label: 'Vendor Applications', icon: Icons.vendor, onClick: () => setActiveTab('vendors'), badge: pendingVendors || null },
    { divider: true, label: 'Settings' },
    { id: 'create', label: 'Create Accounts', icon: Icons.plus, onClick: () => setActiveTab('create') },
    { id: 'loyalty', label: 'Loyalty Partners', icon: Icons.star, onClick: () => setActiveTab('loyalty') },
    { id: 'reports', label: 'Reports', icon: Icons.vote, onClick: () => setActiveTab('reports') },
    { id: 'notifications', label: 'Notifications', icon: Icons.bell, onClick: () => setActiveTab('notifications'), badge: unreadCount || null },
  ];

  return (
    <DashboardLayout 
      menuItems={menuItems}
      title={activeTab === 'home' ? `Welcome, ${userData?.firstName || 'Admin'}!` : undefined}
      subtitle={activeTab === 'home' ? 'System administration and user management' : undefined}
      headerActions={renderHeader()}
    >
      {loading ? (
        <div className="loading-container">
          <div className="loading-spinner-new"></div>
          <p>Loading dashboard...</p>
        </div>
      ) : (
        <>
          {/* HOME */}
          {activeTab === 'home' && (
            <div className="home-page">
              <div className="stats-grid">
                <div className="stat-card-new" style={{ borderColor: '#3B82F6' }}>
                  <span className="stat-icon-new"><Icon name="people" size={24} /></span>
                  <div className="stat-info">
                    <span className="stat-number">{users.length}</span>
                    <span className="stat-label-new">Total Users</span>
                  </div>
                </div>
                <div className="stat-card-new" style={{ borderColor: '#F59E0B' }}>
                  <span className="stat-icon-new"><Icon name="ticket" size={24} /></span>
                  <div className="stat-info">
                    <span className="stat-number">{pendingRequests}</span>
                    <span className="stat-label-new">Pending Requests</span>
                  </div>
                </div>
                <div className="stat-card-new" style={{ borderColor: '#8B5CF6' }}>
                  <span className="stat-icon-new"><Icon name="vendor" size={24} /></span>
                  <div className="stat-info">
                    <span className="stat-number">{pendingVendors}</span>
                    <span className="stat-label-new">Vendor Applications</span>
                  </div>
                </div>
                <div className="stat-card-new" style={{ borderColor: '#10B981' }}>
                  <span className="stat-icon-new"><Icon name="star" size={24} /></span>
                  <div className="stat-info">
                    <span className="stat-number">{loyaltyPartners.length}</span>
                    <span className="stat-label-new">Loyalty Partners</span>
                  </div>
                </div>
              </div>

              {pendingRequests > 0 && (
                <section className="section-new">
                  <div className="section-header-new">
                    <h2><Icon name="ticket" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />Pending Registration Requests</h2>
                    <button className="btn-link" onClick={() => setActiveTab('requests')}>View All →</button>
                  </div>
                  <div className="events-grid-new">
                    {registrationRequests.filter(r => r.status === 'pending').slice(0, 4).map((req, index) => (
                      <div 
                        key={req._id} 
                        className="event-card-new"
                        style={{ 
                          animationDelay: `${index * 0.05}s`,
                          borderTop: '4px solid #F59E0B'
                        }}
                      >
                        <div className="event-card-header-new">
                          <span className="event-icon">
                            <Icons.people size={20} />
                          </span>
                          <span className="event-type-tag" style={{ background: '#F59E0B' }}>
                            Pending
                          </span>
                        </div>
                        
                        <h3 className="event-title-new">{req.firstName} {req.lastName}</h3>
                        <p className="event-desc-new">{req.email}</p>
                        
                        <div className="event-details-new">
                          <div className="event-detail-item">
                            <Icon name="people" size={16} />
                            <span>Role: {req.requestedRole || req.role || 'student'}</span>
                          </div>
                          {req.idNumber && (
                            <div className="event-detail-item">
                              <Icon name="info" size={16} />
                              <span>ID: {req.idNumber}</span>
                            </div>
                          )}
                          <div className="event-detail-item">
                            <Icon name="date" size={16} />
                            <span>Requested: {formatDate(req.createdAt)}</span>
                          </div>
                        </div>

                        <div className="event-actions-new">
                          <button 
                            className="btn-register"
                            style={{ background: '#10B981', marginRight: '0.5rem' }}
                            onClick={() => handleAction('approve', 'request', req._id)}
                          >
                            Approve
                          </button>
                          <button 
                            className="btn-secondary"
                            onClick={() => handleAction('reject', 'request', req._id)}
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {pendingVendors > 0 && (
                <section className="section-new">
                  <div className="section-header-new">
                    <h2><Icon name="vendor" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />Pending Vendor Applications</h2>
                    <button className="btn-link" onClick={() => setActiveTab('vendors')}>View All →</button>
                  </div>
                  <div className="events-grid-new">
                    {vendorApplications.filter(v => v.status === 'pending').slice(0, 4).map((vendor, index) => (
                      <div 
                        key={vendor._id || vendor.vendorId} 
                        className="event-card-new"
                        style={{ 
                          animationDelay: `${index * 0.05}s`,
                          borderTop: '4px solid #8B5CF6'
                        }}
                      >
                        <div className="event-card-header-new">
                          <span className="event-icon">
                            <Icons.vendor size={20} />
                          </span>
                          <span className="event-type-tag" style={{ background: '#8B5CF6' }}>
                            Pending
                          </span>
                        </div>
                        
                        <h3 className="event-title-new">{vendor.companyName || vendor.name || 'Vendor'}</h3>
                        <p className="event-desc-new">{vendor.email || vendor.vendorEmail}</p>
                        
                        <div className="event-details-new">
                          <div className="event-detail-item">
                            <Icon name="date" size={16} />
                            <span>Applied: {formatDate(vendor.createdAt || vendor.appliedAt)}</span>
                          </div>
                        </div>

                        <div className="event-actions-new">
                          <button 
                            className="btn-register"
                            style={{ background: '#10B981', marginRight: '0.5rem' }}
                            onClick={() => handleAction('approve', 'vendor', vendor._id || vendor.vendorId)}
                          >
                            Approve
                          </button>
                          <button 
                            className="btn-secondary"
                            onClick={() => handleAction('reject', 'vendor', vendor._id || vendor.vendorId)}
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* USERS */}
          {activeTab === 'users' && (
            <div className="users-page">
              <h2 className="page-title-new"><Icon name="people" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />All Users</h2>
              {users.length > 0 ? (
                <div className="events-grid-new">
                  {users.map((user, index) => (
                    <div 
                      key={user._id} 
                      className="event-card-new"
                      style={{ 
                        animationDelay: `${index * 0.05}s`,
                        borderTop: `4px solid ${getStatusColor(user.status || 'active')}`
                      }}
                    >
                      <div className="event-card-header-new">
                        <span className="event-icon">
                          <Icons.people size={20} />
                        </span>
                        <span className="event-type-tag" style={{ background: getStatusColor(user.status || 'active') }}>
                          {user.status || 'active'}
                        </span>
                      </div>
                      
                      <h3 className="event-title-new">{user.firstName} {user.lastName}</h3>
                      <p className="event-desc-new">{user.email}</p>
                      
                      <div className="event-details-new">
                        <div className="event-detail-item">
                          <Icon name="people" size={16} />
                          <span>Role: {user.role}</span>
                        </div>
                        <div className="event-detail-item">
                          <Icon name="date" size={16} />
                          <span>Joined: {formatDate(user.createdAt)}</span>
                        </div>
                      </div>

                      <div className="event-actions-new">
                        {user.status === 'blocked' ? (
                          <button 
                            className="btn-register"
                            style={{ background: '#10B981', marginRight: '0.5rem' }}
                            onClick={() => handleAction('unblock', 'user', user._id)}
                          >
                            Unblock
                          </button>
                        ) : (
                          <button 
                            className="btn-secondary"
                            style={{ marginRight: '0.5rem' }}
                            onClick={() => handleAction('block', 'user', user._id)}
                          >
                            Block
                          </button>
                        )}
                        <button 
                          className="btn-secondary"
                          style={{ background: '#EF4444', color: 'white' }}
                          onClick={() => handleAction('delete', 'user', user._id)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-state-new full">
                  <Icon name="people" size={48} />
                  <h3>No Users Found</h3>
                  <p>No users are registered in the system yet.</p>
                </div>
              )}
            </div>
          )}

          {/* REQUESTS */}
          {activeTab === 'requests' && (
            <div className="requests-page">
              <h2 className="page-title-new"><Icon name="ticket" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />Registration Requests</h2>
              {registrationRequests.length > 0 ? (
                <div className="events-grid-new">
                  {registrationRequests.map((req, index) => (
                    <div 
                      key={req._id} 
                      className="event-card-new"
                      style={{ 
                        animationDelay: `${index * 0.05}s`,
                        borderTop: `4px solid ${getStatusColor(req.status)}`
                      }}
                    >
                      <div className="event-card-header-new">
                        <span className="event-icon">
                          <Icons.people size={20} />
                        </span>
                        <span className="event-type-tag" style={{ background: getStatusColor(req.status) }}>
                          {req.status}
                        </span>
                      </div>
                      
                      <h3 className="event-title-new">{req.firstName} {req.lastName}</h3>
                      <p className="event-desc-new">{req.email}</p>
                      
                      <div className="event-details-new">
                        <div className="event-detail-item">
                          <Icon name="people" size={16} />
                          <span>Role: {req.requestedRole || req.role || 'student'}</span>
                        </div>
                        {req.idNumber && (
                          <div className="event-detail-item">
                            <Icon name="info" size={16} />
                            <span>ID: {req.idNumber}</span>
                          </div>
                        )}
                        <div className="event-detail-item">
                          <Icon name="date" size={16} />
                          <span>Requested: {formatDate(req.createdAt)}</span>
                        </div>
                      </div>

                      {req.status === 'pending' && (
                        <div className="event-actions-new">
                          <button 
                            className="btn-register"
                            style={{ background: '#10B981', marginRight: '0.5rem' }}
                            onClick={() => handleAction('approve', 'request', req._id)}
                          >
                            Approve
                          </button>
                          <button 
                            className="btn-secondary"
                            onClick={() => handleAction('reject', 'request', req._id)}
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-state-new full">
                  <Icon name="ticket" size={48} />
                  <h3>No Registration Requests</h3>
                  <p>All requests have been processed.</p>
                </div>
              )}
            </div>
          )}

          {/* VENDORS */}
          {activeTab === 'vendors' && (
            <div className="vendors-page">
              <h2 className="page-title-new"><Icon name="vendor" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />Vendor Applications</h2>
              {vendorApplications.length > 0 ? (
                <div className="events-grid-new">
                  {vendorApplications.map((vendor, index) => {
                    // Determine application type
                    const isBazaarApp = vendor.bazaarId || vendor.bazaarName;
                    const isBoothApp = vendor.boothLocation && !vendor.bazaarId;
                    const applicationType = isBazaarApp ? 'Bazaar' : isBoothApp ? 'Booth' : 'Vendor';
                    
                    // Get vendor info (could be populated object or ID)
                    const vendorInfo = vendor.vendorId && typeof vendor.vendorId === 'object' 
                      ? vendor.vendorId 
                      : vendor;
                    const companyName = vendorInfo?.companyName || vendor.companyName || vendor.name || 'Vendor';
                    const vendorEmail = vendorInfo?.email || vendor.email || vendor.vendorEmail;
                    const taxCard = vendorInfo?.taxCard || vendor.taxCard;
                    const logo = vendorInfo?.logo || vendor.logo;
                    
                    // Get bazaar info
                    const bazaarInfo = vendor.bazaarId && typeof vendor.bazaarId === 'object' 
                      ? vendor.bazaarId 
                      : null;
                    const bazaarName = bazaarInfo?.name || vendor.bazaarName;
                    const bazaarDate = bazaarInfo?.startDate || vendor.bazaarStartDate;
                    
                    // Attendees count
                    const attendeesCount = vendor.attendees?.length || 0;
                    const attendeesList = vendor.attendees || [];
                    
                    return (
                      <div 
                        key={vendor._id || vendor.vendorId?._id || vendor.vendorId} 
                        className="event-card-new vendor-application-card"
                        style={{ 
                          animationDelay: `${index * 0.05}s`,
                          borderTop: `4px solid ${getStatusColor(vendor.status)}`
                        }}
                      >
                        <div className="event-card-header-new">
                          <span className="event-icon">
                            <Icons.vendor size={20} />
                          </span>
                          <span className="event-type-tag" style={{ background: getStatusColor(vendor.status) }}>
                            {vendor.status}
                          </span>
                        </div>
                        
                        {/* Company Logo if available */}
                        {logo && (
                          <div className="vendor-logo-preview" style={{ marginBottom: '0.75rem' }}>
                            <img 
                              src={logo.startsWith('data:') ? logo : `data:image/png;base64,${logo}`} 
                              alt={`${companyName} logo`}
                              style={{ 
                                maxWidth: '60px', 
                                maxHeight: '60px', 
                                borderRadius: '8px',
                                objectFit: 'contain',
                                border: '1px solid #e5e7eb'
                              }}
                              onError={(e) => { e.target.style.display = 'none'; }}
                            />
                          </div>
                        )}
                        
                        <h3 className="event-title-new">{companyName}</h3>
                        <p className="event-desc-new">{vendorEmail}</p>
                        
                        <div className="event-details-new">
                          {/* Application Type */}
                          <div className="event-detail-item">
                            <Icon name="info" size={16} />
                            <span>Type: {applicationType} Application</span>
                          </div>
                          
                          {/* Bazaar Name if applicable */}
                          {bazaarName && (
                            <div className="event-detail-item">
                              <Icon name="bazaar" size={16} />
                              <span>Bazaar: {bazaarName}</span>
                            </div>
                          )}
                          
                          {/* Booth Size */}
                          {vendor.boothSize && (
                            <div className="event-detail-item">
                              <Icon name="info" size={16} />
                              <span>Booth: {vendor.boothSize}</span>
                            </div>
                          )}
                          
                          {/* Booth Location for standalone booths */}
                          {vendor.boothLocation && !vendor.bazaarId && (
                            <div className="event-detail-item">
                              <Icon name="location" size={16} />
                              <span>Location: {vendor.boothLocation}</span>
                            </div>
                          )}
                          
                          {/* Duration for standalone booths */}
                          {vendor.durationWeeks && (
                            <div className="event-detail-item">
                              <Icon name="date" size={16} />
                              <span>Duration: {vendor.durationWeeks} week{vendor.durationWeeks > 1 ? 's' : ''}</span>
                            </div>
                          )}
                          
                          {/* Attendees */}
                          {attendeesCount > 0 && (
                            <div className="event-detail-item">
                              <Icon name="people" size={16} />
                              <span>{attendeesCount} attendee{attendeesCount > 1 ? 's' : ''}</span>
                            </div>
                          )}
                          
                          {/* Payment Status */}
                          {vendor.paymentStatus && (
                            <div className="event-detail-item">
                              <Icon name="money" size={16} />
                              <span>Payment: <span style={{ 
                                color: vendor.paymentStatus === 'completed' ? '#10B981' : 
                                       vendor.paymentStatus === 'overdue' ? '#EF4444' : '#F59E0B',
                                fontWeight: '600'
                              }}>{vendor.paymentStatus}</span></span>
                            </div>
                          )}
                          
                          {/* Participation Fee */}
                          {vendor.participationFee !== undefined && vendor.participationFee > 0 && (
                            <div className="event-detail-item">
                              <Icon name="money" size={16} />
                              <span>Fee: EGP {vendor.participationFee.toLocaleString()}</span>
                            </div>
                          )}
                          
                          {/* Tax Card Status */}
                          {taxCard && (
                            <div className="event-detail-item">
                              <Icon name="info" size={16} />
                              <span>Tax Card: <span style={{ color: '#10B981', fontWeight: '600' }}>Provided</span></span>
                            </div>
                          )}
                          
                          {/* Applied Date */}
                          <div className="event-detail-item">
                            <Icon name="date" size={16} />
                            <span>Applied: {formatDate(vendor.createdAt || vendor.appliedAt)}</span>
                          </div>
                          
                          {/* Reviewed Date */}
                          {vendor.reviewedAt && (
                            <div className="event-detail-item">
                              <Icon name="date" size={16} />
                              <span>Reviewed: {formatDate(vendor.reviewedAt)}</span>
                            </div>
                          )}
                          
                          {/* Bazaar Date */}
                          {bazaarDate && (
                            <div className="event-detail-item">
                              <Icon name="calendar" size={16} />
                              <span>Event: {formatDate(bazaarDate)}</span>
                            </div>
                          )}
                          
                          {/* Rejection Reason */}
                          {vendor.status === 'rejected' && vendor.rejectionReason && (
                            <div className="event-detail-item" style={{ color: '#EF4444' }}>
                              <Icon name="error" size={16} />
                              <span>Reason: {vendor.rejectionReason}</span>
                            </div>
                          )}
                        </div>
                        
                        {/* Attendees List (expandable) */}
                        {attendeesList.length > 0 && (
                          <details className="vendor-attendees-details" style={{ marginTop: '0.5rem', marginBottom: '0.5rem' }}>
                            <summary style={{ cursor: 'pointer', color: '#6B7280', fontSize: '0.875rem' }}>
                              View Attendees ({attendeesCount})
                            </summary>
                            <div style={{ marginTop: '0.5rem', padding: '0.5rem', background: '#F9FAFB', borderRadius: '6px' }}>
                              {attendeesList.map((attendee, idx) => (
                                <div key={idx} style={{ marginBottom: '0.25rem', fontSize: '0.875rem' }}>
                                  <strong>{attendee.name}</strong> ({attendee.email})
                                </div>
                              ))}
                            </div>
                          </details>
                        )}

                        {vendor.status === 'pending' && (
                          <div className="event-actions-new">
                            <button 
                              className="btn-register"
                              style={{ background: '#10B981', marginRight: '0.5rem' }}
                              onClick={() => {
                                const appType = vendor.appType || (vendor.bazaarId ? 'bazaar' : vendor.boothLocation ? 'booth' : 'vendor');
                                handleAction('approve', appType, vendor._id || vendor.vendorId?._id || vendor.vendorId);
                              }}
                            >
                              Approve
                            </button>
                            <button 
                              className="btn-secondary"
                              onClick={() => {
                                const appType = vendor.appType || (vendor.bazaarId ? 'bazaar' : vendor.boothLocation ? 'booth' : 'vendor');
                                handleAction('reject', appType, vendor._id || vendor.vendorId?._id || vendor.vendorId);
                              }}
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="empty-state-new full">
                  <Icon name="vendor" size={48} />
                  <h3>No Vendor Applications</h3>
                  <p>No vendor applications to review.</p>
                </div>
              )}
            </div>
          )}

          {/* CREATE ACCOUNTS */}
          {activeTab === 'create' && (
            <div className="create-page">
              <h2 className="page-title-new"><Icon name="plus" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />Create Accounts</h2>
              <div className="events-grid-new" style={{ maxWidth: '800px', margin: '0 auto' }}>
                <div 
                  className="event-card-new"
                  style={{ cursor: 'pointer', borderTop: '4px solid #3B82F6' }}
                  onClick={() => openCreateModal('admin')}
                >
                  <div className="event-card-header-new">
                    <span className="event-icon">
                      <Icons.admin size={20} />
                    </span>
                    <span className="event-type-tag" style={{ background: '#3B82F6' }}>
                      Admin
                    </span>
                  </div>
                  <h3 className="event-title-new">Admin Account</h3>
                  <p className="event-desc-new">Create a new administrator account</p>
                </div>
                <div 
                  className="event-card-new"
                  style={{ cursor: 'pointer', borderTop: '4px solid #8B5CF6' }}
                  onClick={() => openCreateModal('event_office')}
                >
                  <div className="event-card-header-new">
                    <span className="event-icon">
                      <Icons.eventOffice size={20} />
                    </span>
                    <span className="event-type-tag" style={{ background: '#8B5CF6' }}>
                      Event Office
                    </span>
                  </div>
                  <h3 className="event-title-new">Event Office Account</h3>
                  <p className="event-desc-new">Create an event office user account</p>
                </div>
              </div>
            </div>
          )}

          {/* LOYALTY */}
          {activeTab === 'loyalty' && (
            <div className="loyalty-page">
              <div className="section-header-new" style={{ marginBottom: '1.5rem' }}>
                <h2 className="page-title-new"><Icon name="star" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />Loyalty Program</h2>
              </div>

              {/* Tab Buttons */}
              <div style={{ marginBottom: '1.5rem', display: 'flex', gap: '0.5rem', borderBottom: '2px solid #E5E7EB' }}>
                <button 
                  style={{ 
                    padding: '0.5rem 1rem', 
                    border: 'none', 
                    background: 'transparent',
                    borderBottom: loyaltyTab === 'applications' ? '2px solid #3B82F6' : '2px solid transparent',
                    cursor: 'pointer',
                    color: loyaltyTab === 'applications' ? '#3B82F6' : '#6B7280',
                    fontWeight: loyaltyTab === 'applications' ? '600' : '400'
                  }}
                  onClick={() => setLoyaltyTab('applications')}
                >
                  Applications ({loyaltyApplications.filter(a => a.status === 'pending').length} pending)
                </button>
                <button 
                  style={{ 
                    padding: '0.5rem 1rem', 
                    border: 'none', 
                    background: 'transparent',
                    borderBottom: loyaltyTab === 'partners' ? '2px solid #3B82F6' : '2px solid transparent',
                    cursor: 'pointer',
                    color: loyaltyTab === 'partners' ? '#3B82F6' : '#6B7280',
                    fontWeight: loyaltyTab === 'partners' ? '600' : '400'
                  }}
                  onClick={() => setLoyaltyTab('partners')}
                >
                  Active Partners ({loyaltyPartners.length})
                </button>
              </div>

              {/* Applications Section */}
              {loyaltyTab === 'applications' && (
                loyaltyApplications.length > 0 ? (
                  <div className="events-grid-new">
                    {loyaltyApplications.map((app, index) => (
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
                            <Icons.star size={20} />
                          </span>
                          <span className="event-type-tag" style={{ background: getStatusColor(app.status) }}>
                            {app.status}
                          </span>
                        </div>
                        
                        <h3 className="event-title-new">{app.vendorId?.companyName || 'Vendor'}</h3>
                        <p className="event-desc-new">{app.vendorId?.email || 'N/A'}</p>
                        
                        <div className="event-details-new">
                          <div className="event-detail-item">
                            <Icon name="money" size={16} />
                            <span>Discount: {app.discountRate}%</span>
                          </div>
                          <div className="event-detail-item">
                            <Icon name="info" size={16} />
                            <span>Promo Code: {app.promoCode}</span>
                          </div>
                          <div className="event-detail-item">
                            <Icon name="date" size={16} />
                            <span>Applied: {formatDate(app.createdAt)}</span>
                          </div>
                          {app.reviewedAt && (
                            <div className="event-detail-item">
                              <Icon name="date" size={16} />
                              <span>Reviewed: {formatDate(app.reviewedAt)}</span>
                            </div>
                          )}
                          {app.rejectionReason && (
                            <div className="event-detail-item" style={{ color: '#EF4444' }}>
                              <Icon name="error" size={16} />
                              <span>Reason: {app.rejectionReason}</span>
                            </div>
                          )}
                          {app.termsAndConditions && (
                            <details className="vendor-attendees-details" style={{ marginTop: '0.5rem' }}>
                              <summary style={{ cursor: 'pointer', color: '#6B7280', fontSize: '0.875rem' }}>
                                View Terms & Conditions
                              </summary>
                              <div style={{ marginTop: '0.5rem', padding: '0.5rem', background: '#F9FAFB', borderRadius: '6px', fontSize: '0.875rem' }}>
                                {app.termsAndConditions}
                              </div>
                            </details>
                          )}
                        </div>

                        {app.status === 'pending' && (
                          <div className="event-actions-new">
                            <button 
                              className="btn-register"
                              style={{ background: '#10B981', marginRight: '0.5rem' }}
                              onClick={() => handleAction('approve', 'loyalty', app._id)}
                            >
                              Approve
                            </button>
                            <button 
                              className="btn-secondary"
                              onClick={() => handleAction('reject', 'loyalty', app._id)}
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state-new full">
                    <Icon name="star" size={48} />
                    <h3>No Loyalty Applications</h3>
                    <p>No loyalty program applications to review.</p>
                  </div>
                )
              )}

              {/* Partners Section */}
              {loyaltyTab === 'partners' && (
                loyaltyPartners.length > 0 ? (
                  <div className="events-grid-new">
                    {loyaltyPartners.map((partner, index) => (
                      <div 
                        key={partner._id} 
                        className="event-card-new"
                        style={{ 
                          animationDelay: `${index * 0.05}s`,
                          borderTop: '4px solid #F59E0B'
                        }}
                      >
                        <div className="event-card-header-new">
                          <span className="event-icon">
                            <Icons.star size={20} />
                          </span>
                          <span className="event-type-tag" style={{ background: '#F59E0B' }}>
                            Partner
                          </span>
                        </div>
                        
                        <h3 className="event-title-new">{partner.name}</h3>
                        <p className="event-desc-new">{partner.description}</p>
                        
                        <div className="event-details-new">
                          <div className="event-detail-item">
                            <Icon name="money" size={16} />
                            <span>Discount: {partner.discount || 'N/A'}</span>
                          </div>
                          {partner.promoCode && (
                            <div className="event-detail-item">
                              <Icon name="info" size={16} />
                              <span>Code: {partner.promoCode}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state-new full">
                    <Icon name="star" size={48} />
                    <h3>No Loyalty Partners</h3>
                    <p>No loyalty partners are currently active.</p>
                  </div>
                )
              )}
            </div>
          )}

          {/* REPORTS */}
          {activeTab === 'reports' && (
            <div className="reports-page">
              <h2 className="page-title-new"><Icon name="vote" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />Reports</h2>
              
              {!reportType ? (
                <div className="events-grid-new" style={{ maxWidth: '1000px', margin: '0 auto' }}>
                  <div 
                    className="event-card-new" 
                    style={{ borderTop: '4px solid #3B82F6', cursor: 'pointer' }}
                    onClick={() => setReportType('attendance')}
                  >
                    <div className="event-card-header-new">
                      <span className="event-icon">
                        <Icons.vote size={20} />
                      </span>
                      <span className="event-type-tag" style={{ background: '#3B82F6' }}>
                        Report
                      </span>
                    </div>
                    <h3 className="event-title-new">Attendance Report</h3>
                    <p className="event-desc-new">View total number of attendees in events with filters</p>
                  </div>
                  <div 
                    className="event-card-new" 
                    style={{ borderTop: '4px solid #10B981', cursor: 'pointer' }}
                    onClick={() => setReportType('sales')}
                  >
                    <div className="event-card-header-new">
                      <span className="event-icon">
                        <Icons.money size={20} />
                      </span>
                      <span className="event-type-tag" style={{ background: '#10B981' }}>
                        Report
                      </span>
                    </div>
                    <h3 className="event-title-new">Sales Report</h3>
                    <p className="event-desc-new">View revenue and payment statistics</p>
                  </div>
                  <div 
                    className="event-card-new" 
                    style={{ borderTop: '4px solid #8B5CF6', cursor: 'pointer' }}
                    onClick={() => setReportType('engagement')}
                  >
                    <div className="event-card-header-new">
                      <span className="event-icon">
                        <Icons.people size={20} />
                      </span>
                      <span className="event-type-tag" style={{ background: '#8B5CF6' }}>
                        Report
                      </span>
                    </div>
                    <h3 className="event-title-new">User Engagement Report</h3>
                    <p className="event-desc-new">View user activity, registrations, and participation</p>
                  </div>
                </div>
              ) : (
                <div className="report-view">
                  <div className="section-header-new" style={{ marginBottom: '1rem' }}>
                    <button 
                      className="btn-link" 
                      onClick={() => {
                        setReportType(null);
                        setReportData(null);
                        setReportFilters({ kind: '', search: '', dateFrom: '', dateTo: '', role: '', sortBy: '', sortByRevenue: '' });
                      }}
                    >
                      ← Back to Reports
                    </button>
                  </div>

                  {/* Report Filters */}
                  <div className="report-filters" style={{ 
                    background: 'white', 
                    padding: '1.5rem', 
                    borderRadius: '12px', 
                    marginBottom: '1.5rem',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
                  }}>
                    <h3 style={{ marginBottom: '1rem', fontSize: '1.1rem', fontWeight: '600' }}>Filters</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                      {reportType === 'attendance' || reportType === 'sales' ? (
                        <>
                          <div className="form-group">
                            <label className="form-label">Event Type</label>
                            <select 
                              className="form-input"
                              value={reportFilters.kind}
                              onChange={(e) => setReportFilters({ ...reportFilters, kind: e.target.value })}
                            >
                              <option value="">All Types</option>
                              <option value="bazaar">Bazaar</option>
                              <option value="trip">Trip</option>
                              <option value="workshop">Workshop</option>
                              <option value="conference">Conference</option>
                            </select>
                          </div>
                          <div className="form-group">
                            <label className="form-label">Search Event Name</label>
                            <input
                              type="text"
                              className="form-input"
                              placeholder="Event name..."
                              value={reportFilters.search}
                              onChange={(e) => setReportFilters({ ...reportFilters, search: e.target.value })}
                            />
                          </div>
                        </>
                      ) : null}
                      {reportType === 'engagement' ? (
                        <div className="form-group">
                          <label className="form-label">User Role</label>
                          <select 
                            className="form-input"
                            value={reportFilters.role}
                            onChange={(e) => setReportFilters({ ...reportFilters, role: e.target.value })}
                          >
                            <option value="">All Roles</option>
                            <option value="student">Student</option>
                            <option value="staff">Staff</option>
                            <option value="ta">TA</option>
                            <option value="professor">Professor</option>
                            <option value="vendor">Vendor</option>
                          </select>
                        </div>
                      ) : null}
                      <div className="form-group">
                        <label className="form-label">Date From</label>
                        <input
                          type="date"
                          className="form-input"
                          value={reportFilters.dateFrom}
                          onChange={(e) => setReportFilters({ ...reportFilters, dateFrom: e.target.value })}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Date To</label>
                        <input
                          type="date"
                          className="form-input"
                          value={reportFilters.dateTo}
                          onChange={(e) => setReportFilters({ ...reportFilters, dateTo: e.target.value })}
                        />
                      </div>
                      {reportType === 'sales' && (
                        <div className="form-group">
                          <label className="form-label">Sort By Revenue</label>
                          <select
                            className="form-input"
                            value={reportFilters.sortByRevenue}
                            onChange={(e) => setReportFilters({ ...reportFilters, sortByRevenue: e.target.value })}
                          >
                            <option value="">None</option>
                            <option value="desc">Highest First</option>
                            <option value="asc">Lowest First</option>
                          </select>
                        </div>
                      )}
                      {reportType === 'engagement' ? (
                        <div className="form-group">
                          <label className="form-label">Sort By</label>
                          <select 
                            className="form-input"
                            value={reportFilters.sortBy}
                            onChange={(e) => setReportFilters({ ...reportFilters, sortBy: e.target.value })}
                          >
                            <option value="">Account Creation Date</option>
                            <option value="registrations">Total Registrations</option>
                            <option value="spending">Total Spending</option>
                            <option value="engagement">Engagement Score</option>
                          </select>
                        </div>
                      ) : null}
                    </div>
                    <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem' }}>
                      <button 
                        className="btn-primary"
                        onClick={async () => {
                          setReportLoading(true);
                          try {
                            // Check if session ID exists
                            const sessionId = localStorage.getItem('sessionId');
                            if (!sessionId) {
                              showToast('Session expired. Please log in again.', 'error');
                              setTimeout(() => {
                                window.location.href = '/auth';
                              }, 2000);
                              return;
                            }

                            let data;
                            if (reportType === 'attendance') {
                              data = await adminAPI.getAttendanceReport(reportFilters);
                            } else if (reportType === 'sales') {
                              data = await adminAPI.getSalesReport(reportFilters);
                            } else if (reportType === 'engagement') {
                              data = await adminAPI.getEngagementReport(reportFilters);
                            }
                            setReportData(data);
                            showToast('Report generated successfully!', 'success');
                          } catch (error) {
                            console.error('Error fetching report:', error);
                            const errorMsg = error.message || 'Failed to generate report. Please try again.';
                            if (errorMsg.includes('session') || errorMsg.includes('Unauthorized')) {
                              showToast('Session expired. Please log in again.', 'error');
                              setTimeout(() => {
                                window.location.href = '/auth';
                              }, 2000);
                            } else {
                              showToast(errorMsg, 'error');
                            }
                          } finally {
                            setReportLoading(false);
                          }
                        }}
                        disabled={reportLoading}
                      >
                        {reportLoading ? 'Generating...' : 'Generate Report'}
                      </button>
                      <button 
                        className="btn-secondary"
                        onClick={() => {
                          setReportFilters({ kind: '', search: '', dateFrom: '', dateTo: '', role: '', sortBy: '', sortByRevenue: '' });
                          setReportData(null);
                        }}
                      >
                        Clear Filters
                      </button>
                    </div>
                  </div>

                  {/* Report Data Display */}
                  {reportData && (
                    <div className="report-results">
                      {reportType === 'attendance' && renderAttendanceReport(reportData)}
                      {reportType === 'sales' && renderSalesReport(reportData)}
                      {reportType === 'engagement' && renderEngagementReport(reportData)}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* BROWSE EVENTS */}
          {activeTab === 'browse-events' && (
            <AllEventsView 
              headers={getAuthHeaders()}
              API_ROOT={API_ROOT}
            />
          )}

          {/* NOTIFICATIONS */}
          {activeTab === 'notifications' && (
            <div className="notifications-page">
              <h2 className="page-title-new"><Icon name="bell" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />Notifications</h2>
              {notifications.length > 0 ? (
                <div className="notifications-list-new">
                  {notifications.map((notif, index) => {
                    const getNotifIcon = () => {
                      if (notif.type?.includes('vendor') || notif.type?.includes('application')) return Icons.vendor;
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

      {/* CREATE ACCOUNT MODAL */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => {
          setShowCreateModal(false);
          setFormData({ email: '', password: '', firstName: '', lastName: '' });
          setCreateMessage({ type: '', text: '' });
        }}
        title={`Create ${createType === 'admin' ? 'Admin' : 'Event Office'} Account`}
        size="md"
        className="create-account-modal"
      >
        <form onSubmit={handleCreate} className="create-account-form">
          {createMessage.text && (
            <div className={`modal-message-new ${createMessage.type}`} style={{ marginBottom: '1rem' }}>
              {createMessage.text}
            </div>
          )}

          <div className="form-row">
            <div className="form-group" style={{ flex: 1 }}>
              <label className="form-label">First Name *</label>
              <input
                type="text"
                className="form-input"
                value={formData.firstName}
                onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                required
              />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label className="form-label">Last Name *</label>
              <input
                type="text"
                className="form-input"
                value={formData.lastName}
                onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Email *</label>
            <input
              type="email"
              className="form-input"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder={createType === 'admin' ? 'admin@guc.edu.eg' : 'events@guc.edu.eg'}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Password *</label>
            <input
              type="password"
              className="form-input"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              required
              minLength={6}
            />
            <small className="form-hint">Minimum 6 characters</small>
          </div>

          <div className="modal-footer-new">
            <button 
              type="button"
              className="btn-secondary" 
              onClick={() => {
                setShowCreateModal(false);
                setFormData({ email: '', password: '', firstName: '', lastName: '' });
                setCreateMessage({ type: '', text: '' });
              }}
            >
              Cancel
            </button>
            <button 
              type="submit" 
              className="btn-primary"
              disabled={creating}
            >
              {creating ? 'Creating...' : 'Create Account'}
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

      {/* APPROVE APPLICATION MODAL (for bazaar and booth) */}
      <Modal
        isOpen={showApproveModal}
        onClose={() => {
          setShowApproveModal(false);
          setApprovingApplication(null);
          setParticipationFee('');
        }}
        title={approvingApplication ? (
          approvingApplication.appType === 'bazaar' ? 'Approve Bazaar Application' :
          'Approve Booth Application'
        ) : 'Approve Application'}
        size="md"
      >
        <form onSubmit={(e) => {
          e.preventDefault();
          if (approvingApplication) {
            const appType = approvingApplication.appType || 
              (approvingApplication.bazaarId ? 'bazaar' : 'booth');
            proceedWithAction('approve', appType, approvingApplication._id || approvingApplication.vendorId?._id || approvingApplication.vendorId);
          }
        }} className="create-account-form">
          <div className="form-group">
            <label className="form-label">Vendor</label>
            <input
              type="text"
              className="form-input"
              value={approvingApplication?.vendorId?.companyName || approvingApplication?.companyName || 'N/A'}
              disabled
            />
          </div>
          <div className="form-group">
            <label className="form-label">Participation Fee (EGP) *</label>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <input
                type="number"
                className="form-input"
                min="0"
                step="0.01"
                value={participationFee}
                onChange={(e) => setParticipationFee(e.target.value)}
                placeholder="Enter fee or use calculate"
                required
                style={{ flex: 1 }}
              />
              <button
                type="button"
                onClick={() => {
                  if (approvingApplication) {
                    const calculatedFee = calculateFee(approvingApplication, approvingApplication.appType || 'bazaar');
                    setParticipationFee(calculatedFee.toString());
                  }
                }}
                style={{
                  padding: '8px 12px',
                  background: '#6c757d',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontSize: '12px',
                  whiteSpace: 'nowrap'
                }}
                title="Calculate fee automatically"
              >
                Calculate
              </button>
            </div>
            <small className="form-hint">
              Fee will be calculated automatically if not provided. Payment deadline will be set to 3 days from approval.
            </small>
          </div>
          <div className="modal-footer-new">
            <button 
              type="button"
              className="btn-secondary" 
              onClick={() => {
                setShowApproveModal(false);
                setApprovingApplication(null);
                setParticipationFee('');
              }}
            >
              Cancel
            </button>
            <button 
              type="submit" 
              className="btn-primary"
            >
              Approve Application
            </button>
          </div>
        </form>
      </Modal>

      {/* REJECT APPLICATION MODAL (for loyalty, bazaar, and booth) */}
      <Modal
        isOpen={showRejectModal}
        onClose={() => {
          setShowRejectModal(false);
          setRejectingApplication(null);
          setRejectionReason('');
        }}
        title={rejectingApplication ? (
          rejectingApplication.appType === 'bazaar' ? 'Reject Bazaar Application' :
          rejectingApplication.appType === 'booth' ? 'Reject Booth Application' :
          'Reject Loyalty Application'
        ) : 'Reject Application'}
        size="md"
      >
        <form onSubmit={(e) => {
          e.preventDefault();
          if (rejectingApplication) {
            const appType = rejectingApplication.appType || 
              (rejectingApplication.bazaarId ? 'bazaar' : 
               rejectingApplication.boothLocation ? 'booth' : 'loyalty');
            proceedWithAction('reject', appType, rejectingApplication._id || rejectingApplication.vendorId?._id || rejectingApplication.vendorId);
          }
        }} className="create-account-form">
          <div className="form-group">
            <label className="form-label">Vendor</label>
            <input
              type="text"
              className="form-input"
              value={rejectingApplication?.vendorId?.companyName || rejectingApplication?.companyName || 'N/A'}
              disabled
            />
          </div>
          <div className="form-group">
            <label className="form-label">Rejection Reason *</label>
            <textarea
              className="form-input"
              rows={4}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Please provide a reason for rejecting this application..."
              required
            />
            <small className="form-hint">This reason will be sent to the vendor</small>
          </div>
          <div className="modal-footer-new">
            <button 
              type="button"
              className="btn-secondary" 
              onClick={() => {
                setShowRejectModal(false);
                setRejectingApplication(null);
                setRejectionReason('');
              }}
            >
              Cancel
            </button>
            <button 
              type="submit" 
              className="btn-secondary"
              style={{ background: '#EF4444', color: 'white' }}
            >
              Reject Application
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

export default AdminDashboard;
