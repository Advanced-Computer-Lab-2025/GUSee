import React, { useState, useEffect } from 'react';

const EventSearch = () => {
  const [name, setName] = useState('');
  const [professor, setProfessor] = useState('');
  const [eventType, setEventType] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateRange, setDateRange] = useState('all');
  const [specificDate, setSpecificDate] = useState('');
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const limit = 12;

  const eventTypes = [
    { value: 'all', label: 'All Types' },
    { value: 'bazaar', label: 'Bazaars' },
    { value: 'trip', label: 'Trips' },
    { value: 'workshop', label: 'Workshops' },
    { value: 'conference', label: 'Conferences' },
    { value: 'gymSession', label: 'Gym Sessions' }
  ];

  const statusOptions = [
    { value: 'all', label: 'All Status' },
    { value: 'upcoming', label: 'Upcoming' },
    { value: 'ongoing', label: 'Ongoing' },
    { value: 'completed', label: 'Completed' },
    { value: 'cancelled', label: 'Cancelled' }
  ];

  const dateRanges = [
    { value: 'all', label: 'All Time' },
    { value: 'today', label: 'Today' },
    { value: 'week', label: 'This Week' },
    { value: 'month', label: 'This Month' },
    { value: 'future', label: 'Upcoming' },
    { value: 'past', label: 'Past Events' }
  ];

  // Get session ID for authentication
  const getAuthHeaders = () => {
    const sessionId = localStorage.getItem("sessionId") || (JSON.parse(localStorage.getItem("userData") || "{}")?.sessionId ?? "");
    return sessionId ? {
      "Content-Type": "application/json",
      Authorization: `Session ${sessionId}`,
      "x-session-id": sessionId,
      "session-id": sessionId,
    } : { "Content-Type": "application/json" };
  };

  useEffect(() => {
    fetchFilteredEvents(page);
  }, [page]);

  const fetchFilteredEvents = async (pageNumber = 1) => {
    try {
      setLoading(true);
      setMessage('Loading events...');
      
      // Build query params - MATCHING EventExplorerPage implementation
      const params = {
        page: pageNumber,
        limit
      };
      
      // Search by name only - using 'search' parameter like EventExplorerPage
      if (name.trim()) {
        params.search = name.trim();
      }
      
      // Event type filter - using 'type' parameter like EventExplorerPage
      if (eventType !== 'all') {
        params.type = eventType;
      }
      
      // Professor filter
      if (professor.trim()) {
        params.professor = professor.trim();
      }
      
      // Date range filter - using dateFrom/dateTo like EventExplorerPage
      const now = new Date();
      if (specificDate) {
        params.dateFrom = specificDate;
        params.dateTo = specificDate;
      } else {
        switch(dateRange) {
          case 'today': {
            const todayStr = new Date().toISOString().split('T')[0];
            params.dateFrom = todayStr;
            params.dateTo = todayStr;
            break;
          }
          case 'week': {
            const today = new Date();
            const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
            params.dateFrom = today.toISOString().split('T')[0];
            params.dateTo = nextWeek.toISOString().split('T')[0];
            break;
          }
          case 'month': {
            const today = new Date();
            const nextMonth = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);
            params.dateFrom = today.toISOString().split('T')[0];
            params.dateTo = nextMonth.toISOString().split('T')[0];
            break;
          }
          case 'future': {
            params.dateFrom = new Date().toISOString().split('T')[0];
            break;
          }
          case 'past': {
            params.dateTo = new Date().toISOString().split('T')[0];
            break;
          }
          default:
            break;
        }
      }

      // Add sorting (default to event date like EventExplorerPage)
      params.sortBy = 'startDate';
      params.sortOrder = 'asc';

      console.log('🔍 EventSearch Params:', params);

      // Build URL like EventExplorerPage
      const queryString = new URLSearchParams(params).toString();
      const API_ROOT = (import.meta?.env?.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");
      const FILTER_URL = `${API_ROOT}/api/secure/events/filter`;
      const url = `${FILTER_URL}?${queryString}`;
      
      console.log('🌐 EventSearch Fetching:', url);

      const response = await fetch(url, {
        headers: getAuthHeaders(),
        credentials: "include"
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      console.log('📦 EventSearch Response:', data);
      
      // Handle response structure like EventExplorerPage
      if (data.success || data.events) {
        const eventsData = data.events || data.results || [];
        const totalCount = data.total || data.count || 0;
        
        setEvents(eventsData);
        setTotalPages(Math.ceil(totalCount / limit) || 1);
        setMessage(`Found ${eventsData.length} events (page ${pageNumber} of ${Math.ceil(totalCount / limit) || 1})`);
      } else {
        setMessage('No events found with current filters');
        setEvents([]);
        setTotalPages(1);
      }
    } catch (error) {
      console.error('❌ EventSearch Error:', error);
      setMessage('Error loading events: ' + error.message);
      setEvents([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchFilteredEvents(1);
  };

  const clearSearch = () => {
    setName('');
    setProfessor('');
    setEventType('all');
    setStatusFilter('all');
    setDateRange('all');
    setSpecificDate('');
    setPage(1);
    // Fetch all events after clear
    setTimeout(() => fetchFilteredEvents(1), 100);
  };

  const formatDate = (dateString) => {
    return dateString ? new Date(dateString).toLocaleString() : '-';
  };

  const getEventIcon = (kind) => {
    switch (kind) {
      case 'bazaar': return '🛍️';
      case 'trip': return '🚌';
      case 'workshop': return '🔧';
      case 'conference': return '🎪';
      case 'gymSession': return '💪';
      default: return '📅';
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'upcoming': return '#ffc107';
      case 'ongoing': return '#17a2b8';
      case 'completed': return '#28a745';
      case 'cancelled': return '#dc3545';
      case 'pending': return '#fd7e14';
      default: return '#6c757d';
    }
  };

  const getEventGradient = (type) => {
    const gradients = {
      bazaar: 'linear-gradient(135deg, #8B5CF6 0%, #C4B5FD 100%)',
      trip: 'linear-gradient(135deg, #F59E0B 0%, #FCD34D 100%)',
      conference: 'linear-gradient(135deg, #3B82F6 0%, #93C5FD 100%)',
      workshop: 'linear-gradient(135deg, #10B981 0%, #6EE7B7 100%)',
      gymSession: 'linear-gradient(135deg, #EF4444 0%, #FCA5A5 100%)'
    };
    return gradients[type] || 'linear-gradient(135deg, #6B7280 0%, #9CA3AF 100%)';
  };

  return (
    <div className="event-search-container">
      <div className="search-header">
        <h2>🔍 Advanced Event Search</h2>
        <p>Search and filter through all events in the system</p>
      </div>
      
      <div className="search-filters">
        <form onSubmit={handleSubmit} className="search-form">
          <div className="filter-grid">
            <div className="filter-group">
              <label>Event Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Search by event name only"
                className="search-input"
              />
              <small>(Searches by name only)</small>
            </div>

            <div className="filter-group">
              <label>Professor</label>
              <input
                type="text"
                value={professor}
                onChange={(e) => setProfessor(e.target.value)}
                placeholder="Professor name"
                className="search-input"
              />
            </div>
            
            <div className="filter-group">
              <label>Event Type</label>
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
                className="filter-select"
              >
                {eventTypes.map(type => (
                  <option key={type.value} value={type.value}>{type.label}</option>
                ))}
              </select>
            </div>
            
            <div className="filter-group">
              <label>Status</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="filter-select"
                disabled
              >
                {statusOptions.map(status => (
                  <option key={status.value} value={status.value}>{status.label}</option>
                ))}
              </select>
              <small>(Status filter disabled)</small>
            </div>
            
            <div className="filter-group">
              <label>Date Range</label>
              <select
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value)}
                className="filter-select"
              >
                {dateRanges.map(range => (
                  <option key={range.value} value={range.value}>{range.label}</option>
                ))}
              </select>
            </div>
            
            <div className="filter-group">
              <label>Specific Date</label>
              <input
                type="date"
                value={specificDate}
                onChange={(e) => setSpecificDate(e.target.value)}
                className="search-input"
              />
            </div>
          </div>
          
          <div className="filter-actions">
            <button type="submit" className="search-btn primary" disabled={loading}>
              {loading ? 'Searching...' : 'Search Events'}
            </button>
            <button type="button" onClick={clearSearch} className="search-btn secondary">
              Clear Filters
            </button>
          </div>
        </form>
      </div>

      <div className="results-summary">
        <div className="summary-stats">
          <span className="stat"><strong>Showing:</strong> {events.length} events</span>
          <span className="stat"><strong>Page:</strong> {page} / {totalPages}</span>
        </div>
        <div className="pagination-controls">
          <button onClick={() => setPage(p => Math.max(p - 1, 1))} disabled={page <= 1 || loading}>Prev</button>
          <button onClick={() => setPage(p => Math.min(p + 1, totalPages))} disabled={page >= totalPages || loading}>Next</button>
        </div>
      </div>

      {message && (
        <div className={`search-message ${message.includes('Error') ? 'error' : 'info'}`}>
          {message}
        </div>
      )}

      {loading && (
        <div className="loading-state">
          <div className="spinner"></div>
          <p>Loading events from the system...</p>
        </div>
      )}

      {events.length > 0 ? (
        <div className="search-results">
          <div className="events-grid">
            {events.map(event => (
              <div key={event._id || event.id} className="event-card search-result-card" style={{
                background: "#fff",
                border: "1px solid #E5E7EB",
                borderRadius: 16,
                overflow: "hidden",
                display: "flex",
                flexDirection: "column",
                transition: "all 0.3s ease",
                boxShadow: "0 1px 3px rgba(0,0,0,0.1)"
              }}>
                {/* Header with gradient */}
                <div style={{
                  height: 80,
                  background: getEventGradient(event.kind || event.type),
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: 16,
                  position: 'relative'
                }}>
                  <div style={{
                    background: "rgba(255,255,255,0.9)",
                    color: "#374151",
                    padding: "6px 12px",
                    borderRadius: 20,
                    fontSize: 12,
                    fontWeight: 600,
                    textTransform: "uppercase"
                  }}>
                    {event.kind || event.type}
                  </div>
                  
                  {event.averageRating > 0 && (
                    <div style={{
                      background: 'rgba(255,255,255,0.9)',
                      padding: '4px 8px',
                      borderRadius: 12,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: 12,
                      fontWeight: 'bold'
                    }}>
                      ⭐ {event.averageRating.toFixed(1)}
                    </div>
                  )}
                </div>

                {/* Content */}
                <div style={{ padding: 16, display: "grid", gap: 12, flex: 1 }}>
                  <h4 style={{ 
                    margin: 0, 
                    fontSize: 18, 
                    fontWeight: 700,
                    color: "#111827",
                    lineHeight: 1.3
                  }}>
                    {event.name}
                  </h4>

                  {/* Event Details */}
                  <div style={{ display: "grid", gap: 8 }}>
                    {event.location && (
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ color: "#6B7280", minWidth: 80 }}>📍 Location</span>
                        <span style={{ color: "#374151", fontWeight: 500 }}>{event.location}</span>
                      </div>
                    )}
                    
                    {event.startDate && (
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ color: "#6B7280", minWidth: 80 }}>📅 Starts</span>
                        <span style={{ color: "#374151", fontWeight: 500 }}>{formatDate(event.startDate)}</span>
                      </div>
                    )}
                    
                    {event.registrationDeadline && (
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ color: "#6B7280", minWidth: 80 }}>⏰ Register by</span>
                        <span style={{ color: "#374151", fontWeight: 500 }}>{formatDate(event.registrationDeadline)}</span>
                      </div>
                    )}
                    
                    {event.capacity != null && (
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ color: "#6B7280", minWidth: 80 }}>👥 Capacity</span>
                        <span style={{ color: "#374151", fontWeight: 500 }}>{event.capacity} people</span>
                      </div>
                    )}
                    
                    {event.price != null && (
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ color: "#6B7280", minWidth: 80 }}>💰 Price</span>
                        <span style={{ color: "#374151", fontWeight: 500 }}>${event.price}</span>
                      </div>
                    )}
                    
                    {Array.isArray(event.professors) && event.professors.length > 0 && (
                      <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                        <span style={{ color: "#6B7280", minWidth: 80 }}>👨‍🏫 Professors</span>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                          {event.professors.map((p, i) => (
                            <span key={i} style={{
                              padding: "4px 8px",
                              background: "#F3F4F6",
                              color: "#374151",
                              borderRadius: 6,
                              fontSize: 12,
                              fontWeight: 500
                            }}>
                              {p}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    
                    {event.description && (
                      <div style={{ 
                        color: "#6B7280", 
                        fontSize: 14, 
                        lineHeight: 1.5,
                        marginTop: 4
                      }}>
                        {event.description}
                      </div>
                    )}
                  </div>

                  {/* Ratings Summary */}
                  {(event.totalRatings > 0 || event.totalComments > 0) && (
                    <div style={{ 
                      padding: '12px 0', 
                      borderTop: '1px solid #F3F4F6',
                      marginTop: 'auto'
                    }}>
                      {event.totalRatings > 0 && (
                        <div style={{ 
                          display: 'flex', 
                          justifyContent: 'space-between', 
                          alignItems: 'center',
                          marginBottom: event.totalComments > 0 ? 8 : 0
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <div style={{ display: 'flex', gap: 2 }}>
                              {[1, 2, 3, 4, 5].map((star) => (
                                <span
                                  key={star}
                                  style={{
                                    fontSize: '14px',
                                    color: star <= (event.averageRating || 0) ? '#FFD700' : '#E5E7EB',
                                  }}
                                >
                                  ★
                                </span>
                              ))}
                            </div>
                            <span style={{ fontSize: 13, color: '#6B7280' }}>
                              {event.averageRating?.toFixed(1)} ({event.totalRatings} {event.totalRatings === 1 ? 'rating' : 'ratings'})
                            </span>
                          </div>
                        </div>
                      )}
                      
                      {event.totalComments > 0 && (
                        <div style={{ 
                          display: 'flex', 
                          alignItems: 'center', 
                          gap: 6,
                          fontSize: 13,
                          color: '#6B7280'
                        }}>
                          <span>💬</span>
                          <span>{event.totalComments} {event.totalComments === 1 ? 'comment' : 'comments'}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        !loading && (
          <div className="no-results">
            <div className="no-results-icon">🔍</div>
            <h3>No events found</h3>
            <p>Try adjusting your search criteria or filters</p>
            <button onClick={clearSearch} className="search-btn primary">
              Clear All Filters
            </button>
          </div>
        )
      )}
    </div>
  );
};

export default EventSearch;