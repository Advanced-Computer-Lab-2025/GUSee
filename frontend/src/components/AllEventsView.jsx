import React, { useState, useEffect, useMemo } from 'react';
import { adminAPI, eventAPI } from '../services/api';
import BazaarVendorList from './BazaarVendorList';

const AllEventsView = ({ headers, API_ROOT, searchParams = {}, onEventDeleted, onEventArchived }) => {

  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({
    type: '',
    search: '',
    professor: '',
    location: '',
    dateFrom: '',
    dateTo: '',
    sortBy: 'startDate',
    sortOrder: 'asc',
    page: 1,
    limit: 20
  });
  const [pagination, setPagination] = useState({
    total: 0,
    totalPages: 0,
    hasNext: false,
    hasPrev: false
  });

  // Comments/Reviews modal state
  const [reviewsOpen, setReviewsOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [eventReviews, setEventReviews] = useState(null);
  const [reviewsLoading, setReviewsLoading] = useState(false);

  // Check if user is admin or events_office
  const userRole = useMemo(() => {
    try {
      const userData = JSON.parse(localStorage.getItem("userData") || "{}");
      return userData.role;
    } catch (error) {
      return null;
    }
  }, []);

  const isAdmin = userRole === "admin";
  const isEventsOffice = userRole === "event_office";
  const isAdminOrEventsOffice = isAdmin || isEventsOffice;

  const loadEvents = async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (filters.type) params.set('type', filters.type);
      if (filters.search) params.set('search', filters.search);
      if (filters.professor) params.set('professor', filters.professor);
      if (filters.location) params.set('location', filters.location);
      if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
      if (filters.dateTo) params.set('dateTo', filters.dateTo);
      if (filters.sortBy) params.set('sortBy', filters.sortBy);
      if (filters.sortOrder) params.set('sortOrder', filters.sortOrder);

      params.set('page', filters.page);
      params.set('limit', filters.limit);

      // Use appropriate endpoint based on user role
      let endpoint;
      if (userRole === 'event_office') {
        endpoint = '/api/events/filter'; // Events Office endpoint
      } else if (userRole === 'admin') {
        endpoint = '/api/admin/events'; // Admin endpoint
      } else {
        // Student, Staff, TA, Professor should use secure endpoint
        endpoint = '/api/secure/events/filter';
      }
      
      const url = `${API_ROOT}${endpoint}?${params.toString()}`;
      console.log('🔍 Loading events with URL:', url, 'User role:', userRole);
      const res = await fetch(url, { headers, credentials: 'include' });
      
      if (!res.ok) {
        const errorText = await res.text();
        console.error('Error response:', errorText);
        throw new Error(`Failed to load events: ${res.status}`);
      }
      
      const data = await res.json();
      
      // Handle different response formats
      // Events Office endpoint returns { success, events, total, ... }
      // Admin endpoint returns { events, total, totalPages, hasNext, hasPrev, ... }
      const eventsList = data.events || data.results || [];
      const total = data.total || eventsList.length;
      
      setEvents(eventsList);
      setPagination({
        total: total,
        totalPages: data.totalPages || Math.ceil(total / filters.limit),
        hasNext: data.hasNext !== undefined ? data.hasNext : (eventsList.length >= filters.limit),
        hasPrev: data.hasPrev !== undefined ? data.hasPrev : (filters.page > 1)
      });
    } catch (err) {
      console.error('Error loading events:', err);
      setError(err?.message || 'Failed to load events');
      setEvents([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, [filters]);

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value, page: 1 }));
  };

  const handlePageChange = (newPage) => {
    setFilters(prev => ({ ...prev, page: newPage }));
  };

const [deleteDialog, setDeleteDialog] = useState({
  open: false,
  event: null,
  submitting: false,
  error: ''
});

const closeDeleteDialog = () => {
  if (deleteDialog.submitting) return;
  setDeleteDialog({ open: false, event: null, submitting: false, error: '' });
};

const confirmDeleteEvent = (event) => {
  if (!isAdminOrEventsOffice) return;
  setDeleteDialog({ open: true, event, submitting: false, error: '' });
};

const [archiveDialog, setArchiveDialog] = useState({
  open: false,
  event: null,
  submitting: false,
  error: ''
});

const closeArchiveDialog = () => {
  if (archiveDialog.submitting) return;
  setArchiveDialog({ open: false, event: null, submitting: false, error: '' });
};

const confirmArchiveEvent = (event) => {
  if (!isEventsOffice) return;
  if (!hasEventPassed(event)) return;
  setArchiveDialog({ open: true, event, submitting: false, error: '' });
};

const handleDeleteEvent = async () => {
  if (!deleteDialog.event) return;

  const event = deleteDialog.event;
  const eventId = event._id || event.id;
  const rawType = event.kind || event.type || '';
  const normalizedType = rawType.toLowerCase();

  if (!eventId) {
    setDeleteDialog(prev => ({ ...prev, error: 'Missing event identifier.' }));
    return;
  }

  const endpointMap = {
    bazaar: 'bazaars',
    trip: 'trips',
    conference: 'conferences',
    workshop: 'workshops',
    booth: 'booths',
    gymsession: 'gym-sessions',
    'gym-session': 'gym-sessions',
    gym: 'gym-sessions'
  };

  const endpoint = endpointMap[normalizedType];
  if (!endpoint) {
    setDeleteDialog(prev => ({ ...prev, error: 'Unsupported event type.' }));
    return;
  }

  try {
    setDeleteDialog(prev => ({ ...prev, submitting: true, error: '' }));

    const res = await fetch(`${API_ROOT}/api/admin/events/${endpoint}/${eventId}`, {
      method: 'DELETE',
      headers,
      credentials: 'include'
    });

    if (!res.ok) {
      const errorText = await res.text();
      let errorData;
      try {
        errorData = JSON.parse(errorText);
      } catch {
        errorData = { message: errorText || `HTTP ${res.status}` };
      }
      throw new Error(errorData.message || `Failed to delete ${rawType}`);
    }

    await res.json();

    setEvents(prevEvents => prevEvents.filter(evt => {
      const currentId = evt._id || evt.id;
      return String(currentId) !== String(eventId);
    }));

    setPagination(prev => ({
      ...prev,
      total: Math.max(0, prev.total - 1)
    }));

    setError(`${rawType.charAt(0).toUpperCase() + rawType.slice(1)} "${event.name}" deleted successfully!`);
    setTimeout(() => setError(''), 5000);

    if (typeof onEventDeleted === 'function') {
      onEventDeleted(event, rawType);
    }

    closeDeleteDialog();
    loadEvents();
  } catch (err) {
    console.error('💥 DELETE ERROR:', err);
    setDeleteDialog(prev => ({ ...prev, submitting: false, error: err?.message || `Failed to delete ${rawType}` }));
  }
};

const archiveEndpointMap = {
  bazaar: eventAPI.archiveBazaar,
  trip: eventAPI.archiveTrip,
  conference: eventAPI.archiveConference,
  workshop: eventAPI.archiveWorkshop,
  gymsession: eventAPI.archiveGymSession,
  'gym-session': eventAPI.archiveGymSession,
  gym: eventAPI.archiveGymSession
};

const hasEventPassed = (event) => {
  const now = new Date();
  const end = event?.endDate || event?.startDate;
  if (!end) return false;
  return new Date(end) < now;
};

const handleArchiveEvent = async () => {
  if (!archiveDialog.event) return;
  const event = archiveDialog.event;
  const eventId = event._id || event.id;
  const rawType = event.kind || event.type || '';
  const normalizedType = rawType.toLowerCase();

  const handler = archiveEndpointMap[normalizedType];
  if (!handler) {
    setArchiveDialog(prev => ({ ...prev, error: 'Unsupported event type for archiving.' }));
    return;
  }

  if (!eventId) {
    setArchiveDialog(prev => ({ ...prev, error: 'Missing event identifier.' }));
    return;
  }

  try {
    setArchiveDialog(prev => ({ ...prev, submitting: true, error: '' }));
    await handler(eventId);

    setEvents(prevEvents => prevEvents.filter(evt => {
      const currentId = evt._id || evt.id;
      return String(currentId) !== String(eventId);
    }));

    if (typeof onEventDeleted === 'function') {
      onEventDeleted(event, rawType);
    }
    if (typeof onEventArchived === 'function') {
      onEventArchived(event, rawType);
    }

    closeArchiveDialog();
    loadEvents();
  } catch (err) {
    console.error('💥 ARCHIVE ERROR:', err);
    setArchiveDialog(prev => ({ ...prev, submitting: false, error: err?.message || 'Failed to archive event.' }));
  }
};

const getEventTypeColor = (type) => {
    const colors = {
      bazaar: '#4CAF50',
      trip: '#2196F3',
      conference: '#9C27B0',
      workshop: '#FF9800',
      booth: '#9E9E9E'
    };
    return colors[type] || '#666';
  };

  const getStatusColor = (status) => {
    const colors = {
      upcoming: '#2196F3',
      ongoing: '#4CAF50',
      completed: '#607D8B',
      cancelled: '#F44336',
      draft: '#FF9800',
      pending: '#FFC107',
      approved: '#4CAF50',
      rejected: '#F44336',
      needs_revision: '#FF9800',
      published: '#4CAF50'
    };
    return colors[status] || '#666';
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatCurrency = (amount) => {
    if (!amount) return 'N/A';
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  };

  // Fetch event reviews/comments
  const getEventReviews = async (eventType, eventId) => {
    try {
      // Use appropriate endpoint based on user role
      let endpoint;
      if (userRole === 'event_office') {
        endpoint = `/api/events/${eventType}/${eventId}/reviews`; // Events Office endpoint (verifyEventOffice)
      } else if (userRole === 'admin') {
        // Admin can use secure endpoint or admin endpoint - use secure for consistency
        endpoint = `/api/secure/events/${eventType}/${eventId}/reviews`; // Secure endpoint (requireLogin)
      } else {
        // Student, Staff, TA, Professor - use secure endpoint
        endpoint = `/api/secure/events/${eventType}/${eventId}/reviews`; // Secure endpoint (requireLogin)
      }
      
      const url = `${API_ROOT}${endpoint}`;
      console.log('📊 Fetching reviews from:', url, 'User role:', userRole);
      
      const response = await fetch(url, {
        method: "GET",
        headers: headers,
        credentials: "include",
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ Error response:', errorText);
        throw new Error(`Failed to load reviews: ${response.status}`);
      }
      
      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error fetching reviews:', error);
      throw error;
    }
  };

  // Handle view reviews/comments
  const handleViewReviews = async (event) => {
    // Don't show reviews for booths
    if (event.kind === 'booth') {
      setError('Reviews are not available for booths.');
      return;
    }

    setSelectedEvent(event);
    setReviewsOpen(true);
    setEventReviews(null);
    setReviewsLoading(true);
    setError('');

    try {
      // Map event kind to backend event type (handle variations)
      let eventType = event.kind;
      
      // Normalize event type names
      if (eventType === 'gym' || eventType === 'gym-session') {
        eventType = 'gymSession';
      }
      
      // Use _id or id
      const eventId = event._id || event.id;
      
      console.log('📊 Loading reviews for:', { eventType, eventId, eventName: event.name });
      
      const reviews = await getEventReviews(eventType, eventId);
      setEventReviews(reviews);
    } catch (error) {
      console.error('Failed to load reviews:', error);
      const errorMessage = error.message || 'Failed to load reviews';
      setError(`Failed to load reviews: ${errorMessage}`);
      setEventReviews(null);
    } finally {
      setReviewsLoading(false);
    }
  };

  // Delete a standalone comment (Admin only)
  const handleDeleteComment = async (commentId) => {
    if (!selectedEvent || !isAdmin) return;
    
    if (!confirm('Are you sure you want to delete this comment?')) return;

    try {
      await adminAPI.deleteComment(selectedEvent.kind, selectedEvent._id, commentId);
      alert('Comment deleted successfully!');
      
      // Refresh reviews
      const reviews = await getEventReviews(selectedEvent.kind, selectedEvent._id);
      setEventReviews(reviews);
      
      // Refresh events list
      loadEvents();
    } catch (error) {
      alert(error.message || 'Failed to delete comment');
    }
  };

  // Delete comment from a rating (Admin only)
  const handleDeleteRatingComment = async (ratingId) => {
    if (!selectedEvent || !isAdmin) return;
    
    if (!confirm('Are you sure you want to delete this comment from the rating?')) return;

    try {
      await adminAPI.deleteRatingComment(selectedEvent.kind, selectedEvent._id, ratingId);
      alert('Comment removed from rating successfully!');
      
      // Refresh reviews
      const reviews = await getEventReviews(selectedEvent.kind, selectedEvent._id);
      setEventReviews(reviews);
      
      // Refresh events list
      loadEvents();
    } catch (error) {
      alert(error.message || 'Failed to delete comment from rating');
    }
  };

  // Rating Stars Component
  const RatingStars = ({ rating, size = 20 }) => {
    return (
      <div style={{ display: 'flex', gap: 2 }}>
        {[1, 2, 3, 4, 5].map((star) => (
          <span
            key={star}
            style={{
              fontSize: `${size}px`,
              color: star <= rating ? '#FFD700' : '#E5E7EB',
            }}
          >
            ★
          </span>
        ))}
      </div>
    );
  };

  // Modal Component
  const Modal = ({ open, onClose, children, size = "md" }) => {
    if (!open) return null;
    
    const sizes = {
      sm: "min(400px, 92vw)",
      md: "min(520px, 92vw)",
      lg: "min(800px, 92vw)",
      xl: "min(1000px, 92vw)"
    };

    return (
      <div 
        style={{
          position: "fixed", 
          inset: 0, 
          background: "rgba(0,0,0,0.5)",
          display: "grid", 
          placeItems: "center", 
          zIndex: 1000,
          padding: 16,
          backdropFilter: "blur(4px)"
        }}
        onClick={onClose}
      >
        <div 
          style={{
            background: "#fff", 
            borderRadius: 16, 
            width: sizes[size],
            padding: 24, 
            boxShadow: "0 20px 60px rgba(0,0,0,0.2)",
            maxHeight: "90vh",
            overflow: "auto",
            position: "relative"
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={onClose}
            style={{
              position: "absolute",
              top: 16,
              right: 16,
              width: 32,
              height: 32,
              borderRadius: "50%",
              border: "none",
              background: "#F3F4F6",
              color: "#6B7280",
              fontSize: 20,
              fontWeight: "bold",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transition: "all 0.2s",
              zIndex: 10
            }}
            onMouseEnter={(e) => {
              e.target.style.background = "#E5E7EB";
              e.target.style.color = "#374151";
            }}
            onMouseLeave={(e) => {
              e.target.style.background = "#F3F4F6";
              e.target.style.color = "#6B7280";
            }}
            aria-label="Close modal"
          >
            ×
          </button>
          {children}
        </div>
      </div>
    );
  };

  const renderEventDetails = (event) => {
    switch (event.kind) {
      case 'bazaar':
        return (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
              <span style={{ color: '#666' }}>Registration Deadline:</span>
              <span style={{ fontWeight: 500 }}>{formatDate(event.registrationDeadline)}</span>
            </div>
            {event.vendorCount > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
                <span style={{ color: '#666' }}>Registered Vendors:</span>
                <span style={{ fontWeight: 500 }}>{event.vendorCount}</span>
              </div>
            )}
          </>
        );
      
      case 'trip':
        return (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
              <span style={{ color: '#666' }}>Price:</span>
              <span style={{ fontWeight: 500 }}>{formatCurrency(event.price)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
              <span style={{ color: '#666' }}>Capacity:</span>
              <span style={{ fontWeight: 500 }}>{event.capacity} people</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
              <span style={{ color: '#666' }}>Registration Deadline:</span>
              <span style={{ fontWeight: 500 }}>{formatDate(event.registrationDeadline)}</span>
            </div>
          </>
        );
      
      case 'conference':
        return (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
              <span style={{ color: '#666' }}>Budget:</span>
              <span style={{ fontWeight: 500 }}>{formatCurrency(event.requiredBudget)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
              <span style={{ color: '#666' }}>Funding:</span>
              <span style={{ fontWeight: 500, textTransform: 'capitalize' }}>{event.fundingSource}</span>
            </div>
            {event.capacity && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
                <span style={{ color: '#666' }}>Capacity:</span>
                <span style={{ fontWeight: 500 }}>{event.capacity} people</span>
              </div>
            )}
            {event.registrationDeadline && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
                <span style={{ color: '#666' }}>Registration Deadline:</span>
                <span style={{ fontWeight: 500 }}>{formatDate(event.registrationDeadline)}</span>
              </div>
            )}
          </>
        );
      
      case 'workshop':
        return (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
              <span style={{ color: '#666' }}>Professor:</span>
              <span style={{ fontWeight: 500 }}>{event.professor || 'N/A'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
              <span style={{ color: '#666' }}>Faculty:</span>
              <span style={{ fontWeight: 500 }}>{event.faculty || 'N/A'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
              <span style={{ color: '#666' }}>Budget:</span>
              <span style={{ fontWeight: 500 }}>{formatCurrency(event.requiredBudget)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
              <span style={{ color: '#666' }}>Funding:</span>
              <span style={{ fontWeight: 500, textTransform: 'capitalize' }}>{event.fundingSource}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
              <span style={{ color: '#666' }}>Capacity:</span>
              <span style={{ fontWeight: 500 }}>{event.capacity} people</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
              <span style={{ color: '#666' }}>Registration Deadline:</span>
              <span style={{ fontWeight: 500 }}>{formatDate(event.registrationDeadline)}</span>
            </div>
          </>
        );
      
      case 'booth':
        return (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
              <span style={{ color: '#666' }}>Vendor:</span>
              <span style={{ fontWeight: 500 }}>{event.vendor || 'N/A'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
              <span style={{ color: '#666' }}>Booth Size:</span>
              <span style={{ fontWeight: 500 }}>{event.boothSize || 'N/A'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
              <span style={{ color: '#666' }}>Duration:</span>
              <span style={{ fontWeight: 500 }}>{event.durationWeeks || 'N/A'} week(s)</span>
            </div>
            {event.attendees && event.attendees.length > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
                <span style={{ color: '#666' }}>Attendees:</span>
                <span style={{ fontWeight: 500 }}>{event.attendees.length}</span>
              </div>
            )}
          </>
        );
      
      default:
        return null;
    }
  };

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>All Events ({pagination.total})</h2>
        <button 
          onClick={loadEvents}
          disabled={loading}
          style={{ 
            padding: '8px 16px', 
            borderRadius: 6, 
            border: '1px solid #ddd',
            background: '#fff',
            cursor: loading ? 'not-allowed' : 'pointer'
          }}
        >
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {/* Filters - Simplified */}
      <div style={{ 
        display: 'grid', 
        gap: 12,
        padding: 16,
        border: '1px solid #eee',
        borderRadius: 8,
        background: '#fafafa'
      }}>
        {/* First Row: Search and Filter Fields */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr 1fr 1fr auto', gap: 12, alignItems: 'end' }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, marginBottom: 4, fontWeight: 600 }}>Event Name</label>
            <input
              type="text"
              placeholder="Search by name..."
              value={filters.search}
              onChange={(e) => handleFilterChange('search', e.target.value)}
              style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid #ddd' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, marginBottom: 4, fontWeight: 600 }}>Type</label>
            <select
              value={filters.type}
              onChange={(e) => handleFilterChange('type', e.target.value)}
              style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid #ddd' }}
            >
              <option value="">All Types</option>
              <option value="bazaar">Bazaar</option>
              <option value="trip">Trip</option>
              <option value="conference">Conference</option>
              <option value="workshop">Workshop</option>
              <option value="booth">Booth</option>
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, marginBottom: 4, fontWeight: 600 }}>Professor</label>
            <input
              type="text"
              placeholder="Professor name..."
              value={filters.professor}
              onChange={(e) => handleFilterChange('professor', e.target.value)}
              style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid #ddd' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, marginBottom: 4, fontWeight: 600 }}>Location</label>
            <input
              type="text"
              placeholder="Location..."
              value={filters.location}
              onChange={(e) => handleFilterChange('location', e.target.value)}
              style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid #ddd' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, marginBottom: 4, fontWeight: 600 }}>Date From</label>
            <input
              type="date"
              value={filters.dateFrom}
              onChange={(e) => handleFilterChange('dateFrom', e.target.value)}
              style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid #ddd' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, marginBottom: 4, fontWeight: 600 }}>Date To</label>
            <input
              type="date"
              value={filters.dateTo}
              onChange={(e) => handleFilterChange('dateTo', e.target.value)}
              style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid #ddd' }}
            />
          </div>

          <div>
            <button
              onClick={() => setFilters({ 
                type: '', 
                search: '', 
                professor: '',
                location: '',
                dateFrom: '',
                dateTo: '',
                sortBy: 'startDate',
                sortOrder: 'asc',
                page: 1, 
                limit: 20 
              })}
              style={{ 
                padding: '8px 16px', 
                borderRadius: 6, 
                border: '1px solid #ddd',
                background: '#fff',
                cursor: 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              Clear
            </button>
          </div>
        </div>

        {/* Second Row: Sort Controls */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 12, alignItems: 'end' }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, marginBottom: 4, fontWeight: 600 }}>Sort By</label>
            <select
              value={filters.sortBy}
              onChange={(e) => handleFilterChange('sortBy', e.target.value)}
              style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid #ddd' }}
            >
              <option value="startDate">Start Date</option>
              <option value="name">Event Name</option>
              <option value="createdAt">Created Date</option>
              <option value="averageRating">Rating</option>
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, marginBottom: 4, fontWeight: 600 }}>Sort Order</label>
            <select
              value={filters.sortOrder}
              onChange={(e) => handleFilterChange('sortOrder', e.target.value)}
              style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid #ddd' }}
            >
              <option value="asc">Ascending ↑</option>
              <option value="desc">Descending ↓</option>
            </select>
          </div>

          <div style={{ fontSize: 12, color: '#666', padding: '8px 0' }}>
            {filters.sortBy === 'startDate' && filters.sortOrder === 'asc' && 'Earliest first'}
            {filters.sortBy === 'startDate' && filters.sortOrder === 'desc' && 'Latest first'}
            {filters.sortBy === 'name' && filters.sortOrder === 'asc' && 'A-Z'}
            {filters.sortBy === 'name' && filters.sortOrder === 'desc' && 'Z-A'}
            {filters.sortBy === 'createdAt' && filters.sortOrder === 'asc' && 'Oldest first'}
            {filters.sortBy === 'createdAt' && filters.sortOrder === 'desc' && 'Newest first'}
            {filters.sortBy === 'averageRating' && filters.sortOrder === 'asc' && 'Lowest rated first'}
            {filters.sortBy === 'averageRating' && filters.sortOrder === 'desc' && 'Highest rated first'}
          </div>
        </div>
      </div>

      {error && (
        <div style={{
          color: '#b00020',
          padding: '12px',
          borderRadius: '8px',
          background: '#fff0f0',
          border: '1px solid #b00020'
        }}>
          {error}
        </div>
      )}

      {loading && (
        <div style={{ textAlign: 'center', padding: 20, color: '#666' }}>
          Loading events...
        </div>
      )}

      {/* Events Grid */}
      {!loading && events.length === 0 && (
        <div style={{ 
          textAlign: 'center', 
          padding: 40, 
          color: '#666',
          border: '2px dashed #ddd',
          borderRadius: 8
        }}>
          No events found matching your criteria.
        </div>
      )}

            {!loading && events.length > 0 && (
        <>
          <div style={{ 
            display: 'grid', 
            gap: 12,
            gridTemplateColumns: 'repeat(auto-fill, minmax(400px, 1fr))'
          }}>
            {events.map(event => (
              <div 
                key={event._id || event.id}  // ✅ Use either _id or id
                style={{
                  border: '1px solid #e0e0e0',
                  borderRadius: 8,
                  padding: 16,
                  background: '#fff',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                  <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600, flex: 1 }}>{event.name}</h3>
                  <span 
                    style={{
                      padding: '4px 8px',
                      borderRadius: 12,
                      fontSize: 12,
                      fontWeight: 600,
                      background: getEventTypeColor(event.kind),
                      color: 'white',
                      textTransform: 'capitalize',
                      marginLeft: 8
                    }}
                  >
                    {event.kind}
                  </span>
                </div>

                {event.description && (
                  <p style={{ 
                    margin: '8px 0', 
                    color: '#666', 
                    fontSize: 14,
                    display: '-webkit-box',
                    WebkitLineClamp: 3,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden'
                  }}>
                    {event.description}
                  </p>
                )}

                <div style={{ display: 'grid', gap: 6, marginTop: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
                    <span style={{ color: '#666' }}>Dates:</span>
                    <span style={{ fontWeight: 500, textAlign: 'right' }}>
                      {formatDate(event.startDate)} 
                      {event.endDate && ` - ${formatDate(event.endDate)}`}
                    </span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
                    <span style={{ color: '#666' }}>Location:</span>
                    <span style={{ fontWeight: 500 }}>
                      {event.location || event.destination || event.venue || 'N/A'}
                    </span>
                  </div>

                  {/* Event-specific details */}
                  {renderEventDetails(event)}

                  {/* Vendor List for Bazaars */}
                  {event.kind === 'bazaar' && event.vendors && (
                    <div style={{ marginTop: 12 }}>
                      <BazaarVendorList 
                        vendors={event.vendors} 
                        vendorCount={event.vendorCount || event.vendors.length}
                      />
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 14 }}>
                    <span style={{ color: '#666' }}>Status:</span>
                    <span 
                      style={{
                        padding: '4px 8px',
                        borderRadius: 8,
                        fontSize: 12,
                        fontWeight: 600,
                        background: getStatusColor(event.status),
                        color: 'white',
                        textTransform: 'capitalize'
                      }}
                    >
                      {event.status?.replace('_', ' ') || 'Unknown'}
                    </span>
                  </div>
                </div>

                {/* Ratings and Comments Section - Always show for admin and events_office (exclude booths) */}
                {isAdminOrEventsOffice && event.kind !== 'booth' && (
                  <div style={{ 
                    marginTop: 12,
                    padding: 12,
                    background: '#F9FAFB',
                    borderRadius: 8,
                    border: '1px solid #E5E7EB'
                  }}>
                    {/* Ratings Summary */}
                    {(event.totalRatings || 0) > 0 ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                        <RatingStars rating={event.averageRating || 0} size={14} />
                        <span style={{ fontSize: 13, color: '#6B7280', fontWeight: 500 }}>
                          {event.averageRating?.toFixed(1) || '0'} ({event.totalRatings} {event.totalRatings === 1 ? 'rating' : 'ratings'})
                        </span>
                      </div>
                    ) : (
                      <div style={{ fontSize: 13, color: '#9CA3AF', marginBottom: 8 }}>
                        <RatingStars rating={0} size={14} />
                        <span style={{ marginLeft: 8 }}>No ratings yet</span>
                      </div>
                    )}
                    
                    {/* Comments Summary */}
                    {(event.totalComments || 0) > 0 ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#6B7280', marginBottom: 8 }}>
                        <span>💬</span>
                        <span style={{ fontWeight: 500 }}>{event.totalComments} {event.totalComments === 1 ? 'comment' : 'comments'}</span>
                      </div>
                    ) : (
                      <div style={{ fontSize: 13, color: '#9CA3AF', marginBottom: 8 }}>
                        <span>💬</span>
                        <span style={{ marginLeft: 6 }}>No comments yet</span>
                      </div>
                    )}
                    
                    {/* View All Reviews & Comments Button - Always visible */}
                    <button
                      onClick={() => handleViewReviews(event)}
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: 6,
                        border: '2px solid #667eea',
                        background: '#EFF6FF',
                        color: '#667eea',
                        fontSize: 14,
                        fontWeight: 600,
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                        marginTop: 8
                      }}
                      onMouseEnter={(e) => {
                        e.target.style.background = '#DBEAFE';
                        e.target.style.borderColor = '#3B82F6';
                        e.target.style.transform = 'translateY(-1px)';
                        e.target.style.boxShadow = '0 2px 4px rgba(59, 130, 246, 0.2)';
                      }}
                      onMouseLeave={(e) => {
                        e.target.style.background = '#EFF6FF';
                        e.target.style.borderColor = '#667eea';
                        e.target.style.transform = 'translateY(0)';
                        e.target.style.boxShadow = 'none';
                      }}
                    >
                      📊 View All Ratings & Comments
                    </button>
                  </div>
                )}

                <div style={{ 
                  marginTop: 12, 
                  paddingTop: 12, 
                  borderTop: '1px solid #f0f0f0',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}>
                  <div style={{ fontSize: 12, color: '#999' }}>
                    Created: {formatDate(event.createdAt)}
                    {event.updatedAt && ` • Updated: ${formatDate(event.updatedAt)}`}
                  </div>
                  
                 {/* Delete Button - Bottom Right Corner - Hide for booths */}
                 <div style={{ display: 'flex', gap: 8 }}>
                   {isEventsOffice && event.kind !== 'booth' && (
                     <button
                       onClick={() => confirmArchiveEvent(event)}
                       disabled={!hasEventPassed(event) || archiveDialog.submitting}
                       style={{
                         padding: '6px 12px',
                         borderRadius: 6,
                         border: '1px solid #2563EB',
                         background: hasEventPassed(event) ? '#2563EB' : '#CBD5F5',
                         color: '#fff',
                         fontSize: 12,
                         fontWeight: 600,
                         cursor: hasEventPassed(event) && !archiveDialog.submitting ? 'pointer' : 'not-allowed',
                         opacity: archiveDialog.submitting ? 0.6 : 1
                       }}
                     >
                       Archive
                     </button>
                   )}
                   {isAdminOrEventsOffice && event.kind !== 'booth' && (
                     <button
                       onClick={() => confirmDeleteEvent(event)}
                       disabled={deleteDialog.submitting}
                       style={{
                         padding: '6px 12px',
                         borderRadius: 6,
                         border: '1px solid #d32f2f',
                         background: '#fff',
                         color: '#d32f2f',
                         fontSize: 12,
                         fontWeight: 600,
                         cursor: deleteDialog.submitting ? 'not-allowed' : 'pointer',
                         opacity: deleteDialog.submitting ? 0.6 : 1
                       }}
                     >
                       Delete
                     </button>
                   )}
                 </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination - MOVED OUTSIDE the events grid */}
          {pagination.totalPages > 1 && (
            <div style={{ 
              display: 'flex', 
              justifyContent: 'center', 
              alignItems: 'center', 
              gap: 16,
              marginTop: 20,
              padding: 16
            }}>
              <button
                onClick={() => handlePageChange(filters.page - 1)}
                disabled={!pagination.hasPrev || filters.page === 1}
                style={{ 
                  padding: '8px 16px',
                  borderRadius: 6,
                  border: '1px solid #ddd',
                  background: '#fff',
                  cursor: pagination.hasPrev ? 'pointer' : 'not-allowed',
                  opacity: pagination.hasPrev ? 1 : 0.5
                }}
              >
                Previous
              </button>

              <span style={{ fontSize: 14, color: '#666' }}>
                Page {filters.page} of {pagination.totalPages}
              </span>

              <button
                onClick={() => handlePageChange(filters.page + 1)}
                disabled={!pagination.hasNext}
                style={{ 
                  padding: '8px 16px',
                  borderRadius: 6,
                  border: '1px solid #ddd',
                  background: '#fff',
                  cursor: pagination.hasNext ? 'pointer' : 'not-allowed',
                  opacity: pagination.hasNext ? 1 : 0.5
                }}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}

      {/* Reviews & Comments Modal */}
      <Modal open={reviewsOpen} onClose={() => setReviewsOpen(false)} size="lg">
        <div style={{ paddingBottom: 16 }}>
          <h3 style={{ margin: "0 0 8px 0", fontSize: 24, fontWeight: "700", color: "#111827" }}>
            Reviews & Comments for {selectedEvent?.name}
          </h3>
          
          {reviewsLoading ? (
            <div style={{ textAlign: "center", padding: 40 }}>
              <div style={{ 
                width: 32, 
                height: 32, 
                border: "3px solid #F3F4F6", 
                borderTop: "3px solid #667eea", 
                borderRadius: "50%", 
                animation: "spin 1s linear infinite",
                margin: "0 auto 16px auto"
              }}></div>
              Loading reviews...
            </div>
          ) : eventReviews ? (
            <div style={{ marginTop: 24 }}>
              {/* Overall Rating */}
              {eventReviews.event?.averageRating > 0 && (
                <div style={{
                  background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                  padding: 24,
                  borderRadius: 16,
                  marginBottom: 24,
                  textAlign: "center",
                  color: "#fff"
                }}>
                  <div style={{ fontSize: 56, fontWeight: "800", marginBottom: 8 }}>
                    {eventReviews.event.averageRating.toFixed(1)}
                  </div>
                  <div style={{ marginBottom: 8 }}>
                    <RatingStars rating={eventReviews.event.averageRating} size={28} />
                  </div>
                  <div style={{ fontSize: 14, opacity: 0.9 }}>
                    Based on {eventReviews.event.totalRatings} {eventReviews.event.totalRatings === 1 ? 'rating' : 'ratings'}
                  </div>
                </div>
              )}

              {/* Ratings List */}
              <div style={{ marginBottom: 32 }}>
                <h4 style={{ margin: "0 0 16px 0", fontSize: 16, fontWeight: "700", color: "#374151" }}>
                  Ratings with Reviews ({eventReviews.ratings?.length || 0})
                </h4>
                <div style={{ maxHeight: 300, overflow: "auto" }}>
                  {eventReviews.ratings && eventReviews.ratings.length > 0 ? (
                    <div style={{ display: "grid", gap: 12 }}>
                      {eventReviews.ratings.map((review, index) => (
                        <div key={index} style={{
                          padding: 16,
                          background: "#F9FAFB",
                          border: "1px solid #E5E7EB",
                          borderRadius: 12
                        }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                            <div style={{ flex: 1 }}>
                              <div style={{ fontWeight: "600", color: "#111827", fontSize: 14 }}>
                                {review.userName || `User ${review.userId?.substring(0, 8)}...`}
                              </div>
                              <div style={{ fontSize: 12, color: "#6B7280", marginTop: 2 }}>
                                {new Date(review.createdAt).toLocaleDateString('en-US', { 
                                  year: 'numeric', 
                                  month: 'short', 
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </div>
                            </div>
                            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                              <RatingStars rating={review.rating} size={16} />
                              {isAdmin && review.comment && (
                                <button
                                  onClick={() => handleDeleteRatingComment(review._id)}
                                  style={{
                                    padding: "4px 8px",
                                    borderRadius: 6,
                                    border: "1px solid #FCA5A5",
                                    background: "#FEE2E2",
                                    color: "#DC2626",
                                    fontSize: 12,
                                    fontWeight: 500,
                                    cursor: "pointer",
                                    transition: "all 0.2s"
                                  }}
                                  onMouseEnter={(e) => {
                                    e.target.style.background = "#FECACA";
                                    e.target.style.borderColor = "#F87171";
                                  }}
                                  onMouseLeave={(e) => {
                                    e.target.style.background = "#FEE2E2";
                                    e.target.style.borderColor = "#FCA5A5";
                                  }}
                                  title="Delete comment (Admin only)"
                                >
                                  🗑️
                                </button>
                              )}
                            </div>
                          </div>
                          {review.comment && (
                            <div style={{ 
                              color: "#374151", 
                              fontSize: 14, 
                              lineHeight: 1.6, 
                              marginTop: 8,
                              padding: 12,
                              background: "#fff",
                              borderRadius: 8,
                              border: "1px solid #E5E7EB"
                            }}>
                              "{review.comment}"
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ 
                      textAlign: "center", 
                      padding: 40, 
                      color: "#9CA3AF",
                      background: "#F9FAFB",
                      borderRadius: 12
                    }}>
                      <div style={{ fontSize: 40, marginBottom: 12 }}>⭐</div>
                      <div>No ratings yet.</div>
                    </div>
                  )}
                </div>
              </div>

              {/* Comments List */}
              <div>
                <h4 style={{ margin: "0 0 16px 0", fontSize: 16, fontWeight: "700", color: "#374151" }}>
                  Comments ({eventReviews.comments?.length || 0})
                </h4>
                <div style={{ maxHeight: 300, overflow: "auto" }}>
                  {eventReviews.comments && eventReviews.comments.length > 0 ? (
                    <div style={{ display: "grid", gap: 12 }}>
                      {eventReviews.comments.map((commentItem, index) => (
                        <div key={index} style={{
                          padding: 16,
                          background: "#EFF6FF",
                          border: "1px solid #DBEAFE",
                          borderRadius: 12
                        }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                            <div style={{ flex: 1 }}>
                              <div style={{ fontWeight: "600", color: "#1E40AF", fontSize: 14 }}>
                                💬 {commentItem.userName || `User ${commentItem.userId?.substring(0, 8)}...`}
                              </div>
                              <div style={{ fontSize: 12, color: "#60A5FA", marginTop: 2 }}>
                                {new Date(commentItem.createdAt).toLocaleDateString('en-US', { 
                                  year: 'numeric', 
                                  month: 'short', 
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </div>
                            </div>
                            {isAdmin && (
                              <button
                                onClick={() => handleDeleteComment(commentItem._id)}
                                style={{
                                  padding: "4px 8px",
                                  borderRadius: 6,
                                  border: "1px solid #FCA5A5",
                                  background: "#FEE2E2",
                                  color: "#DC2626",
                                  fontSize: 12,
                                  fontWeight: 500,
                                  cursor: "pointer",
                                  transition: "all 0.2s"
                                }}
                                onMouseEnter={(e) => {
                                  e.target.style.background = "#FECACA";
                                  e.target.style.borderColor = "#F87171";
                                }}
                                onMouseLeave={(e) => {
                                  e.target.style.background = "#FEE2E2";
                                  e.target.style.borderColor = "#FCA5A5";
                                }}
                                title="Delete comment (Admin only)"
                              >
                                🗑️
                              </button>
                            )}
                          </div>
                          <div style={{ 
                            color: "#1E3A8A", 
                            fontSize: 14, 
                            lineHeight: 1.6,
                            padding: 12,
                            background: "#fff",
                            borderRadius: 8,
                            border: "1px solid #DBEAFE"
                          }}>
                            {commentItem.comment}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ 
                      textAlign: "center", 
                      padding: 40, 
                      color: "#9CA3AF",
                      background: "#F9FAFB",
                      borderRadius: 12
                    }}>
                      <div style={{ fontSize: 40, marginBottom: 12 }}>💬</div>
                      <div>No comments yet.</div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div style={{ textAlign: "center", padding: 40, color: "#9CA3AF" }}>
              No reviews available for this event.
            </div>
          )}
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal open={deleteDialog.open} onClose={closeDeleteDialog} size="sm">
        <div style={{ paddingBottom: 8 }}>
          <h3 style={{ marginTop: 0 }}>Delete Event</h3>
          <p style={{ color: '#4B5563', lineHeight: 1.5 }}>
            Are you sure you want to delete{' '}
            <strong>{deleteDialog.event?.name}</strong>? This action cannot be undone
            and will remove the event from all listings.
          </p>
          {deleteDialog.error && (
            <div style={{
              marginTop: 8,
              padding: 10,
              borderRadius: 8,
              background: '#FEE2E2',
              color: '#B91C1C'
            }}>
              {deleteDialog.error}
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
            <button
              onClick={closeDeleteDialog}
              disabled={deleteDialog.submitting}
              style={{
                padding: '8px 14px',
                borderRadius: 6,
                border: '1px solid #D1D5DB',
                background: '#fff',
                cursor: deleteDialog.submitting ? 'not-allowed' : 'pointer'
              }}
            >
              Cancel
            </button>
            <button
              onClick={handleDeleteEvent}
              disabled={deleteDialog.submitting}
              style={{
                padding: '8px 14px',
                borderRadius: 6,
                border: 'none',
                background: '#DC2626',
                color: '#fff',
                fontWeight: 600,
                cursor: deleteDialog.submitting ? 'not-allowed' : 'pointer'
              }}
            >
              {deleteDialog.submitting ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Archive Confirmation Modal */}
      <Modal open={archiveDialog.open} onClose={closeArchiveDialog} size="sm">
        <div style={{ paddingBottom: 8 }}>
          <h3 style={{ marginTop: 0 }}>Archive Event</h3>
          <p style={{ color: '#4B5563', lineHeight: 1.5 }}>
            Archive <strong>{archiveDialog.event?.name}</strong>? This moves the event out of all live lists
            and into the archived section (Events Office only). You can still view it later under Archived Events.
          </p>
          {!hasEventPassed(archiveDialog.event) && (
            <div style={{ padding: 10, borderRadius: 8, background: '#FEF3C7', color: '#92400E', marginTop: 8 }}>
              Only events that have already ended can be archived.
            </div>
          )}
          {archiveDialog.error && (
            <div style={{
              marginTop: 8,
              padding: 10,
              borderRadius: 8,
              background: '#FEE2E2',
              color: '#B91C1C'
            }}>
              {archiveDialog.error}
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
            <button
              onClick={closeArchiveDialog}
              disabled={archiveDialog.submitting}
              style={{
                padding: '8px 14px',
                borderRadius: 6,
                border: '1px solid #D1D5DB',
                background: '#fff',
                cursor: archiveDialog.submitting ? 'not-allowed' : 'pointer'
              }}
            >
              Cancel
            </button>
            <button
              onClick={handleArchiveEvent}
              disabled={!hasEventPassed(archiveDialog.event) || archiveDialog.submitting}
              style={{
                padding: '8px 14px',
                borderRadius: 6,
                border: 'none',
                background: '#2563EB',
                color: '#fff',
                fontWeight: 600,
                cursor: !hasEventPassed(archiveDialog.event) || archiveDialog.submitting ? 'not-allowed' : 'pointer'
              }}
            >
              {archiveDialog.submitting ? 'Archiving...' : 'Archive'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default AllEventsView;