import React, { useState, useEffect } from 'react';
import { Card, Button, Select, Input } from '../components/ui';
import { reportAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './AttendeesReportPage.css';

const AttendeesReportPage = () => {
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Filters
  const [eventType, setEventType] = useState('all');
  const [eventName, setEventName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  useEffect(() => {
    fetchReport();
  }, []);

  const fetchReport = async () => {
    try {
      setLoading(true);
      setError('');
      
      const filters = {};
      if (eventType !== 'all') filters.eventType = eventType;
      if (eventName) filters.eventName = eventName;
      if (startDate) filters.startDate = startDate;
      if (endDate) filters.endDate = endDate;

      const response = await reportAPI.getAttendeesReport(filters);
      if (response.success) {
        setReportData(response);
      } else {
        setError(response.message || 'Failed to fetch report');
      }
    } catch (err) {
      console.error('Error fetching report:', err);
      setError(err.message || 'Failed to fetch report');
    } finally {
      setLoading(false);
    }
  };

  const handleApplyFilters = () => {
    fetchReport();
  };

  const handleClearFilters = () => {
    setEventType('all');
    setEventName('');
    setStartDate('');
    setEndDate('');
    setTimeout(() => fetchReport(), 100);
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

  const getEventTypeLabel = (type) => {
    const labels = {
      bazaar: 'Bazaar',
      trip: 'Trip',
      workshop: 'Workshop',
      gymSession: 'Gym Session',
      conference: 'Conference'
    };
    return labels[type] || type;
  };

  return (
    <div className="attendees-report-page">
      <div className="page-header">
        <h1>Attendees Report</h1>
        <p>View total number of attendees in events with filtering options</p>
      </div>

      <Card variant="default" padding="lg" className="filters-card">
        <h2>Filters</h2>
        <div className="filters-grid">
          <div className="filter-group">
            <label>Event Type</label>
            <Select
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
              options={[
                { value: 'all', label: 'All Types' },
                { value: 'bazaar', label: 'Bazaar' },
                { value: 'trip', label: 'Trip' },
                { value: 'workshop', label: 'Workshop' },
                { value: 'gymSession', label: 'Gym Session' },
                { value: 'conference', label: 'Conference' }
              ]}
            />
          </div>
          <div className="filter-group">
            <label>Event Name</label>
            <Input
              type="text"
              placeholder="Search by event name..."
              value={eventName}
              onChange={(e) => setEventName(e.target.value)}
              icon={<Icons.search />}
            />
          </div>
          <div className="filter-group">
            <label>Start Date</label>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div className="filter-group">
            <label>End Date</label>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
        </div>
        <div className="filter-actions">
          <Button variant="primary" onClick={handleApplyFilters} loading={loading}>
            <Icons.search size={16} style={{ marginRight: '0.5rem' }} />
            Apply Filters
          </Button>
          <Button variant="secondary" onClick={handleClearFilters}>
            Clear Filters
          </Button>
        </div>
      </Card>

      {error && (
        <Card variant="danger" padding="md" className="message-card">
          <Icons.error size={20} style={{ marginRight: '0.5rem' }} />
          {error}
        </Card>
      )}

      {loading ? (
        <div className="loading-state">
          <Icons.loading size={48} />
          <p>Loading report...</p>
        </div>
      ) : reportData ? (
        <>
          {/* Summary Cards */}
          <div className="summary-grid">
            <Card variant="default" padding="lg" className="summary-card">
              <Icons.calendar size={32} />
              <div>
                <h3>Total Events</h3>
                <p>{reportData.totals.totalEvents}</p>
              </div>
            </Card>
            <Card variant="default" padding="lg" className="summary-card">
              <Icons.people size={32} />
              <div>
                <h3>Total Attendees</h3>
                <p>{reportData.totals.totalAttendees}</p>
              </div>
            </Card>
            <Card variant="default" padding="lg" className="summary-card">
              <Icons.check size={32} />
              <div>
                <h3>Registered</h3>
                <p>{reportData.totals.totalRegistered}</p>
              </div>
            </Card>
            <Card variant="default" padding="lg" className="summary-card">
              <Icons.star size={32} />
              <div>
                <h3>Attended</h3>
                <p>{reportData.totals.totalAttended}</p>
              </div>
            </Card>
          </div>

          {/* Type Summary */}
          {reportData.typeSummary && reportData.typeSummary.length > 0 && (
            <Card variant="default" padding="lg" className="type-summary-card">
              <h2>Summary by Event Type</h2>
              <div className="type-summary-grid">
                {reportData.typeSummary.map(type => (
                  <div key={type.type} className="type-summary-item">
                    <h4>{getEventTypeLabel(type.type)}</h4>
                    <p>{type.count} events</p>
                    <p className="attendees-count">{type.attendees} attendees</p>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Events Table */}
          <Card variant="default" padding="lg" className="events-table-card">
            <h2>Events Details ({reportData.events.length})</h2>
            {reportData.events.length === 0 ? (
              <div className="empty-state">
                <Icons.calendar size={48} />
                <p>No events found matching your filters</p>
              </div>
            ) : (
              <div className="events-table">
                <table>
                  <thead>
                    <tr>
                      <th>Event Name</th>
                      <th>Type</th>
                      <th>Start Date</th>
                      <th>Total Attendees</th>
                      <th>Registered</th>
                      <th>Attended</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reportData.events.map(event => (
                      <tr key={event.eventId}>
                        <td>{event.eventName}</td>
                        <td>
                          <span className="event-type-badge">{getEventTypeLabel(event.eventType)}</span>
                        </td>
                        <td>{formatDate(event.startDate)}</td>
                        <td className="number-cell">{event.totalAttendees}</td>
                        <td className="number-cell">{event.registered}</td>
                        <td className="number-cell">{event.attended}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      ) : null}
    </div>
  );
};

export default AttendeesReportPage;

