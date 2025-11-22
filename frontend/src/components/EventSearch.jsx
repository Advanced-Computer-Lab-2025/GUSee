import React, { useState, useEffect } from 'react';
import { eventAPI } from '../services/api';

const EventSearch = () => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [professor, setProfessor] = useState('');
  const [eventType, setEventType] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateRange, setDateRange] = useState('all');
  const [specificDate, setSpecificDate] = useState('');
  const [events, setEvents] = useState([]);
  const [filteredEvents, setFilteredEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [allEventsLoaded, setAllEventsLoaded] = useState(false);

  const eventTypes = [
    { value: 'all', label: 'All Types' },
    { value: 'bazaar', label: 'Bazaars' },
    { value: 'trip', label: 'Trips' },
    { value: 'workshop', label: 'Workshops' },
    { value: 'conference', label: 'Conferences' }
  ];

  const statusOptions = [
    { value: 'all', label: 'All Status' },
    { value: 'upcoming', label: 'Upcoming' },
    { value: 'ongoing', label: 'Ongoing' },
    { value: 'completed', label: 'Completed' },
    { value: 'cancelled', label: 'Cancelled' },
    { value: 'pending', label: 'Pending' },
    { value: 'approved', label: 'Approved' },
    { value: 'rejected', label: 'Rejected' },
    { value: 'published', label: 'Published' },
    { value: 'draft', label: 'Draft' }
  ];

  const dateRanges = [
    { value: 'all', label: 'All Time' },
    { value: 'today', label: 'Today' },
    { value: 'week', label: 'This Week' },
    { value: 'month', label: 'This Month' },
    { value: 'future', label: 'Upcoming' },
    { value: 'past', label: 'Past Events' }
  ];

  useEffect(() => {
    loadAllEvents();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [name, description, location, professor, eventType, statusFilter, dateRange, specificDate, events]);

  const loadAllEvents = async () => {
    try {
      setLoading(true);
      setMessage('Loading all events...');

      const [bazaarsResponse, tripsResponse, workshopsResponse, conferencesResponse] = await Promise.all([
        eventAPI.getBazaars().catch(() => ({ bazaars: [] })),
        eventAPI.getTrips().catch(() => ({ trips: [] })),
        eventAPI.getWorkshops().catch(() => ({ workshops: [] })),
        eventAPI.getConferences().catch(() => ({ conferences: [] }))
      ]);

      const allEvents = [];

      if (bazaarsResponse.bazaars) {
        bazaarsResponse.bazaars.forEach(bazaar => {
          allEvents.push({
            id: bazaar._id,
            kind: 'bazaar',
            name: bazaar.name,
            description: bazaar.description,
            location: bazaar.location,
            startDate: bazaar.startDate,
            endDate: bazaar.endDate,
            status: bazaar.status,
            capacity: bazaar.capacity,
            registrationDeadline: bazaar.registrationDeadline,
            createdBy: bazaar.createdBy,
            deleted: bazaar.deleted,
            createdAt: bazaar.createdAt
          });
        });
      }

      if (tripsResponse.trips) {
        tripsResponse.trips.forEach(trip => {
          allEvents.push({
            id: trip._id,
            kind: 'trip',
            name: trip.name,
            description: trip.description,
            location: trip.location,
            startDate: trip.startDate,
            endDate: trip.endDate,
            status: trip.status,
            capacity: trip.capacity,
            price: trip.price,
            registrationDeadline: trip.registrationDeadline,
            createdBy: trip.createdBy,
            deleted: trip.deleted,
            createdAt: trip.createdAt
          });
        });
      }

      if (workshopsResponse.workshops) {
        workshopsResponse.workshops.forEach(workshop => {
          allEvents.push({
            id: workshop._id,
            kind: 'workshop',
            name: workshop.name,
            description: workshop.description,
            location: workshop.location,
            startDate: workshop.startDate,
            endDate: workshop.endDate,
            status: workshop.status,
            capacity: workshop.capacity,
            registrationDeadline: workshop.registrationDeadline,
            professors: workshop.professors,
            faculty: workshop.faculty,
            agenda: workshop.agenda,
            requiredBudget: workshop.requiredBudget,
            fundingSource: workshop.fundingSource,
            isPublished: workshop.isPublished,
            createdBy: workshop.createdBy,
            deleted: workshop.deleted,
            createdAt: workshop.createdAt
          });
        });
      }

      if (conferencesResponse.conferences) {
        conferencesResponse.conferences.forEach(conference => {
          allEvents.push({
            id: conference._id,
            kind: 'conference',
            name: conference.name,
            description: conference.description,
            location: conference.location,
            startDate: conference.startDate,
            endDate: conference.endDate,
            status: conference.status,
            capacity: conference.capacity,
            agenda: conference.agenda,
            websiteLink: conference.websiteLink,
            requiredBudget: conference.requiredBudget,
            fundingSource: conference.fundingSource,
            isPublic: conference.isPublic,
            createdBy: conference.createdBy,
            deleted: conference.deleted,
            createdAt: conference.createdAt
          });
        });
      }

      const activeEvents = allEvents.filter(event => !event.deleted)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      setEvents(activeEvents);
      setAllEventsLoaded(true);
      setMessage(`Loaded ${activeEvents.length} events`);

      setTimeout(() => setMessage(''), 3000);

    } catch (error) {
      console.error('Error loading events:', error);
      setMessage('Error loading events: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = [...events];

    if (name.trim()) {
      const term = name.toLowerCase();
      filtered = filtered.filter(event =>
        event.name.toLowerCase().includes(term)
      );
    }

    if (description.trim()) {
      const term = description.toLowerCase();
      filtered = filtered.filter(event =>
        event.description?.toLowerCase().includes(term)
      );
    }

    if (location.trim()) {
      const term = location.toLowerCase();
      filtered = filtered.filter(event =>
        event.location?.toLowerCase().includes(term)
      );
    }

    if (professor.trim()) {
      const term = professor.toLowerCase();
      filtered = filtered.filter(event =>
        event.professors && event.professors.some(prof => prof.toLowerCase().includes(term))
      );
    }

    if (eventType !== 'all') {
      filtered = filtered.filter(event => event.kind === eventType);
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter(event => event.status === statusFilter);
    }

    const now = new Date();

    if (specificDate) {
      const specific = new Date(specificDate).toDateString();
      filtered = filtered.filter(event =>
        new Date(event.startDate).toDateString() === specific
      );
    } else {
      switch (dateRange) {
        case 'today': {
          const today = new Date().toDateString();
          filtered = filtered.filter(event =>
            new Date(event.startDate).toDateString() === today
          );
          break;
        }
        case 'week': {
          const oneWeekFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
          filtered = filtered.filter(event =>
            new Date(event.startDate) >= now &&
            new Date(event.startDate) <= oneWeekFromNow
          );
          break;
        }
        case 'month': {
          const oneMonthFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
          filtered = filtered.filter(event =>
            new Date(event.startDate) >= now &&
            new Date(event.startDate) <= oneMonthFromNow
          );
          break;
        }
        case 'future':
          filtered = filtered.filter(event => new Date(event.startDate) >= now);
          break;
        case 'past':
          filtered = filtered.filter(event => new Date(event.endDate) < now);
          break;
        default:
          break;
      }
    }

    setFilteredEvents(filtered);
  };

  const handleSearch = (e) => {
    e.preventDefault();
    applyFilters();
  };

  const clearSearch = () => {
    setName('');
    setDescription('');
    setLocation('');
    setProfessor('');
    setEventType('all');
    setStatusFilter('all');
    setDateRange('all');
    setSpecificDate('');
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString();
  };

  const getEventIcon = (kind) => {
    switch (kind) {
      case 'bazaar': return '🛍️';
      case 'trip': return '🚌';
      case 'workshop': return '🔧';
      case 'conference': return '🎪';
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
      case 'approved': return '#20c997';
      case 'rejected': return '#e83e8c';
      case 'published': return '#007bff';
      case 'draft': return '#6c757d';
      default: return '#6c757d';
    }
  };

  const isEventActive = (event) => {
    const now = new Date();
    const start = new Date(event.startDate);
    const end = new Date(event.endDate);
    return start <= now && end >= now;
  };

  const getEventStatus = (startDate, endDate) => {
    const now = new Date();
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (now >= start && now <= end) {
      return 'Live';
    } else if (now < start) {
      return 'Upcoming';
    } else {
      return 'Archived';
    }
  };

  return (
    <div className="event-search-container">
      <div className="search-header">
        <h2>🔍 Advanced Event Search</h2>
        <p>Search and filter through all events in the system - past, present, and future</p>
      </div>
      <div className="search-filters">
        <form onSubmit={handleSearch} className="search-form">
          <div className="filter-grid">
            <div className="filter-group">
              <label>Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Search by name"
                className="search-input"
              />
            </div>
            <div className="filter-group">
              <label>Description</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Search by description"
                className="search-input"
              />
            </div>
            <div className="filter-group">
              <label>Location</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Search by location"
                className="search-input"
              />
            </div>
            <div className="filter-group">
              <label>Professor</label>
              <input
                type="text"
                value={professor}
                onChange={(e) => setProfessor(e.target.value)}
                placeholder="Search by professor"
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
              >
                {statusOptions.map(status => (
                  <option key={status.value} value={status.value}>{status.label}</option>
                ))}
              </select>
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
            <button type="submit" className="search-btn primary">Apply Filters</button>
            <button type="button" onClick={clearSearch} className="search-btn secondary">Clear All</button>
            <button type="button" onClick={loadAllEvents} className="search-btn secondary" disabled={loading}>{loading ? 'Refreshing...' : 'Refresh Data'}</button>
          </div>
        </form>
      </div>

      <div className="results-summary">
        <div className="summary-stats">
          <span className="stat"><strong>Total Events:</strong> {events.length}</span>
          <span className="stat"><strong>Filtered:</strong> {filteredEvents.length}</span>
          <span className="stat"><strong>Showing:</strong> {filteredEvents.length} of {events.length}</span>
        </div>
      </div>

      {message && (
        <div className={`search-message ${message.includes('Error') ? 'error' : 'info'}`}>{message}</div>
      )}

      {loading && !allEventsLoaded && (
        <div className="loading-state">
          <div className="spinner"></div>
          <p>Loading all events from the system...</p>
        </div>
      )}

      {filteredEvents.length > 0 ? (
        <div className="search-results">
          <div className="events-grid">
            {filteredEvents.map(event => {
              const eventStatus = getEventStatus(event.startDate, event.endDate);

              return (
                <div key={event.id} className={`event-card search-result-card ${isEventActive(event) ? 'active-event' : ''}`}>
                  <div className="event-status-label">
                    <span className={`event-status ${eventStatus.toLowerCase()}`}>{eventStatus}</span>
                  </div>
                  <div className="event-header">
                    <span className="event-icon">{getEventIcon(event.kind)}</span>
                    <div className="event-title-section">
                      <h4>{event.name}</h4>
                      <div className="event-meta-tags">
                        <span className="event-type-badge">{event.kind}</span>
                        <span className="status-badge" style={{ backgroundColor: getStatusColor(event.status) }}>{event.status}</span>
                      </div>
                    </div>
                  </div>

                  <div className="event-details">
                    <p className="event-description">{event.description}</p>

                    <div className="event-meta-grid">
                      <div className="meta-item"><strong>📍 Location:</strong> {event.location}</div>
                      <div className="meta-item"><strong>📅 Start:</strong> {formatDate(event.startDate)}</div>
                      <div className="meta-item"><strong>⏰ End:</strong> {formatDate(event.endDate)}</div>

                      {event.capacity && <div className="meta-item"><strong>👥 Capacity:</strong> {event.capacity}</div>}

                      {event.price && <div className="meta-item"><strong>💰 Price:</strong> ${event.price}</div>}

                      {event.registrationDeadline && <div className="meta-item"><strong>📝 Reg Deadline:</strong> {formatDate(event.registrationDeadline)}</div>}

                      {event.professors && event.professors.length > 0 && <div className="meta-item full-width"><strong>👨‍🏫 Professors:</strong> {event.professors.join(', ')}</div>}

                      {event.faculty && <div className="meta-item"><strong>🏛️ Faculty:</strong> {event.faculty}</div>}

                      {event.agenda && <div className="meta-item full-width"><strong>📋 Agenda:</strong> {event.agenda}</div>}

                      {event.requiredBudget && <div className="meta-item"><strong>💰 Budget:</strong> ${event.requiredBudget}</div>}

                      {event.fundingSource && <div className="meta-item"><strong>🏦 Funding:</strong> {event.fundingSource}</div>}
                    </div>
                  </div>

                  <div className="event-footer">
                    <div className="event-created"><small>Created: {formatDate(event.createdAt)}</small></div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        !loading && allEventsLoaded && (
          <div className="no-results">
            <div className="no-results-icon">🔍</div>
            <h3>No events found</h3>
            <p>Try adjusting your search criteria or filters</p>
            <button onClick={clearSearch} className="search-btn primary">Clear All Filters</button>
          </div>
        )
      )}
    </div>
  );
};

export default EventSearch;
