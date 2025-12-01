import React, { useState, useEffect } from 'react';
import { Card, Button, Select, Input, Modal } from '../components/ui';
import { eventAPI, archiveAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './AllEventsPage.css';

const ArchivedEventsPage = () => {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [sortBy, setSortBy] = useState('archived-desc'); // Sort by archived date descending by default

  // Unarchive state
  const [selectedUnarchiveEvent, setSelectedUnarchiveEvent] = useState(null);
  const [showUnarchiveModal, setShowUnarchiveModal] = useState(false);
  const [unarchiving, setUnarchiving] = useState(false);
  const [unarchiveMessage, setUnarchiveMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    fetchArchivedEvents();
  }, []);

  const fetchArchivedEvents = async () => {
    try {
      setLoading(true);
      setError('');
      console.log('Fetching archived events...');
      const response = await eventAPI.getArchivedEvents();
      console.log('Archived events response:', response);
      if (response && response.events) {
        setEvents(response.events);
      } else if (response && Array.isArray(response)) {
        setEvents(response);
      } else {
        setEvents([]);
        setError('Invalid response format from server');
      }
    } catch (err) {
      console.error('Error fetching archived events:', err);
      setError(err.message || 'Failed to fetch archived events');
      setEvents([]);
    } finally {
      setLoading(false);
    }
  };

  const getEventTypeLabel = (type) => {
    const typeMap = {
      bazaar: 'Bazaar',
      trip: 'Trip',
      conference: 'Conference',
      workshop: 'Workshop',
      gymSession: 'Gym Session'
    };
    return typeMap[type] || type;
  };

  const getEventTypeIcon = (type) => {
    const iconMap = {
      bazaar: Icons.bazaar,
      trip: Icons.trip,
      conference: Icons.conference,
      workshop: Icons.workshop,
      gymSession: Icons.gym
    };
    return iconMap[type] || Icons.calendar;
  };

  const formatDate = (date) => {
    if (!date) return 'N/A';
    try {
      return new Date(date).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      return 'Invalid Date';
    }
  };

  const getStatusBadge = (status) => {
    const statusColors = {
      completed: '#10b981',
      cancelled: '#ef4444',
      archived: '#6b7280'
    };
    const color = statusColors[status] || '#6b7280';
    return (
      <span className="status-badge" style={{ backgroundColor: color }}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  // Filter events
  const filteredEvents = events.filter(event => {
    // Search filter
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      const matchesSearch = 
        (event.name && event.name.toLowerCase().includes(searchLower)) ||
        (event.description && event.description.toLowerCase().includes(searchLower)) ||
        (event.location && event.location.toLowerCase().includes(searchLower));
      if (!matchesSearch) return false;
    }

    // Type filter
    if (typeFilter !== 'all' && event.type !== typeFilter) {
      return false;
    }

    return true;
  });

  // Sort filtered events
  const sortedEvents = [...filteredEvents].sort((a, b) => {
    if (sortBy === 'archived-desc') {
      // Sort by archived date descending (most recently archived first)
      const dateA = a.archivedAt ? new Date(a.archivedAt).getTime() : 0;
      const dateB = b.archivedAt ? new Date(b.archivedAt).getTime() : 0;
      return dateB - dateA;
    } else if (sortBy === 'archived-asc') {
      // Sort by archived date ascending (oldest archived first)
      const dateA = a.archivedAt ? new Date(a.archivedAt).getTime() : 0;
      const dateB = b.archivedAt ? new Date(b.archivedAt).getTime() : 0;
      return dateA - dateB;
    } else if (sortBy === 'date-asc') {
      // Sort by start date ascending
      const dateA = a.startDate ? new Date(a.startDate).getTime() : 0;
      const dateB = b.startDate ? new Date(b.startDate).getTime() : 0;
      return dateA - dateB;
    } else if (sortBy === 'date-desc') {
      // Sort by start date descending
      const dateA = a.startDate ? new Date(a.startDate).getTime() : 0;
      const dateB = b.startDate ? new Date(b.startDate).getTime() : 0;
      return dateB - dateA;
    } else if (sortBy === 'name-asc') {
      // Sort by name ascending
      const nameA = (a.name || '').toLowerCase();
      const nameB = (b.name || '').toLowerCase();
      return nameA.localeCompare(nameB);
    } else if (sortBy === 'name-desc') {
      // Sort by name descending
      const nameA = (a.name || '').toLowerCase();
      const nameB = (b.name || '').toLowerCase();
      return nameB.localeCompare(nameA);
    }
    return 0;
  });

  const handleOpenUnarchiveModal = (event) => {
    setSelectedUnarchiveEvent(event);
    setUnarchiveMessage({ type: '', text: '' });
    setShowUnarchiveModal(true);
  };

  const handleCloseUnarchiveModal = () => {
    if (unarchiving) return;
    setShowUnarchiveModal(false);
    setSelectedUnarchiveEvent(null);
    setUnarchiveMessage({ type: '', text: '' });
  };

  const handleUnarchiveEvent = async () => {
    if (!selectedUnarchiveEvent) return;
    try {
      setUnarchiving(true);
      setUnarchiveMessage({ type: '', text: '' });
      const response = await archiveAPI.unarchiveEvent(selectedUnarchiveEvent.type, selectedUnarchiveEvent.id);
      if (response.success) {
        setUnarchiveMessage({ type: 'success', text: response.message || 'Event unarchived successfully' });
        setTimeout(() => {
          handleCloseUnarchiveModal();
          fetchArchivedEvents();
        }, 800);
      }
    } catch (err) {
      console.error('Error unarchiving event:', err);
      setUnarchiveMessage({
        type: 'error',
        text: err.message || 'Failed to unarchive event. Please try again.'
      });
    } finally {
      setUnarchiving(false);
    }
  };

  const renderEventDetails = (event) => {
    if (!event || !event.id) {
      return null;
    }
    
    const EventIcon = getEventTypeIcon(event.type);
    
    return (
      <Card key={event.id} variant="default" padding="lg" className="event-card">
        <div className="event-header">
          <div className="event-icon-wrapper">
            <EventIcon size={32} />
          </div>
          <div className="event-title-section">
            <div className="event-title-row">
              <h3 className="event-name">{event.name}</h3>
            </div>
            <div className="event-meta">
              <span className="event-type">{getEventTypeLabel(event.type)}</span>
              {getStatusBadge('archived')}
            </div>
          </div>
        </div>

        <div className="event-content">
          {event.description && (
            <div className="event-field">
              <strong>Description:</strong>
              <p>{event.description}</p>
            </div>
          )}

          <div className="event-details-grid">
            {event.startDate && (
              <div className="event-detail">
                <strong>Start Date:</strong>
                <span>{formatDate(event.startDate)}</span>
              </div>
            )}
            {event.endDate && (
              <div className="event-detail">
                <strong>End Date:</strong>
                <span>{formatDate(event.endDate)}</span>
              </div>
            )}
            {event.archivedAt && (
              <div className="event-detail">
                <strong>Archived On:</strong>
                <span>{formatDate(event.archivedAt)}</span>
              </div>
            )}
            {event.location && (
              <div className="event-detail">
                <strong>Location:</strong>
                <span>{event.location}</span>
              </div>
            )}
            {event.price !== undefined && event.price !== null && (
              <div className="event-detail">
                <strong>Price:</strong>
                <span>${event.price.toFixed(2)}</span>
              </div>
            )}
            {event.capacity && (
              <div className="event-detail">
                <strong>Capacity:</strong>
                <span>{event.capacity}</span>
              </div>
            )}
            {event.registeredCount !== undefined && (
              <div className="event-detail">
                <strong>Registered:</strong>
                <span>{event.registeredCount}</span>
              </div>
            )}
          </div>

          {/* Unarchive button */}
          <div className="event-actions">
            <Button
              variant="outline"
              onClick={() => handleOpenUnarchiveModal(event)}
              fullWidth
            >
              <Icons.archive size={16} style={{ marginRight: '0.5rem' }} />
              Unarchive Event
            </Button>
          </div>
        </div>
      </Card>
    );
  };

  if (loading) {
    return (
      <div className="all-events-page">
        <div className="loading-state">
          <p>Loading archived events...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="all-events-page">
        <div className="error-state">
          <p>Error: {error}</p>
          <Button onClick={fetchArchivedEvents}>Retry</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="all-events-page">
      <div className="page-header">
        <h1>Archived Events</h1>
        <p>View and manage archived events. Archived events are hidden from all other user roles.</p>
      </div>

      <div className="filters-section">
        <div className="filters-row">
          <div className="filter-group">
            <label className="filter-label">Search</label>
            <Input
              type="text"
              placeholder="Search events..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="filter-group">
            <label className="filter-label">Type</label>
            <Select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="all">All Types</option>
              <option value="bazaar">Bazaar</option>
              <option value="trip">Trip</option>
              <option value="conference">Conference</option>
              <option value="workshop">Workshop</option>
              <option value="gymSession">Gym Session</option>
            </Select>
          </div>
          <div className="filter-group">
            <label className="filter-label">Sort By</label>
            <Select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="archived-desc">Recently Archived</option>
              <option value="archived-asc">Oldest Archived</option>
              <option value="date-desc">Newest Event Date</option>
              <option value="date-asc">Oldest Event Date</option>
              <option value="name-asc">Name (A-Z)</option>
              <option value="name-desc">Name (Z-A)</option>
            </Select>
          </div>
        </div>
      </div>

      {sortedEvents.length === 0 ? (
        <div className="empty-state">
          <Icons.archive size={64} style={{ color: '#9ca3af', marginBottom: '1rem' }} />
          <p>No archived events found.</p>
          {searchTerm || typeFilter !== 'all' ? (
            <p style={{ fontSize: '0.875rem', color: '#6b7280' }}>
              Try adjusting your filters.
            </p>
          ) : null}
        </div>
      ) : (
        <div className="events-grid">
          {sortedEvents.map(event => renderEventDetails(event))}
        </div>
      )}

      {/* Unarchive Event Modal */}
      {selectedUnarchiveEvent && (
        <Modal
          isOpen={showUnarchiveModal}
          onClose={handleCloseUnarchiveModal}
          title="Unarchive Event"
          description="Unarchiving will make this event visible to all users again."
          size="sm"
          closeOnOverlay={!unarchiving}
        >
          <div className="delete-confirmation-content">
            {unarchiveMessage.text && (
              <div className={`message message-${unarchiveMessage.type}`}>
                {unarchiveMessage.type === 'success' ? <Icons.success size={20} /> : <Icons.error size={20} />}
                <span>{unarchiveMessage.text}</span>
              </div>
            )}
            <div className="delete-warning">
              <Icons.warning size={32} />
              <p>This event will become visible to all users again after unarchiving.</p>
            </div>
            <div className="event-to-delete-info">
              <p><strong>Event Name:</strong> {selectedUnarchiveEvent.name}</p>
              <p><strong>Type:</strong> {getEventTypeLabel(selectedUnarchiveEvent.type)}</p>
              <p><strong>Archived On:</strong> {formatDate(selectedUnarchiveEvent.archivedAt)}</p>
            </div>
            <Modal.Footer>
              <Button
                variant="secondary"
                onClick={handleCloseUnarchiveModal}
                disabled={unarchiving}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleUnarchiveEvent}
                loading={unarchiving}
                disabled={unarchiving}
              >
                {unarchiving ? 'Unarchiving...' : 'Unarchive Event'}
              </Button>
            </Modal.Footer>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default ArchivedEventsPage;

