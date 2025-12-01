import React, { useState, useEffect } from 'react';
import { Card, Button, Select, Input } from '../components/ui';
import { exportAPI, eventAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './ExportRegistrationsPage.css';

const ExportRegistrationsPage = () => {
  const [events, setEvents] = useState([]);
  const [filteredEvents, setFilteredEvents] = useState([]);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [eventTypeFilter, setEventTypeFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    fetchEvents();
  }, []);

  useEffect(() => {
    filterEvents();
  }, [events, eventTypeFilter, searchTerm]);

  const fetchEvents = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await eventAPI.getAllEvents();
      if (response.success) {
        // Filter out conferences as per requirement
        const allowedTypes = ['bazaar', 'trip', 'workshop', 'gymSession'];
        const filtered = response.events.filter(event => 
          allowedTypes.includes(event.type)
        );
        setEvents(filtered);
        setFilteredEvents(filtered);
      } else {
        setError(response.message || 'Failed to fetch events');
      }
    } catch (err) {
      console.error('Error fetching events:', err);
      setError(err.message || 'Failed to fetch events');
    } finally {
      setLoading(false);
    }
  };

  const filterEvents = () => {
    let filtered = events;

    // Filter by type
    if (eventTypeFilter !== 'all') {
      filtered = filtered.filter(event => event && event.type === eventTypeFilter);
    }

    // Filter by search term
    if (searchTerm) {
      const lowerSearch = searchTerm.toLowerCase();
      filtered = filtered.filter(event => {
        // Safely check if event and event.name exist
        if (!event) return false;
        const eventName = event.name || '';
        return eventName.toLowerCase().includes(lowerSearch);
      });
    }

    setFilteredEvents(filtered);
  };

  const handleExport = async () => {
    if (!selectedEvent) {
      setError('Please select an event to export');
      return;
    }

    setExporting(true);
    setError('');
    setSuccess('');

    try {
      await exportAPI.exportEventRegistrations(selectedEvent.type, selectedEvent.id);
      setSuccess(`Successfully exported registrations for "${selectedEvent.name}"`);
      setSelectedEvent(null);
    } catch (err) {
      console.error('Error exporting:', err);
      setError(err.message || 'Failed to export registrations');
    } finally {
      setExporting(false);
    }
  };

  const getEventTypeLabel = (type) => {
    const labels = {
      bazaar: 'Bazaar',
      trip: 'Trip',
      workshop: 'Workshop',
      gymSession: 'Gym Session'
    };
    return labels[type] || type;
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="export-registrations-page">
        <div className="loading-state">
          <Icons.loading size={48} />
          <p>Loading events...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="export-registrations-page">
      <div className="page-header">
        <h1>Export Event Registrations</h1>
        <p>Export registered participants for any event (except conferences) to Excel (.xlsx)</p>
      </div>

      {error && (
        <Card variant="danger" padding="md" className="message-card">
          <Icons.error size={20} style={{ marginRight: '0.5rem' }} />
          {error}
        </Card>
      )}

      {success && (
        <Card variant="success" padding="md" className="message-card">
          <Icons.check size={20} style={{ marginRight: '0.5rem' }} />
          {success}
        </Card>
      )}

      <Card variant="default" padding="lg" className="export-card">
        <h2>Select Event to Export</h2>
        
        <div className="filters-section">
          <div className="filter-group">
            <label>Event Type</label>
            <Select
              value={eventTypeFilter}
              onChange={(e) => setEventTypeFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Types' },
                { value: 'bazaar', label: 'Bazaar' },
                { value: 'trip', label: 'Trip' },
                { value: 'workshop', label: 'Workshop' },
                { value: 'gymSession', label: 'Gym Session' }
              ]}
            />
          </div>
          <div className="filter-group">
            <label>Search by Name</label>
            <Input
              type="text"
              placeholder="Search events..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              icon={<Icons.search />}
            />
          </div>
        </div>

        <div className="events-list">
          {filteredEvents.length === 0 ? (
            <div className="empty-state">
              <Icons.calendar size={48} />
              <p>No events found matching your criteria</p>
            </div>
          ) : (
            filteredEvents.map(event => (
              <div
                key={event.id}
                className={`event-item ${selectedEvent?.id === event.id ? 'selected' : ''}`}
                onClick={() => setSelectedEvent(event)}
              >
                <div className="event-info">
                  <h3>{event.name}</h3>
                  <div className="event-meta">
                    <span className="event-type">{getEventTypeLabel(event.type)}</span>
                    <span className="event-date">{formatDate(event.startDate)}</span>
                  </div>
                </div>
                {selectedEvent?.id === event.id && (
                  <Icons.check size={20} className="check-icon" />
                )}
              </div>
            ))
          )}
        </div>

        <div className="export-actions">
          <Button
            variant="primary"
            onClick={handleExport}
            disabled={!selectedEvent || exporting}
            loading={exporting}
            fullWidth
          >
            <Icons.download size={16} style={{ marginRight: '0.5rem' }} />
            {exporting ? 'Exporting...' : 'Export to Excel (.xlsx)'}
          </Button>
        </div>
      </Card>
    </div>
  );
};

export default ExportRegistrationsPage;

