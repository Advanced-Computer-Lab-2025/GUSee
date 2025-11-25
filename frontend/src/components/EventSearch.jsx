import React, { useState, useEffect } from 'react';
import './EventSearch.css';

const EventSearch = () => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [professor, setProfessor] = useState('');
  const [eventType, setEventType] = useState('all');
  const [dateRange, setDateRange] = useState('all');
  const [specificDate, setSpecificDate] = useState('');
  const [sortBy, setSortBy] = useState('startDate');
  const [sortOrder, setSortOrder] = useState('asc');
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const limit = 12;

  const eventTypes = [
    { value: 'all', label: 'All Types', icon: '📅' },
    { value: 'bazaar', label: 'Bazaars', icon: '🛍️' },
    { value: 'trip', label: 'Trips', icon: '🚌' },
    { value: 'workshop', label: 'Workshops', icon: '🔧' },
    { value: 'conference', label: 'Conferences', icon: '🎪' },
    { value: 'gymSession', label: 'Gym Sessions', icon: '💪' }
  ];

  const dateRanges = [
    { value: 'all', label: 'All Time' },
    { value: 'today', label: 'Today' },
    { value: 'week', label: 'This Week' },
    { value: 'month', label: 'This Month' },
    { value: 'future', label: 'Upcoming' },
    { value: 'past', label: 'Past Events' }
  ];

  const sortOptions = [
    { value: 'startDate', label: 'Start Date' },
    { value: 'name', label: 'Name' },
    { value: 'createdAt', label: 'Created Date' },
    { value: 'averageRating', label: 'Rating' }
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
      
      // Build query params
      const params = {
        page: pageNumber,
        limit
      };
      
      // Separate search fields
      if (name.trim()) {
        params.name = name.trim();
      }
      
      if (description.trim()) {
        params.description = description.trim();
      }
      
      if (location.trim()) {
        params.location = location.trim();
      }
      
      // Event type filter
      if (eventType !== 'all') {
        params.type = eventType;
      }
      
      // Professor filter
      if (professor.trim()) {
        params.professor = professor.trim();
      }
      
      // Date range filter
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

      // Add sorting
      params.sortBy = sortBy;
      params.sortOrder = sortOrder;

      console.log('🔍 EventSearch Params:', params);

      // Build URL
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
      
      // Handle response structure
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
    setDescription('');
    setLocation('');
    setProfessor('');
    setEventType('all');
    setDateRange('all');
    setSpecificDate('');
    setSortBy('startDate');
    setSortOrder('asc');
    setPage(1);
    setTimeout(() => fetchFilteredEvents(1), 100);
  };

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getEventIcon = (kind) => {
    const icons = {
      bazaar: '🛍️',
      trip: '🚌',
      workshop: '🔧',
      conference: '🎪',
      gymSession: '💪',
      gym: '💪'
    };
    return icons[kind] || '📅';
  };

  const getEventGradient = (type) => {
    const gradients = {
      bazaar: 'linear-gradient(135deg, #8B5CF6 0%, #C4B5FD 100%)',
      trip: 'linear-gradient(135deg, #F59E0B 0%, #FCD34D 100%)',
      conference: 'linear-gradient(135deg, #3B82F6 0%, #93C5FD 100%)',
      workshop: 'linear-gradient(135deg, #10B981 0%, #6EE7B7 100%)',
      gymSession: 'linear-gradient(135deg, #EF4444 0%, #FCA5A5 100%)',
      gym: 'linear-gradient(135deg, #EF4444 0%, #FCA5A5 100%)'
    };
    return gradients[type] || 'linear-gradient(135deg, #6B7280 0%, #9CA3AF 100%)';
  };

  return (
    <div className="event-search-modern">
      {/* Header */}
      <div className="search-header-modern">
        <div className="header-content">
          <div className="header-icon">🔍</div>
          <div>
            <h1 className="header-title">Advanced Event Search</h1>
            <p className="header-subtitle">Find exactly what you're looking for</p>
          </div>
        </div>
      </div>

      {/* Search Form */}
      <div className="search-form-modern">
        <form onSubmit={handleSubmit}>
          {/* Search Fields Row */}
          <div className="search-row">
            <div className="search-field-modern">
              <label className="field-label">
                <span className="label-icon">📝</span>
                Event Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Search by event name..."
                className="field-input"
              />
              <span className="field-hint">Searches in event names only</span>
            </div>

            <div className="search-field-modern">
              <label className="field-label">
                <span className="label-icon">📄</span>
                Description
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Search in descriptions..."
                className="field-input"
              />
              <span className="field-hint">Searches in descriptions only</span>
            </div>

            <div className="search-field-modern">
              <label className="field-label">
                <span className="label-icon">📍</span>
                Location
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Search by location..."
                className="field-input"
              />
              <span className="field-hint">Searches in locations only</span>
            </div>
          </div>

          {/* Filters Row */}
          <div className="filters-row-modern">
            <div className="filter-field-modern">
              <label className="field-label">
                <span className="label-icon">👨‍🏫</span>
                Professor
              </label>
              <input
                type="text"
                value={professor}
                onChange={(e) => setProfessor(e.target.value)}
                placeholder="Professor name..."
                className="field-input"
              />
            </div>

            <div className="filter-field-modern">
              <label className="field-label">
                <span className="label-icon">🏷️</span>
                Event Type
              </label>
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
                className="field-select"
              >
                {eventTypes.map(type => (
                  <option key={type.value} value={type.value}>
                    {type.icon} {type.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="filter-field-modern">
              <label className="field-label">
                <span className="label-icon">📅</span>
                Date Range
              </label>
              <select
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value)}
                className="field-select"
              >
                {dateRanges.map(range => (
                  <option key={range.value} value={range.value}>{range.label}</option>
                ))}
              </select>
            </div>

            <div className="filter-field-modern">
              <label className="field-label">
                <span className="label-icon">📆</span>
                Specific Date
              </label>
              <input
                type="date"
                value={specificDate}
                onChange={(e) => setSpecificDate(e.target.value)}
                className="field-input"
              />
            </div>

            <div className="filter-field-modern">
              <label className="field-label">
                <span className="label-icon">🔀</span>
                Sort By
              </label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="field-select"
              >
                {sortOptions.map(option => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>

            <div className="filter-field-modern">
              <label className="field-label">
                <span className="label-icon">↕️</span>
                Order
              </label>
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="field-select"
              >
                <option value="asc">Ascending ↑</option>
                <option value="desc">Descending ↓</option>
              </select>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="form-actions-modern">
            <button type="submit" className="btn-search-modern" disabled={loading}>
              {loading ? (
                <>
                  <span className="spinner-small"></span>
                  Searching...
                </>
              ) : (
                <>
                  <span>🔍</span>
                  Search Events
                </>
              )}
            </button>
            <button type="button" onClick={clearSearch} className="btn-clear-modern">
              <span>🗑️</span>
              Clear All
            </button>
          </div>
        </form>
      </div>

      {/* Results Summary */}
      {message && (
        <div className={`results-message ${message.includes('Error') ? 'error' : 'info'}`}>
          {message}
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="loading-state-modern">
          <div className="spinner-large"></div>
          <p>Searching events...</p>
        </div>
      )}

      {/* Results */}
      {!loading && events.length > 0 && (
        <div className="results-section-modern">
          <div className="results-header-modern">
            <div className="results-stats">
              <span className="stat-badge">📊 {events.length} events found</span>
              <span className="stat-badge">📄 Page {page} of {totalPages}</span>
            </div>
            <div className="pagination-modern">
              <button 
                onClick={() => setPage(p => Math.max(p - 1, 1))} 
                disabled={page <= 1}
                className="page-btn"
              >
                ← Prev
              </button>
              <span className="page-info">{page} / {totalPages}</span>
              <button 
                onClick={() => setPage(p => Math.min(p + 1, totalPages))} 
                disabled={page >= totalPages}
                className="page-btn"
              >
                Next →
              </button>
            </div>
          </div>

          <div className="events-grid-modern">
            {events.map(event => (
              <div key={event._id || event.id} className="event-card-modern">
                <div 
                  className="card-header-modern"
                  style={{ background: getEventGradient(event.kind || event.type) }}
                >
                  <div className="card-type-badge">
                    {getEventIcon(event.kind || event.type)} {event.kind || event.type}
                  </div>
                  {event.averageRating > 0 && (
                    <div className="card-rating">
                      ⭐ {event.averageRating.toFixed(1)}
                    </div>
                  )}
                </div>

                <div className="card-body-modern">
                  <h3 className="card-title">{event.name}</h3>
                  
                  {event.description && (
                    <p className="card-description">
                      {event.description.length > 100 
                        ? event.description.substring(0, 100) + '...' 
                        : event.description}
                    </p>
                  )}

                  <div className="card-details">
                    {event.location && (
                      <div className="detail-item">
                        <span className="detail-icon">📍</span>
                        <span className="detail-text">{event.location}</span>
                      </div>
                    )}
                    
                    {event.startDate && (
                      <div className="detail-item">
                        <span className="detail-icon">📅</span>
                        <span className="detail-text">{formatDate(event.startDate)}</span>
                      </div>
                    )}
                    
                    {event.registrationDeadline && (
                      <div className="detail-item">
                        <span className="detail-icon">⏰</span>
                        <span className="detail-text">Register by {formatDate(event.registrationDeadline)}</span>
                      </div>
                    )}
                    
                    {event.capacity != null && (
                      <div className="detail-item">
                        <span className="detail-icon">👥</span>
                        <span className="detail-text">{event.registeredUsers?.length || 0} / {event.capacity} participants</span>
                      </div>
                    )}
                    
                    {event.price != null && (
                      <div className="detail-item">
                        <span className="detail-icon">💰</span>
                        <span className="detail-text">{event.price > 0 ? `EGP ${event.price}` : 'Free'}</span>
                      </div>
                    )}
                    
                    {Array.isArray(event.professors) && event.professors.length > 0 && (
                      <div className="detail-item">
                        <span className="detail-icon">👨‍🏫</span>
                        <div className="professors-list">
                          {event.professors.map((p, i) => (
                            <span key={i} className="professor-tag">{p}</span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {(event.totalRatings > 0 || event.totalComments > 0) && (
                    <div className="card-reviews">
                      {event.totalRatings > 0 && (
                        <span className="review-stat">
                          ⭐ {event.averageRating?.toFixed(1)} ({event.totalRatings})
                        </span>
                      )}
                      {event.totalComments > 0 && (
                        <span className="review-stat">
                          💬 {event.totalComments} comments
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Empty State */}
      {!loading && events.length === 0 && message && !message.includes('Error') && (
        <div className="empty-state-modern">
          <div className="empty-icon">🔍</div>
          <h3>No events found</h3>
          <p>Try adjusting your search criteria or filters</p>
          <button onClick={clearSearch} className="btn-clear-modern">
            Clear All Filters
          </button>
        </div>
      )}
    </div>
  );
};

export default EventSearch;