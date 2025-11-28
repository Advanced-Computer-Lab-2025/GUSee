import React, { useState, useEffect } from 'react';
import DashboardLayout from '../components/layout/DashboardLayout';
import { Card, Button, Input, Modal } from '../components/ui';
import { eventAPI, eventOfficeAPI, notificationAPI } from '../services/api';
import NotificationBell from '../components/NotificationBell';
import ConfirmationModal from '../components/ConfirmationModal';
import Toast from '../components/Toast';
import GymSessionManagement from '../components/GymSessionManagement';
import EventOfficeVendorPollsView from '../components/EventOfficeVendorPollsView';
import AllEventsView from '../components/AllEventsView';
import EditBazaarForm from '../components/EditBazaarForm';
import EditTripForm from '../components/EditTripForm';
import EditConferenceForm from '../components/EditConferenceForm';
import { resolveConferenceLocation, getConferenceLocationLabel } from '../utils/conferenceLocation';
import { Icon, Icons } from '../utils/icons';
import './StudentDashboard.css';
import './EventOfficeDashboard.css';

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

const EventOfficeDashboard = () => {
  const [activeTab, setActiveTab] = useState('home');
  const [loading, setLoading] = useState(true);
  const [userData, setUserData] = useState(null);
  
  // Data
  const [bazaars, setBazaars] = useState([]);
  const [expandedBazaarVendors, setExpandedBazaarVendors] = useState({});
  const [trips, setTrips] = useState([]);
  const [workshops, setWorkshops] = useState([]);
  const [conferences, setConferences] = useState([]);
  const [gymSessions, setGymSessions] = useState([]);
  const [archivedEvents, setArchivedEvents] = useState([]);
  const [vendorApplications, setVendorApplications] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  
  // Error state
  const [error, setError] = useState(null);
  
  // Workshop tabs
  const [workshopTab, setWorkshopTab] = useState('all'); // 'all', 'pending', 'needing-revision'
  
  // Reports
  const [reportType, setReportType] = useState(null);
  const [reportData, setReportData] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportFilters, setReportFilters] = useState({
    kind: '',
    search: '',
    dateFrom: '',
    dateTo: '',
    sortByRevenue: ''
  });
  
  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createType, setCreateType] = useState('');
  const [formData, setFormData] = useState({});
  const [creating, setCreating] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectingItem, setRejectingItem] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [showEditRequestModal, setShowEditRequestModal] = useState(false);
  const [editRequestItem, setEditRequestItem] = useState(null);
  const [revisionNotes, setRevisionNotes] = useState('');
  const [showEditBazaarModal, setShowEditBazaarModal] = useState(false);
  const [editingBazaar, setEditingBazaar] = useState(null);
  const [showEditTripModal, setShowEditTripModal] = useState(false);
  const [editingTrip, setEditingTrip] = useState(null);
  const [showEditConferenceModal, setShowEditConferenceModal] = useState(false);
  const [editingConference, setEditingConference] = useState(null);
  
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
    try {
      const stored = localStorage.getItem('userData');
      if (stored) {
        setUserData(JSON.parse(stored));
      }
      loadData();
    } catch (err) {
      console.error('Error initializing EventOfficeDashboard:', err);
      setError(err.message);
      setLoading(false);
    }
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const sessionId = localStorage.getItem('sessionId');
      if (!sessionId) {
        showToast('Session expired. Please log in again.', 'error');
        setTimeout(() => window.location.href = '/auth', 2000);
        return;
      }
      
      const [
        bazaarsRes, 
        tripsRes, 
        workshopsRes, 
        conferencesRes, 
        gymRes,
        vendorAppsRes
      ] = await Promise.all([
        eventAPI.getBazaars().catch(() => ({ bazaars: [] })),
        eventAPI.getTrips().catch(() => ({ trips: [] })),
        eventAPI.getWorkshops().catch(() => ({ workshops: [] })),
        eventAPI.getConferences().catch(() => ({ conferences: [] })),
        eventOfficeAPI.getGymSessions().catch(() => ({ sessions: [] })),
        eventOfficeAPI.getVendorApplications().catch(() => ({ results: [] }))
      ]);

      const archivedBucket = [];

      const { active: activeBazaars, archived: archivedBazaars } = partitionByArchived(bazaarsRes?.bazaars || [], 'bazaar');
      setBazaars(activeBazaars);
      archivedBucket.push(...archivedBazaars);

      const { active: activeTrips, archived: archivedTrips } = partitionByArchived(tripsRes?.trips || [], 'trip');
      setTrips(activeTrips);
      archivedBucket.push(...archivedTrips);

      const { active: activeWorkshops, archived: archivedWorkshops } = partitionByArchived(workshopsRes?.workshops || [], 'workshop');
      setWorkshops(activeWorkshops);
      archivedBucket.push(...archivedWorkshops);

      const { active: activeConferences, archived: archivedConferences } = partitionByArchived(conferencesRes?.conferences || [], 'conference');
      setConferences(activeConferences);
      archivedBucket.push(...archivedConferences);

      const { active: activeGymSessions, archived: archivedGymSessions } = partitionByArchived(gymRes?.sessions || [], 'gymSession');
      setGymSessions(activeGymSessions);
      archivedBucket.push(...archivedGymSessions);

      setArchivedEvents(archivedBucket);
      
      // Parse vendor applications - backend returns { data: { bazaarApplications: { applications: [] }, boothApplications: { applications: [] } } }
      let apps = [];
      console.log('📦 Vendor Apps Response:', vendorAppsRes);
      if (vendorAppsRes?.data) {
        const bazaarApps = vendorAppsRes.data.bazaarApplications?.applications || [];
        const boothApps = vendorAppsRes.data.boothApplications?.applications || [];
        apps = [
          ...bazaarApps.map(app => ({ ...app, appType: 'bazaar' })),
          ...boothApps.map(app => ({ ...app, appType: 'booth' }))
        ];
        console.log(`✅ Parsed ${bazaarApps.length} bazaar apps and ${boothApps.length} booth apps`);
      } else if (vendorAppsRes?.results) {
        apps = vendorAppsRes.results;
        console.log(`✅ Using results array: ${apps.length} apps`);
      } else if (Array.isArray(vendorAppsRes)) {
        apps = vendorAppsRes;
        console.log(`✅ Using direct array: ${apps.length} apps`);
      } else {
        console.warn('⚠️ Unexpected vendor apps response structure:', vendorAppsRes);
      }
      console.log(`📋 Total vendor applications: ${apps.length}`);
      setVendorApplications(apps);

      // Load notifications
      try {
        const notifsRes = await notificationAPI.getNotifications({ limit: 50 }).catch(() => ({ notifications: [] }));
        const notifs = notifsRes?.notifications || notifsRes || [];
        setNotifications(Array.isArray(notifs) ? notifs : []);
        setUnreadCount(notifsRes?.unreadCount || notifs.filter(n => !n.isRead).length);
      } catch (e) {
        console.error('Notifications error:', e);
        setNotifications([]);
        setUnreadCount(0);
      }
    } catch (error) {
      console.error('Error loading data:', error);
      showToast('Failed to load data. Please refresh.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const showToast = (message, type = 'info') => {
    setToast({ isVisible: true, message, type });
  };

  const deleteEventHandlers = {
    bazaar: eventAPI.deleteBazaar,
    trip: eventAPI.deleteTrip,
    workshop: eventAPI.deleteWorkshop,
    conference: eventAPI.deleteConference
  };

  const cleanseId = (value) => (value ? value.toString() : '');

  const removeFromList = (setter, idStr) => {
    setter(prev => prev.filter(item => cleanseId(item?._id || item?.id) !== idStr));
  };

  const removeEventEverywhere = (eventId) => {
    if (!eventId) return;
    const idStr = cleanseId(eventId);
    removeFromList(setBazaars, idStr);
    removeFromList(setTrips, idStr);
    removeFromList(setWorkshops, idStr);
    removeFromList(setConferences, idStr);
    removeFromList(setGymSessions, idStr);
    removeFromList(setArchivedEvents, idStr);
  };

  const removeEventLocally = (eventType, eventId) => {
    if (!eventId) return;
    const idStr = cleanseId(eventId);
    const type = (eventType || '').toLowerCase();
    switch (type) {
      case 'bazaar':
        removeFromList(setBazaars, idStr);
        break;
      case 'trip':
        removeFromList(setTrips, idStr);
        break;
      case 'workshop':
        removeFromList(setWorkshops, idStr);
        break;
      case 'conference':
        removeFromList(setConferences, idStr);
        break;
      default:
        removeEventEverywhere(idStr);
        break;
    }
  };

  const archiveEventHandlers = {
    bazaar: eventAPI.archiveBazaar,
    trip: eventAPI.archiveTrip,
    workshop: eventAPI.archiveWorkshop,
    conference: eventAPI.archiveConference
  };

  const hasEventEnded = (event) => {
    if (!event) return false;
    const reference = event.endDate || event.startDate;
    if (!reference) return false;
    return new Date(reference) < new Date();
  };

  const addToArchivedEvents = (event, eventType) => {
    if (!event) return;
    const normalizedType = (eventType || event.kind || '').toLowerCase();
    const archivable = {
      ...event,
      kind: normalizedType || event.kind,
      status: 'archived'
    };
    setArchivedEvents(prev => {
      const idStr = cleanseId(archivable._id || archivable.id);
      const without = prev.filter(item => cleanseId(item._id || item.id) !== idStr);
      return [...without, archivable];
    });
  };

  const isArchivedEvent = (event) =>
    event?.status === 'archived' || event?.isArchived || event?.archived;

  const partitionByArchived = (items = [], fallbackKind) => {
    const active = [];
    const archived = [];
    items.forEach(item => {
      const entry = { ...item };
      if (!entry.kind && fallbackKind) {
        entry.kind = fallbackKind;
      }
      if (isArchivedEvent(entry)) {
        archived.push(entry);
      } else {
        active.push(entry);
      }
    });
    return { active, archived };
  };

  const deleteEventByType = async (eventType, eventId, eventName) => {
    const normalizedType = (eventType || '').toLowerCase();
    const handler = deleteEventHandlers[normalizedType];
    if (!handler) {
      showToast('Unsupported event type for deletion.', 'error');
      return;
    }
    if (!eventId) {
      showToast('Event identifier missing. Please refresh and try again.', 'error');
      return;
    }

    try {
      await handler(eventId);
      removeEventLocally(normalizedType, eventId);
      showToast(`${eventName || 'Event'} deleted successfully`, 'success');
      setTimeout(() => loadData(), 300);
    } catch (error) {
      console.error('Error deleting event:', error);
      showToast(error.message || 'Failed to delete event.', 'error');
    }
  };

  const archiveEventByType = async (eventType, eventId, eventName) => {
    const normalizedType = (eventType || '').toLowerCase();
    const handler = archiveEventHandlers[normalizedType];
    if (!handler) {
      showToast('Unsupported event type for archiving.', 'error');
      return;
    }
    if (!eventId) {
      showToast('Event identifier missing. Please refresh and try again.', 'error');
      return;
    }

    try {
      await handler(eventId);
      removeEventLocally(normalizedType, eventId);
      addToArchivedEvents({ _id: eventId, name: eventName }, normalizedType);
      showToast(`${eventName || 'Event'} archived successfully`, 'success');
      setTimeout(() => loadData(), 300);
    } catch (error) {
      console.error('Error archiving event:', error);
      showToast(error.message || 'Failed to archive event.', 'error');
    }
  };

  const confirmEventDeletion = (eventType, event) => {
    const eventName = event?.name || 'Event';
    const eventId = event?._id || event?.id;
    const normalizedType = (eventType || event?.kind || '').toLowerCase();

    setConfirmationModal({
      isOpen: true,
      title: `Delete ${eventName}?`,
      message: `This will permanently remove "${eventName}" and all of its registrations.`,
      details: [
        'This action cannot be undone.',
        'The event will disappear from all dashboards and lists.'
      ],
      type: 'danger',
      confirmText: 'Delete Event',
      onConfirm: () => {
        setConfirmationModal(prev => ({ ...prev, isOpen: false }));
        deleteEventByType(normalizedType, eventId, eventName);
      }
    });
  };

  const confirmEventArchive = (eventType, event) => {
    if (!hasEventEnded(event)) {
      showToast('Only past events can be archived.', 'warning');
      return;
    }
    const eventName = event?.name || 'Event';
    const eventId = event?._id || event?.id;
    const normalizedType = (eventType || event?.kind || '').toLowerCase();

    setConfirmationModal({
      isOpen: true,
      title: `Archive ${eventName}?`,
      message: `This moves "${eventName}" out of all live lists and into Archived Events.`,
      details: [
        'Only Events Office can access archived events.',
        'You can review archived records anytime from the Archived Events tab.'
      ],
      type: 'info',
      confirmText: 'Archive Event',
      onConfirm: () => {
        setConfirmationModal(prev => ({ ...prev, isOpen: false }));
        archiveEventByType(normalizedType, eventId, eventName);
      }
    });
  };

  const formatDate = (date) => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric', 
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusColor = (status) => {
    const colors = { 
      pending: '#F59E0B', 
      approved: '#10B981', 
      rejected: '#EF4444', 
      needs_revision: '#8B5CF6',
      draft: '#6B7280', 
      active: '#10B981',
      published: '#10B981'
    };
    return colors[status] || '#6B7280';
  };

  const openCreateModal = (type) => {
    setCreateType(type);
    setFormData(type === 'conference' ? { fundingSource: 'GUC' } : {});
    setShowCreateModal(true);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const payload = {
        ...formData,
        capacity: formData.capacity ? parseInt(formData.capacity) : undefined,
        registrationDeadline: formData.registrationDeadline || formData.endDate
      };

    if (createType === 'trip') {
      payload.price = formData.price ? parseFloat(formData.price) : 0;
    } else {
      delete payload.price;
    }

    if (createType === 'conference') {
      payload.requiredBudget = formData.requiredBudget ? parseFloat(formData.requiredBudget) : undefined;
      payload.fundingSource = formData.fundingSource || 'GUC';
    }

    payload.location = (formData.location || '').trim();

    if (createType === 'conference') {
      const { location: normalizedLocation, venue } = resolveConferenceLocation(formData.location);
      payload.location = normalizedLocation;
      if (venue) {
        payload.venue = venue;
      } else {
        delete payload.venue;
      }
    } else if (!payload.location) {
      payload.location = undefined;
    }
      
      switch (createType) {
        case 'bazaar':
          await eventAPI.createBazaar(payload);
          showToast('Bazaar created successfully!', 'success');
          break;
        case 'trip':
          await eventAPI.createTrip(payload);
          showToast('Trip created successfully!', 'success');
          break;
        case 'conference':
          await eventAPI.createConference(payload);
          showToast('Conference created successfully!', 'success');
          break;
        case 'gym':
          await eventOfficeAPI.createGymSession(payload);
          showToast('Gym session created successfully!', 'success');
          break;
      }
      setShowCreateModal(false);
      setFormData({});
      loadData();
    } catch (error) {
      console.error('Error creating:', error);
      showToast(error.message || 'Failed to create. Please try again.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleApprove = async (type, id) => {
    try {
      if (type === 'workshop') {
        await eventOfficeAPI.approveWorkshop(id);
        showToast('Workshop approved successfully!', 'success');
      } else if (type === 'bazaar') {
        await eventOfficeAPI.approveBazaarApplication(id);
        showToast('Bazaar application approved!', 'success');
      } else if (type === 'booth') {
        await eventOfficeAPI.approveBoothApplication(id);
        showToast('Booth application approved!', 'success');
      }
      loadData();
    } catch (error) {
      console.error('Error approving:', error);
      showToast(error.message || 'Failed to approve.', 'error');
    }
  };

  const handleReject = (type, id) => {
    setRejectingItem({ type, id });
    setRejectionReason('');
    setShowRejectModal(true);
  };

  const proceedWithRejection = async () => {
    if (!rejectionReason.trim()) {
      showToast('Please provide a rejection reason.', 'warning');
      return;
    }
    
    try {
      const { type, id } = rejectingItem;
      if (type === 'workshop') {
        await eventOfficeAPI.rejectWorkshop(id, rejectionReason);
        showToast('Workshop rejected.', 'success');
      } else if (type === 'bazaar') {
        await eventOfficeAPI.rejectBazaarApplication(id, rejectionReason);
        showToast('Bazaar application rejected.', 'success');
      } else if (type === 'booth') {
        await eventOfficeAPI.rejectBoothApplication(id, rejectionReason);
        showToast('Booth application rejected.', 'success');
      }
      setShowRejectModal(false);
      setRejectingItem(null);
      setRejectionReason('');
      loadData();
    } catch (error) {
      console.error('Error rejecting:', error);
      showToast(error.message || 'Failed to reject.', 'error');
    }
  };

  const handleRequestEdits = (workshop) => {
    setEditRequestItem(workshop);
    setRevisionNotes('');
    setShowEditRequestModal(true);
  };

  const proceedWithEditRequest = async () => {
    if (!revisionNotes.trim()) {
      showToast('Please provide revision notes.', 'warning');
      return;
    }
    
    try {
      await eventOfficeAPI.requestWorkshopEdits(editRequestItem._id, revisionNotes);
      showToast('Edit request sent to professor.', 'success');
      setShowEditRequestModal(false);
      setEditRequestItem(null);
      setRevisionNotes('');
      loadData();
    } catch (error) {
      console.error('Error requesting edits:', error);
      showToast(error.message || 'Failed to request edits.', 'error');
    }
  };

  const downloadCSV = (data, filename) => {
    if (!data || !data.events || data.events.length === 0) {
      showToast('No data to download', 'warning');
      return;
    }

    let csv = '';
    if (reportType === 'attendance') {
      csv = 'Event Name,Type,Date,Attendees,Capacity,Utilization (%)\n';
      data.events.forEach(event => {
        csv += `"${event.eventName || ''}","${event.kindLabel || ''}","${formatDate(event.startDate)}","${event.totalRegistrations || 0}","${event.capacity || 'N/A'}","${event.capacityUtilization !== null ? event.capacityUtilization : 'N/A'}"\n`;
      });
    } else if (reportType === 'sales') {
      csv = 'Event Name,Type,Revenue (EGP),Transactions,Average Ticket (EGP)\n';
      data.events.forEach(event => {
        csv += `"${event.eventName || ''}","${event.kindLabel || ''}","${event.totalRevenue || 0}","${event.transactions || 0}","${event.averageRevenuePerTransaction || 'N/A'}"\n`;
      });
    }

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `${filename}_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('CSV downloaded successfully!', 'success');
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

  const menuItems = [
    { id: 'home', label: 'Dashboard', icon: 'home', onClick: () => setActiveTab('home') },
    { divider: true, label: 'Events' },
    { id: 'browse-events', label: 'Browse Events', icon: 'calendar', onClick: () => setActiveTab('browse-events') },
    { id: 'archived-events', label: 'Archived Events', icon: 'archive', onClick: () => setActiveTab('archived-events'), badge: archivedEvents.length || null },
    { id: 'bazaars', label: 'Bazaars', icon: 'bazaar', onClick: () => setActiveTab('bazaars'), badge: (bazaars && bazaars.length) ? bazaars.length : null },
    { id: 'trips', label: 'Trips', icon: 'trip', onClick: () => setActiveTab('trips'), badge: (trips && trips.length) ? trips.length : null },
    { id: 'workshops', label: 'Workshops', icon: 'workshop', onClick: () => setActiveTab('workshops'), badge: (workshops && workshops.length) ? workshops.filter(w => w.status === 'pending').length : null },
    { id: 'conferences', label: 'Conferences', icon: 'conference', onClick: () => setActiveTab('conferences') },
    { id: 'gym', label: 'Gym Sessions', icon: 'gym', onClick: () => setActiveTab('gym') },
    { divider: true, label: 'Management' },
    { id: 'vendors', label: 'Vendor Apps', icon: 'people', onClick: () => setActiveTab('vendors'), badge: (vendorApplications && vendorApplications.length) ? vendorApplications.filter(v => v.status === 'pending').length : null },
    { id: 'polls', label: 'Vendor Polls', icon: 'vote', onClick: () => setActiveTab('polls') },
    { id: 'reports', label: 'Reports', icon: 'download', onClick: () => setActiveTab('reports') },
  ];

  const totalEvents = (bazaars?.length || 0) + (trips?.length || 0) + (workshops?.length || 0) + (conferences?.length || 0) + (gymSessions?.length || 0);
  const pendingApprovals = (workshops?.filter(w => w.status === 'pending').length || 0) + (vendorApplications?.filter(v => v.status === 'pending').length || 0);

  if (error) {
    return (
      <DashboardLayout 
        menuItems={[]}
        title="Error"
      >
        <div style={{ padding: '2rem', textAlign: 'center' }}>
          <h2>Something went wrong</h2>
          <p>{error}</p>
          <button onClick={() => window.location.reload()}>Reload Page</button>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout 
      menuItems={menuItems}
      title={activeTab === 'home' ? 'Event Office Dashboard' : undefined}
      subtitle={activeTab === 'home' ? 'Manage all GUC events and activities' : undefined}
    >
      {loading ? (
        <div className="dashboard-loading">
          <div className="loading-spinner"></div>
          <p>Loading...</p>
        </div>
      ) : (
        <>
          {/* HOME */}
          {activeTab === 'home' && (
            <div className="dashboard-home-new">
              <div className="quick-stats-new">
                <Card className="stat-card-new stat-events">
                  <div className="stat-icon-new">
                    <Icon name="calendar" size={24} />
                  </div>
                  <div className="stat-content-new">
                    <span className="stat-value-new">{totalEvents}</span>
                    <span className="stat-label-new">Total Events</span>
                  </div>
                </Card>
                <Card className="stat-card-new stat-registrations">
                  <div className="stat-icon-new">
                    <Icon name="people" size={24} />
                  </div>
                  <div className="stat-content-new">
                    <span className="stat-value-new">{vendorApplications.length}</span>
                    <span className="stat-label-new">Vendor Applications</span>
                  </div>
                </Card>
                <Card className="stat-card-new stat-wallet">
                  <div className="stat-icon-new">
                    <Icon name="bell" size={24} />
                  </div>
                  <div className="stat-content-new">
                    <span className="stat-value-new">{pendingApprovals}</span>
                    <span className="stat-label-new">Pending Approvals</span>
                  </div>
                </Card>
              </div>

              <div className="quick-actions-new">
                <h3 className="section-title-new">Quick Actions</h3>
                <div className="actions-grid-new">
                  <button className="action-card-new" onClick={() => openCreateModal('bazaar')}>
                    <Icon name="bazaar" size={32} />
                    <span>New Bazaar</span>
                  </button>
                  <button className="action-card-new" onClick={() => openCreateModal('trip')}>
                    <Icon name="trip" size={32} />
                    <span>New Trip</span>
                  </button>
                  <button className="action-card-new" onClick={() => openCreateModal('conference')}>
                    <Icon name="conference" size={32} />
                    <span>New Conference</span>
                  </button>
                  <button className="action-card-new" onClick={() => openCreateModal('gym')}>
                    <Icon name="gym" size={32} />
                    <span>New Gym Session</span>
                  </button>
                </div>
              </div>

              {workshops.filter(w => w.status === 'pending').length > 0 && (
                <section className="dashboard-section-new">
                  <div className="section-header-new">
                    <h2 className="section-title-new">Pending Workshop Approvals</h2>
                  </div>
                  <div className="events-grid-new">
                    {workshops.filter(w => w.status === 'pending').slice(0, 3).map((workshop, i) => (
                      <div key={workshop._id} className="event-card-new" style={{ animationDelay: `${i * 0.05}s` }}>
                        <div className="event-card-header-new">
                          <span className="event-icon">
                            <Icon name="workshop" size={20} />
                          </span>
                          <span className="event-type-tag" style={{ background: getStatusColor(workshop.status) }}>
                            {workshop.status}
                          </span>
                        </div>
                        <h3 className="event-title-new">{workshop.name}</h3>
                        <p className="event-desc-new">{workshop.description || 'No description'}</p>
                        <div className="event-details-new">
                          <div className="event-detail-item">
                            <Icon name="date" size={16} />
                            <span>{formatDate(workshop.startDate)}</span>
                          </div>
                          <div className="event-detail-item">
                            <Icon name="people" size={16} />
                            <span>{workshop.registeredUsers?.length || 0}/{workshop.capacity || 'N/A'}</span>
                          </div>
                        </div>
                        <div className="event-actions-new">
                          <button 
                            className="btn-register"
                            style={{ background: '#10B981', marginRight: '0.5rem' }}
                            onClick={() => handleApprove('workshop', workshop._id)}
                          >
                            Approve
                          </button>
                          <button 
                            className="btn-secondary"
                            onClick={() => handleReject('workshop', workshop._id)}
                          >
                            Reject
                          </button>
                          <button 
                            className="btn-secondary"
                            style={{ marginLeft: '0.5rem' }}
                            onClick={() => handleRequestEdits(workshop)}
                          >
                            Request Edits
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* BAZAARS */}
          {activeTab === 'bazaars' && (
            <div className="events-page-new">
              <div className="section-header-new">
                <h2 className="page-title-new"><Icon name="bazaar" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />Bazaars</h2>
                <button className="btn-primary" onClick={() => openCreateModal('bazaar')}>
                  <Icon name="plus" size={16} style={{ marginRight: 8 }} />
                  Create Bazaar
                </button>
              </div>
              {bazaars.length > 0 ? (
                <div className="events-grid-new">
                  {bazaars.map((bazaar, i) => {
                    const vendors = bazaar.vendors || [];
                    const vendorCount = bazaar.vendorCount || vendors.length || 0;
                    const isExpanded = expandedBazaarVendors[bazaar._id] || false;
                    
                    return (
                      <div key={bazaar._id} className="event-card-new" style={{ animationDelay: `${i * 0.05}s` }}>
                        <div className="event-card-header-new">
                          <span className="event-icon">
                            <Icon name="bazaar" size={20} />
                          </span>
                          <span className="event-type-tag" style={{ background: getStatusColor(bazaar.status || 'active') }}>
                            {bazaar.status || 'active'}
                          </span>
                        </div>
                        <h3 className="event-title-new">{bazaar.name}</h3>
                        <p className="event-desc-new">{bazaar.description || 'No description'}</p>
                        <div className="event-details-new">
                          <div className="event-detail-item">
                            <Icon name="date" size={16} />
                            <span>{formatDate(bazaar.startDate)}</span>
                          </div>
                          <div className="event-detail-item">
                            <Icon name="location" size={16} />
                            <span>{bazaar.location || 'N/A'}</span>
                          </div>
                          <div className="event-detail-item">
                            <Icon name="vendor" size={16} />
                            <span>{vendorCount} Registered Vendor{vendorCount !== 1 ? 's' : ''}</span>
                          </div>
                        </div>
                        
                        {/* Vendor List Section */}
                        {vendorCount > 0 && (
                          <div style={{ marginTop: 12, borderTop: '1px solid #E5E7EB', paddingTop: 12 }}>
                            <button
                              onClick={() => setExpandedBazaarVendors({
                                ...expandedBazaarVendors,
                                [bazaar._id]: !isExpanded
                              })}
                              style={{
                                width: '100%',
                                padding: '8px 12px',
                                background: '#F9FAFB',
                                border: '1px solid #E5E7EB',
                                borderRadius: 6,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                fontSize: 14,
                                fontWeight: 500,
                                color: '#374151'
                              }}
                            >
                              <span>
                                <Icon name="vendor" size={14} style={{ marginRight: 6, verticalAlign: 'middle' }} />
                                View Registered Vendors ({vendorCount})
                              </span>
                              <span>{isExpanded ? '▼' : '▶'}</span>
                            </button>
                            
                            {isExpanded && (
                              <div style={{ marginTop: 12, maxHeight: '300px', overflowY: 'auto' }}>
                                {vendors.length > 0 ? (
                                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                                    {vendors.map((vendor, idx) => {
                                      const companyName = vendor.companyName || vendor.name || 'Unknown Vendor';
                                      return (
                                        <div
                                          key={vendor._id || idx}
                                          style={{
                                            padding: '8px 12px',
                                            background: '#F3F4F6',
                                            borderRadius: 6,
                                            fontSize: 14,
                                            color: '#374151',
                                            fontWeight: 500
                                          }}
                                        >
                                          {companyName}
                                        </div>
                                      );
                                    })}
                                  </div>
                                ) : (
                                  <div style={{ textAlign: 'center', padding: 16, color: '#6B7280', fontSize: 14 }}>
                                    No vendors found
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                        
                        {vendorCount === 0 && (
                          <div style={{ 
                            marginTop: 12, 
                            padding: 12, 
                            background: '#FEF3C7', 
                            borderRadius: 6,
                            fontSize: 13,
                            color: '#92400E',
                            textAlign: 'center'
                          }}>
                            No vendors registered yet
                          </div>
                        )}
                        
                        {/* Edit Button - Only show if start date has not passed */}
                        {(() => {
                          if (!bazaar.startDate) {
                            return null; // Don't show button if no start date
                          }
                          const bazaarStartDate = new Date(bazaar.startDate);
                          const now = new Date();
                          // Can edit only if start date is in the future (has not passed yet)
                          const canEdit = bazaarStartDate > now;
                          
                          return (
                            <div className="event-actions-new" style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #E5E7EB', display: 'flex', gap: 8, flexDirection: 'column' }}>
                              <button 
                                className="btn-primary"
                                onClick={() => {
                                  // Double-check that editing is allowed before opening modal
                                  const bazaarStartDate = new Date(bazaar.startDate);
                                  const now = new Date();
                                  if (bazaarStartDate <= now) {
                                    showToast('Cannot edit bazaar that has already started', 'error');
                                    return;
                                  }
                                  setEditingBazaar(bazaar);
                                  setShowEditBazaarModal(true);
                                }}
                                disabled={!canEdit}
                                style={{
                                  width: '100%',
                                  padding: '10px 16px',
                                  background: canEdit ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' : '#9CA3AF',
                                  color: 'white',
                                  border: 'none',
                                  borderRadius: '8px',
                                  fontWeight: 600,
                                  fontSize: '14px',
                                  cursor: canEdit ? 'pointer' : 'not-allowed',
                                  transition: 'all 0.2s',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: '8px',
                                  opacity: canEdit ? 1 : 0.6
                                }}
                                onMouseEnter={(e) => canEdit && (e.target.style.opacity = '0.9')}
                                onMouseLeave={(e) => canEdit && (e.target.style.opacity = '1')}
                                title={!canEdit ? 'Cannot edit bazaar that has already started' : 'Edit bazaar details'}
                              >
                                <Icon name="edit" size={16} />
                                {canEdit ? 'Edit Bazaar' : 'Bazaar Started'}
                              </button>
                              <button
                                className="btn-secondary"
                                onClick={() => confirmEventArchive('bazaar', bazaar)}
                                disabled={!hasEventEnded(bazaar)}
                                style={{
                                  width: '100%',
                                  padding: '10px 16px',
                                  background: hasEventEnded(bazaar) ? '#2563EB' : '#9CA3AF',
                                  color: 'white',
                                  border: 'none',
                                  borderRadius: '8px',
                                  fontWeight: 600,
                                  fontSize: '14px',
                                  cursor: hasEventEnded(bazaar) ? 'pointer' : 'not-allowed'
                                }}
                                title={!hasEventEnded(bazaar) ? 'You can only archive events that have finished' : 'Move bazaar to archived list'}
                              >
                                Archive Bazaar
                              </button>
                              <button
                                className="btn-secondary"
                                onClick={() => confirmEventDeletion('bazaar', bazaar)}
                                style={{
                                  width: '100%',
                                  padding: '10px 16px',
                                  background: '#EF4444',
                                  color: 'white',
                                  border: 'none',
                                  borderRadius: '8px',
                                  fontWeight: 600,
                                  fontSize: '14px',
                                  cursor: 'pointer'
                                }}
                              >
                                Delete Bazaar
                              </button>
                            </div>
                          );
                        })()}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="empty-state-new full">
                  <Icon name="bazaar" size={48} />
                  <h3>No Bazaars</h3>
                  <p>Create your first bazaar to get started.</p>
                </div>
              )}
            </div>
          )}

          {/* TRIPS */}
          {activeTab === 'trips' && (
            <div className="events-page-new">
              <div className="section-header-new">
                <h2 className="page-title-new"><Icon name="trip" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />Trips</h2>
                <button className="btn-primary" onClick={() => openCreateModal('trip')}>
                  <Icon name="plus" size={16} style={{ marginRight: 8 }} />
                  Create Trip
                </button>
              </div>
              {trips.length > 0 ? (
                <div className="events-grid-new">
                  {trips.map((trip, i) => (
                    <div key={trip._id} className="event-card-new" style={{ animationDelay: `${i * 0.05}s` }}>
                      <div className="event-card-header-new">
                        <span className="event-icon">
                          <Icon name="trip" size={20} />
                        </span>
                        <span className="event-type-tag" style={{ background: getStatusColor(trip.status || 'active') }}>
                          {trip.status || 'active'}
                        </span>
                      </div>
                      <h3 className="event-title-new">{trip.name}</h3>
                      <p className="event-desc-new">{trip.description || 'No description'}</p>
                      <div className="event-details-new">
                        <div className="event-detail-item">
                          <Icon name="date" size={16} />
                          <span>{formatDate(trip.startDate)}</span>
                        </div>
                        <div className="event-detail-item">
                          <Icon name="location" size={16} />
                          <span>{trip.location || 'N/A'}</span>
                        </div>
                        <div className="event-detail-item">
                          <Icon name="money" size={16} />
                          <span>EGP {trip.price || 0}</span>
                        </div>
                        <div className="event-detail-item">
                          <Icon name="people" size={16} />
                          <span>{trip.participants?.length || 0}/{trip.capacity || 'N/A'}</span>
                        </div>
                      </div>
                      
                      {/* Edit Button - Only show if start date has not passed */}
                      {(() => {
                        if (!trip.startDate) {
                          return null; // Don't show button if no start date
                        }
                        const tripStartDate = new Date(trip.startDate);
                        const now = new Date();
                        // Can edit only if start date is in the future (has not passed yet)
                        const canEdit = tripStartDate > now;
                        
                        return (
                        <div className="event-actions-new" style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #E5E7EB', display: 'flex', gap: 8, flexDirection: 'column' }}>
                          <button 
                            className="btn-primary"
                            onClick={() => {
                              // Double-check that editing is allowed before opening modal
                              const tripStartDate = new Date(trip.startDate);
                              const now = new Date();
                              if (tripStartDate <= now) {
                                showToast('Cannot edit trip that has already started', 'error');
                                return;
                              }
                              setEditingTrip(trip);
                              setShowEditTripModal(true);
                            }}
                            disabled={!canEdit}
                            style={{
                              width: '100%',
                              padding: '10px 16px',
                              background: canEdit ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' : '#9CA3AF',
                              color: 'white',
                              border: 'none',
                              borderRadius: '8px',
                              fontWeight: 600,
                              fontSize: '14px',
                              cursor: canEdit ? 'pointer' : 'not-allowed',
                              transition: 'all 0.2s',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '8px',
                              opacity: canEdit ? 1 : 0.6
                            }}
                            onMouseEnter={(e) => canEdit && (e.target.style.opacity = '0.9')}
                            onMouseLeave={(e) => canEdit && (e.target.style.opacity = '1')}
                            title={!canEdit ? 'Cannot edit trip that has already started' : 'Edit trip details'}
                          >
                            <Icon name="edit" size={16} />
                            {canEdit ? 'Edit Trip' : 'Trip Started'}
                          </button>
                          <button
                            className="btn-secondary"
                            onClick={() => confirmEventArchive('trip', trip)}
                            disabled={!hasEventEnded(trip)}
                            style={{
                              width: '100%',
                              padding: '10px 16px',
                              background: hasEventEnded(trip) ? '#2563EB' : '#9CA3AF',
                              color: 'white',
                              border: 'none',
                              borderRadius: '8px',
                              fontWeight: 600,
                              fontSize: '14px',
                              cursor: hasEventEnded(trip) ? 'pointer' : 'not-allowed'
                            }}
                            title={!hasEventEnded(trip) ? 'You can only archive trips that have finished' : 'Move trip to archived list'}
                          >
                            Archive Trip
                          </button>
                          <button
                            className="btn-secondary"
                            onClick={() => confirmEventDeletion('trip', trip)}
                            style={{
                              width: '100%',
                              padding: '10px 16px',
                              background: '#EF4444',
                              color: 'white',
                              border: 'none',
                              borderRadius: '8px',
                              fontWeight: 600,
                              fontSize: '14px',
                              cursor: 'pointer'
                            }}
                          >
                            Delete Trip
                          </button>
                        </div>
                        );
                      })()}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-state-new full">
                  <Icon name="trip" size={48} />
                  <h3>No Trips</h3>
                  <p>Create your first trip to get started.</p>
                </div>
              )}
            </div>
          )}

          {/* WORKSHOPS */}
          {activeTab === 'workshops' && (
            <div className="events-page-new">
              <div className="section-header-new">
                <h2 className="page-title-new"><Icon name="workshop" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />Workshops</h2>
              </div>
              <div className="workshops-tabs-new">
                <button 
                  className={`workshop-tab ${workshopTab === 'all' ? 'active' : ''}`}
                  onClick={() => setWorkshopTab('all')}
                >
                  All ({workshops.length})
                </button>
                <button 
                  className={`workshop-tab ${workshopTab === 'pending' ? 'active' : ''}`}
                  onClick={() => setWorkshopTab('pending')}
                >
                  Pending ({workshops.filter(w => w.status === 'pending').length})
                </button>
                <button 
                  className={`workshop-tab ${workshopTab === 'needing-revision' ? 'active' : ''}`}
                  onClick={() => setWorkshopTab('needing-revision')}
                >
                  Needs Revision ({workshops.filter(w => w.status === 'needs_revision').length})
                </button>
              </div>
              {(() => {
                let filteredWorkshops = workshops;
                if (workshopTab === 'pending') {
                  filteredWorkshops = workshops.filter(w => w.status === 'pending');
                } else if (workshopTab === 'needing-revision') {
                  filteredWorkshops = workshops.filter(w => w.status === 'needs_revision');
                }
                
                return filteredWorkshops.length > 0 ? (
                  <div className="events-grid-new">
                    {filteredWorkshops.map((workshop, i) => (
                      <div key={workshop._id} className="event-card-new" style={{ animationDelay: `${i * 0.05}s` }}>
                        <div className="event-card-header-new">
                          <span className="event-icon">
                            <Icon name="workshop" size={20} />
                          </span>
                          <span className="event-type-tag" style={{ background: getStatusColor(workshop.status) }}>
                            {workshop.status}
                          </span>
                        </div>
                        <h3 className="event-title-new">{workshop.name}</h3>
                        <p className="event-desc-new">{workshop.description || 'No description'}</p>
                        <div className="event-details-new">
                          <div className="event-detail-item">
                            <Icon name="date" size={16} />
                            <span>{formatDate(workshop.startDate)}</span>
                          </div>
                          <div className="event-detail-item">
                            <Icon name="people" size={16} />
                            <span>{workshop.registeredUsers?.length || 0}/{workshop.capacity || 'N/A'}</span>
                          </div>
                          {workshop.professors?.[0] && (
                            <div className="event-detail-item">
                              <Icon name="professor" size={16} />
                              <span>{workshop.professors[0].name || workshop.professors[0].email}</span>
                            </div>
                          )}
                        </div>
                        {(workshop.status === 'pending' || workshop.status === 'needs_revision') && (
                          <div className="event-actions-new">
                            <button 
                              className="btn-register"
                              style={{ background: '#10B981', marginRight: '0.5rem' }}
                              onClick={() => handleApprove('workshop', workshop._id)}
                            >
                              Approve
                            </button>
                            <button 
                              className="btn-secondary"
                              onClick={() => handleReject('workshop', workshop._id)}
                            >
                              Reject
                            </button>
                            {workshop.status === 'pending' && (
                              <button 
                                className="btn-secondary"
                                style={{ marginLeft: '0.5rem' }}
                                onClick={() => handleRequestEdits(workshop)}
                              >
                                Request Edits
                              </button>
                            )}
                          </div>
                        )}
                        <div className="event-actions-new" style={{ marginTop: '0.5rem', display: 'flex', gap: '0.5rem' }}>
                          <button
                            className="btn-secondary"
                            style={{ background: hasEventEnded(workshop) ? '#2563EB' : '#9CA3AF', color: 'white', flex: 1 }}
                            disabled={!hasEventEnded(workshop)}
                            onClick={() => confirmEventArchive('workshop', workshop)}
                            title={!hasEventEnded(workshop) ? 'Only completed workshops can be archived' : 'Archive workshop'}
                          >
                            Archive
                          </button>
                          <button
                            className="btn-secondary"
                            style={{ background: '#EF4444', color: 'white', flex: 1 }}
                            onClick={() => confirmEventDeletion('workshop', workshop)}
                          >
                            Delete
                          </button>
                        </div>
                        {workshop.revisionNotes && (
                          <div style={{ marginTop: '0.5rem', padding: '0.5rem', background: '#FEF3C7', borderRadius: '6px', fontSize: '0.875rem' }}>
                            <strong>Revision Notes:</strong> {workshop.revisionNotes}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state-new full">
                    <Icon name="workshop" size={48} />
                    <h3>No Workshops</h3>
                    <p>No workshops found for this filter.</p>
                  </div>
                );
              })()}
            </div>
          )}

          {/* CONFERENCES */}
          {activeTab === 'conferences' && (
            <div className="events-page-new">
              <div className="section-header-new">
                <h2 className="page-title-new"><Icon name="calendar" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />Conferences</h2>
                <button className="btn-primary" onClick={() => openCreateModal('conference')}>
                  <Icon name="plus" size={16} style={{ marginRight: 8 }} />
                  Create Conference
                </button>
              </div>
              {conferences.length > 0 ? (
                <div className="events-grid-new">
                  {conferences.map((conf, i) => {
                    const locationLabel = getConferenceLocationLabel(conf);
                    const baseLocation =
                      conf.venue && conf.location && conf.location !== 'Other' ? conf.location : null;
                    return (
                    <div key={conf._id} className="event-card-new" style={{ animationDelay: `${i * 0.05}s` }}>
                      <div className="event-card-header-new">
                        <span className="event-icon">
                          <Icon name="calendar" size={20} />
                        </span>
                        <span className="event-type-tag" style={{ background: getStatusColor(conf.status || 'published') }}>
                          {conf.status || 'published'}
                        </span>
                      </div>
                      <h3 className="event-title-new">{conf.name}</h3>
                      <p className="event-desc-new">{conf.description || 'No description'}</p>
                      <div className="event-details-new">
                        <div className="event-detail-item">
                          <Icon name="date" size={16} />
                          <span>{formatDate(conf.startDate)}</span>
                        </div>
                        {locationLabel && (
                          <div className="event-detail-item">
                            <Icon name="location" size={16} />
                            <span>
                              {locationLabel}
                              {baseLocation ? ` • Base: ${baseLocation}` : ''}
                            </span>
                          </div>
                        )}
                        {conf.agenda && (
                          <div className="event-detail-item">
                            <Icon name="info" size={16} />
                            <span>Agenda: {conf.agenda.length > 90 ? `${conf.agenda.slice(0, 90)}...` : conf.agenda}</span>
                          </div>
                        )}
                        {conf.websiteLink && (
                          <div className="event-detail-item">
                            <Icon name="link" size={16} />
                            <a 
                              href={conf.websiteLink} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              style={{ color: '#2563EB' }}
                            >
                              Conference Site
                            </a>
                          </div>
                        )}
                        {conf.requiredBudget !== undefined && conf.requiredBudget !== null && (
                          <div className="event-detail-item">
                            <Icon name="money" size={16} />
                            <span>
                              Budget: EGP {conf.requiredBudget} ({(conf.fundingSource || 'GUC').toUpperCase()})
                            </span>
                          </div>
                        )}
                        {conf.extraResources && (
                          <div className="event-detail-item">
                            <Icon name="info" size={16} />
                            <span>Resources: {conf.extraResources}</span>
                          </div>
                        )}
                      </div>
                      <div className="event-actions-new" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <button 
                          className="btn-primary"
                          onClick={() => {
                            setEditingConference(conf);
                            setShowEditConferenceModal(true);
                          }}
                        >
                          <Icon name="edit" size={16} style={{ marginRight: 6 }} />
                          Edit Details
                        </button>
                        <button
                          className="btn-secondary"
                          style={{ background: hasEventEnded(conf) ? '#2563EB' : '#9CA3AF', color: '#fff' }}
                          disabled={!hasEventEnded(conf)}
                          onClick={() => confirmEventArchive('conference', conf)}
                          title={!hasEventEnded(conf) ? 'Only completed conferences can be archived' : 'Archive conference'}
                        >
                          Archive Conference
                        </button>
                        <button
                          className="btn-secondary"
                          style={{ background: '#EF4444', color: '#fff' }}
                          onClick={() => confirmEventDeletion('conference', conf)}
                        >
                          Delete Conference
                        </button>
                      </div>
                    </div>
                    );
                  })}
                </div>
              ) : (
                <div className="empty-state-new full">
                  <Icon name="calendar" size={48} />
                  <h3>No Conferences</h3>
                  <p>Create your first conference to get started.</p>
                </div>
              )}
            </div>
          )}

          {/* GYM */}
          {activeTab === 'gym' && (
            <GymSessionManagement 
              refreshTrigger={Date.now()} 
              onRefresh={loadData}
            />
          )}

          {/* VENDORS */}
          {activeTab === 'vendors' && (
            <div className="vendors-page-new">
              <h2 className="page-title-new"><Icon name="people" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />Vendor Applications</h2>
              {vendorApplications.length > 0 ? (
                <div className="events-grid-new">
                  {vendorApplications.map((app, i) => (
                    <div key={app._id} className="event-card-new" style={{ animationDelay: `${i * 0.05}s` }}>
                      <div className="event-card-header-new">
                        <span className="event-icon">
                          <Icon name="vendor" size={20} />
                        </span>
                        <span className="event-type-tag" style={{ background: getStatusColor(app.status) }}>
                          {app.status}
                        </span>
                      </div>
                      <h3 className="event-title-new">{app.vendorId?.companyName || app.companyName || 'Vendor'}</h3>
                      <p className="event-desc-new">{app.vendorId?.email || app.email || 'N/A'}</p>
                      <div className="event-details-new">
                        <div className="event-detail-item">
                          <Icon name="bazaar" size={16} />
                          <span>Type: {app.appType || (app.bazaarId ? 'Bazaar' : 'Booth')}</span>
                        </div>
                        {app.bazaarId && (
                          <div className="event-detail-item">
                            <Icon name="info" size={16} />
                            <span>Bazaar: {app.bazaarId?.name || 'N/A'}</span>
                          </div>
                        )}
                        <div className="event-detail-item">
                          <Icon name="date" size={16} />
                          <span>Applied: {formatDate(app.createdAt)}</span>
                        </div>
                        {app.rejectionReason && (
                          <div className="event-detail-item" style={{ color: '#EF4444' }}>
                            <Icon name="error" size={16} />
                            <span>Reason: {app.rejectionReason}</span>
                          </div>
                        )}
                      </div>
                      {app.status === 'pending' && (
                        <div className="event-actions-new">
                          <button 
                            className="btn-register"
                            style={{ background: '#10B981', marginRight: '0.5rem' }}
                            onClick={() => handleApprove(app.appType || (app.bazaarId ? 'bazaar' : 'booth'), app._id)}
                          >
                            Approve
                          </button>
                          <button 
                            className="btn-secondary"
                            onClick={() => handleReject(app.appType || (app.bazaarId ? 'bazaar' : 'booth'), app._id)}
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
                  <Icon name="people" size={48} />
                  <h3>No Applications</h3>
                  <p>No vendor applications to review.</p>
                </div>
              )}
            </div>
          )}

          {/* VENDOR POLLS */}
          {activeTab === 'polls' && (
            <div className="events-page-new">
              <div className="section-header-new">
                <h2 className="page-title-new"><Icon name="vote" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />Vendor Polls</h2>
              </div>
              <EventOfficeVendorPollsView />
            </div>
          )}

          {/* REPORTS */}
          {activeTab === 'reports' && (
            <div className="reports-page-new">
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
                        <Icon name="vote" size={20} />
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
                        <Icon name="money" size={20} />
                      </span>
                      <span className="event-type-tag" style={{ background: '#10B981' }}>
                        Report
                      </span>
                    </div>
                    <h3 className="event-title-new">Sales Report</h3>
                    <p className="event-desc-new">View revenue and payment statistics</p>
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
                        setReportFilters({ kind: '', search: '', dateFrom: '', dateTo: '', sortByRevenue: '' });
                      }}
                    >
                      ← Back to Reports
                    </button>
                  </div>

                  <div className="report-filters" style={{ 
                    background: 'white', 
                    padding: '1.5rem', 
                    borderRadius: '12px', 
                    marginBottom: '1.5rem',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
                  }}>
                    <h3 style={{ marginBottom: '1rem', fontSize: '1.1rem', fontWeight: '600' }}>Filters</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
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
                    </div>
                    <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem' }}>
                      <button 
                        className="btn-primary"
                        onClick={async () => {
                          setReportLoading(true);
                          try {
                            const sessionId = localStorage.getItem('sessionId');
                            if (!sessionId) {
                              showToast('Session expired. Please log in again.', 'error');
                              setTimeout(() => window.location.href = '/auth', 2000);
                              return;
                            }

                            let data;
                            if (reportType === 'attendance') {
                              data = await eventOfficeAPI.getAttendanceReport(reportFilters);
                            } else if (reportType === 'sales') {
                              data = await eventOfficeAPI.getSalesReport(reportFilters);
                            }
                            setReportData(data);
                            showToast('Report generated successfully!', 'success');
                          } catch (error) {
                            console.error('Error fetching report:', error);
                            showToast(error.message || 'Failed to generate report.', 'error');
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
                          setReportFilters({ kind: '', search: '', dateFrom: '', dateTo: '', sortByRevenue: '' });
                          setReportData(null);
                        }}
                      >
                        Clear Filters
                      </button>
                    </div>
                  </div>

                  {reportData && (
                    <div className="report-results">
                      {reportType === 'attendance' && renderAttendanceReport(reportData)}
                      {reportType === 'sales' && renderSalesReport(reportData)}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ARCHIVED EVENTS */}
          {activeTab === 'archived-events' && (
            <div className="events-page-new">
              <div className="section-header-new">
                <h2 className="page-title-new">
                  <Icon name="archive" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />
                  Archived Events
                </h2>
                <span className="stat-badge">{archivedEvents.length} archived</span>
              </div>
              {archivedEvents.length > 0 ? (
                <div className="events-grid-new">
                  {archivedEvents
                    .slice()
                    .sort((a, b) => new Date(b.endDate || b.startDate || 0) - new Date(a.endDate || a.startDate || 0))
                    .map((event, index) => (
                      <div key={`${event._id || event.id}-${index}`} className="event-card-new" style={{ animationDelay: `${index * 0.03}s` }}>
                        <div className="event-card-header-new">
                          <span className="event-icon">
                            <Icon name={event.kind || 'calendar'} size={20} />
                          </span>
                          <span className="event-type-tag" style={{ background: '#6B7280' }}>
                            {event.kind || 'event'}
                          </span>
                        </div>
                        <h3 className="event-title-new">{event.name || 'Untitled Event'}</h3>
                        {event.description && (
                          <p className="event-desc-new">
                            {event.description.length > 120 ? `${event.description.slice(0, 120)}...` : event.description}
                          </p>
                        )}
                        <div className="event-details-new">
                          {event.startDate && (
                            <div className="event-detail-item">
                              <Icon name="date" size={16} />
                              <span>{formatDate(event.startDate)}</span>
                            </div>
                          )}
                          {event.endDate && (
                            <div className="event-detail-item">
                              <Icon name="time" size={16} />
                              <span>Ended {formatDate(event.endDate)}</span>
                            </div>
                          )}
                          {event.location && (
                            <div className="event-detail-item">
                              <Icon name="location" size={16} />
                              <span>{event.location}</span>
                            </div>
                          )}
                        </div>
                        <div className="event-actions-new" style={{ marginTop: 12 }}>
                          <span className="stat-badge" style={{ background: '#E5E7EB', color: '#374151' }}>
                            Archived
                          </span>
                        </div>
                      </div>
                    ))}
                </div>
              ) : (
                <div className="empty-state-new full">
                  <Icon name="archive" size={48} />
                  <h3>No Archived Events</h3>
                  <p>Once events finish, you can archive them here for safekeeping.</p>
                </div>
              )}
            </div>
          )}

          {/* BROWSE EVENTS */}
          {activeTab === 'browse-events' && (
            <AllEventsView 
              headers={getAuthHeaders()}
              API_ROOT={API_ROOT}
              onEventDeleted={(deletedEvent, rawType) => {
                const eventId = (deletedEvent?._id || deletedEvent?.id || '').toString();
                const normalizedType = (rawType || deletedEvent?.kind || '').toLowerCase();
                if (eventId) {
                  removeEventLocally(normalizedType, eventId);
                }
                loadData();
              }}
              onEventArchived={(archivedEvent, rawType) => {
                const eventId = (archivedEvent?._id || archivedEvent?.id || '').toString();
                const normalizedType = (rawType || archivedEvent?.kind || '').toLowerCase();
                if (eventId) {
                  removeEventLocally(normalizedType, eventId);
                }
                addToArchivedEvents(archivedEvent, normalizedType);
                loadData();
              }}
            />
          )}
        </>
      )}

      {/* CREATE MODAL */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => {
          setShowCreateModal(false);
          setFormData({});
        }}
        title={`Create ${createType.charAt(0).toUpperCase() + createType.slice(1)}`}
        size="md"
      >
        <form onSubmit={handleCreate} className="create-form">
          <Input
            label="Name"
            value={formData.name || ''}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder={`Enter ${createType} name`}
            required
          />
          <div className="form-row">
            <Input
              label="Start Date"
              type="datetime-local"
              value={formData.startDate || ''}
              onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
              required
            />
            <Input
              label="End Date"
              type="datetime-local"
              value={formData.endDate || ''}
              onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
              required
            />
          </div>
          <Input
            label="Location"
            value={formData.location || ''}
            onChange={(e) => setFormData({ ...formData, location: e.target.value })}
            placeholder="Enter location"
            required
          />
          {(createType === 'trip' || createType === 'conference' || createType === 'gym') && (
            <div className="form-row">
              <Input
                label="Capacity"
                type="number"
                value={formData.capacity || ''}
                onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
              />
              {createType === 'trip' && (
                <Input
                  label="Price (EGP)"
                  type="number"
                  value={formData.price || ''}
                  onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                />
              )}
            </div>
          )}
          {(createType === 'bazaar' || createType === 'trip' || createType === 'conference') && (
            <Input
              label="Registration Deadline"
              type="datetime-local"
              value={formData.registrationDeadline || ''}
              onChange={(e) => setFormData({ ...formData, registrationDeadline: e.target.value })}
              required
            />
          )}
          {createType === 'gym' && (
            <div className="form-row">
              <Input
                label="Start Time"
                type="time"
                value={formData.startTime || ''}
                onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                required
              />
              <Input
                label="End Time"
                type="time"
                value={formData.endTime || ''}
                onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                required
              />
            </div>
          )}
          <div className="form-group">
            <label className="form-label">{createType === 'conference' ? 'Short Description *' : 'Description'}</label>
            <textarea
              className="form-textarea"
              value={formData.description || ''}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={createType === 'conference' ? 3 : 4}
              required={createType === 'conference'}
            />
          </div>
          {createType === 'conference' && (
            <>
              <div className="form-group">
                <label className="form-label">Full Agenda *</label>
                <textarea
                  className="form-textarea"
                  value={formData.agenda || ''}
                  onChange={(e) => setFormData({ ...formData, agenda: e.target.value })}
                  rows={4}
                  required
                  placeholder="Outline the full conference agenda..."
                />
              </div>
              <Input
                label="Conference Website Link"
                type="url"
                value={formData.websiteLink || ''}
                onChange={(e) => setFormData({ ...formData, websiteLink: e.target.value })}
                placeholder="https://example.com"
              />
              <div className="form-row">
                <Input
                  label="Required Budget (EGP)"
                  type="number"
                  value={formData.requiredBudget || ''}
                  onChange={(e) => setFormData({ ...formData, requiredBudget: e.target.value })}
                  required
                  min="0"
                />
                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label">Funding Source *</label>
                  <select
                    className="form-input"
                    value={formData.fundingSource || 'GUC'}
                    onChange={(e) => setFormData({ ...formData, fundingSource: e.target.value })}
                    required
                  >
                    <option value="GUC">GUC</option>
                    <option value="external">External</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Extra Required Resources</label>
                <textarea
                  className="form-textarea"
                  value={formData.extraResources || ''}
                  onChange={(e) => setFormData({ ...formData, extraResources: e.target.value })}
                  rows={3}
                  placeholder="List any additional resources needed..."
                />
              </div>
            </>
          )}
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowCreateModal(false)}>Cancel</Button>
            <Button type="submit" variant="primary" loading={creating}>Create</Button>
          </Modal.Footer>
        </form>
      </Modal>

      {/* REJECT MODAL */}
      <Modal
        isOpen={showRejectModal}
        onClose={() => {
          setShowRejectModal(false);
          setRejectingItem(null);
          setRejectionReason('');
        }}
        title="Reject Application"
        size="md"
      >
        <div className="form-group">
          <label className="form-label">Rejection Reason *</label>
          <textarea
            className="form-textarea"
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            placeholder="Please provide a reason for rejection..."
            rows={4}
            required
          />
        </div>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => {
            setShowRejectModal(false);
            setRejectingItem(null);
            setRejectionReason('');
          }}>Cancel</Button>
          <Button variant="danger" onClick={proceedWithRejection}>Reject</Button>
        </Modal.Footer>
      </Modal>

      {/* EDIT REQUEST MODAL */}
      <Modal
        isOpen={showEditRequestModal}
        onClose={() => {
          setShowEditRequestModal(false);
          setEditRequestItem(null);
          setRevisionNotes('');
        }}
        title="Request Workshop Edits"
        size="md"
      >
        <div className="form-group">
          <label className="form-label">Revision Notes *</label>
          <textarea
            className="form-textarea"
            value={revisionNotes}
            onChange={(e) => setRevisionNotes(e.target.value)}
            placeholder="Please provide detailed revision notes for the professor..."
            rows={6}
            required
          />
        </div>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => {
            setShowEditRequestModal(false);
            setEditRequestItem(null);
            setRevisionNotes('');
          }}>Cancel</Button>
          <Button variant="primary" onClick={proceedWithEditRequest}>Send Request</Button>
        </Modal.Footer>
      </Modal>

      {/* EDIT BAZAAR MODAL */}
      <Modal
        isOpen={showEditBazaarModal}
        onClose={() => {
          setShowEditBazaarModal(false);
          setEditingBazaar(null);
        }}
        title="Edit Bazaar"
        size="lg"
      >
        {editingBazaar && (
          <EditBazaarForm
            bazaar={editingBazaar}
            onSuccess={() => {
              setShowEditBazaarModal(false);
              setEditingBazaar(null);
              showToast('Bazaar updated successfully!', 'success');
              loadData();
            }}
            onCancel={() => {
              setShowEditBazaarModal(false);
              setEditingBazaar(null);
            }}
          />
        )}
      </Modal>

      {/* EDIT TRIP MODAL */}
      <Modal
        isOpen={showEditTripModal}
        onClose={() => {
          setShowEditTripModal(false);
          setEditingTrip(null);
        }}
        title="Edit Trip"
        size="lg"
      >
        {editingTrip && (
          <EditTripForm
            trip={editingTrip}
            onSuccess={() => {
              setShowEditTripModal(false);
              setEditingTrip(null);
              showToast('Trip updated successfully!', 'success');
              loadData();
            }}
            onCancel={() => {
              setShowEditTripModal(false);
              setEditingTrip(null);
            }}
          />
        )}
      </Modal>

      <Modal
        isOpen={showEditConferenceModal}
        onClose={() => {
          setShowEditConferenceModal(false);
          setEditingConference(null);
        }}
        title="Edit Conference"
        size="lg"
      >
        {editingConference && (
          <EditConferenceForm
            conference={editingConference}
            onSuccess={() => {
              setShowEditConferenceModal(false);
              setEditingConference(null);
              showToast('Conference updated successfully!', 'success');
              loadData();
            }}
            onCancel={() => {
              setShowEditConferenceModal(false);
              setEditingConference(null);
            }}
          />
        )}
      </Modal>

      {/* TOAST */}
      <Toast
        isVisible={toast.isVisible}
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ ...toast, isVisible: false })}
      />
    </DashboardLayout>
  );
};

export default EventOfficeDashboard;
