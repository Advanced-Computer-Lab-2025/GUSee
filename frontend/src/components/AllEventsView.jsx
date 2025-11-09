import React, { useState, useEffect } from 'react';

const AllEventsView = ({ headers, API_ROOT, searchParams = {} }) => {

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
    page: 1,
    limit: 20
  });
  const [pagination, setPagination] = useState({
    total: 0,
    totalPages: 0,
    hasNext: false,
    hasPrev: false
  });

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

      params.set('page', filters.page);
      params.set('limit', filters.limit);

      const url = `${API_ROOT}/api/admin/events?${params.toString()}`;
      console.log('🔍 Loading events with URL:', url);
      const res = await fetch(url, { headers, credentials: 'include' });
      
      if (!res.ok) {
        throw new Error(`Failed to load events: ${res.status}`);
      }
      
      const data = await res.json();
      setEvents(data.events || []);
      setPagination({
        total: data.total,
        totalPages: data.totalPages,
        hasNext: data.hasNext,
        hasPrev: data.hasPrev
      });
    } catch (err) {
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

  const handleDeleteEvent = async (eventId, eventType, eventName) => {
  if (!window.confirm(`Are you sure you want to delete the ${eventType} "${eventName}"? This action cannot be undone.`)) {
    return;
  }

  try {
    setLoading(true);
    setError('');

    // Map event types to endpoints
    const endpointMap = {
      bazaar: 'bazaars',
      trip: 'trips',
      conference: 'conferences',
      workshop: 'workshops'
    };

    const endpoint = endpointMap[eventType];
    if (!endpoint) {
      throw new Error('Invalid event type');
    }

    console.log(`Deleting ${eventType} with ID:`, eventId);

    const res = await fetch(`${API_ROOT}/api/admin/events/${endpoint}/${eventId}`, {
      method: 'DELETE',
      headers,
      credentials: 'include'
    });

    console.log('Delete response status:', res.status);

    if (!res.ok) {
      const errorText = await res.text();
      console.log('Delete error response:', errorText);
      let errorData;
      try {
        errorData = JSON.parse(errorText);
      } catch {
        errorData = { message: errorText };
      }
      throw new Error(errorData.message || `Failed to delete ${eventType}`);
    }

    const result = await res.json();
    console.log('Delete success response:', result);
    
    // Show success message
    setError(`${eventType.charAt(0).toUpperCase() + eventType.slice(1)} deleted successfully!`);
    setTimeout(() => setError(''), 5000);

    // Remove the event from local state immediately
    setEvents(prevEvents => {
      const updatedEvents = prevEvents.filter(event => event._id !== eventId);
      console.log(`Removed event from local state. Before: ${prevEvents.length}, After: ${updatedEvents.length}`);
      return updatedEvents;
    });

    // Also reload from server to ensure consistency
    setTimeout(() => {
      console.log('Refreshing events from server...');
      loadEvents();
    }, 100);

  } catch (err) {
    console.error(`Error deleting ${eventType}:`, err);
    setError(err?.message || `Failed to delete ${eventType}`);
    
    // Reload on error to ensure we have correct state
    loadEvents();
  } finally {
    setLoading(false);
  }
};

  const getEventTypeColor = (type) => {
    const colors = {
      bazaar: '#4CAF50',
      trip: '#2196F3',
      conference: '#9C27B0',
      workshop: '#FF9800'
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

  const renderEventDetails = (event) => {
    switch (event.kind) {
      case 'bazaar':
        return (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
              <span style={{ color: '#666' }}>Registration Deadline:</span>
              <span style={{ fontWeight: 500 }}>{formatDate(event.registrationDeadline)}</span>
            </div>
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
        {/* Single Row with essential filters */}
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
                key={`${event.kind}-${event._id}`}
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
                  
                  {/* Delete Button - Bottom Right Corner */}
                  <button
                    onClick={() => handleDeleteEvent(event._id, event.kind, event.name)}
                    disabled={loading}
                    style={{
                      padding: '6px 12px',
                      borderRadius: 6,
                      border: '1px solid #d32f2f',
                      background: '#fff',
                      color: '#d32f2f',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: loading ? 'not-allowed' : 'pointer',
                      opacity: loading ? 0.6 : 1
                    }}
                  >
                    {loading ? 'Deleting...' : 'Delete'}
                  </button>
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
    </div>
  );
};

export default AllEventsView;