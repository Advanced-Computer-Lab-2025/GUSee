import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Button, Modal, Input } from '../components/ui';
import { specialEventAPI, exportAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './SpecialEventsListPage.css';

const SpecialEventsListPage = () => {
  const navigate = useNavigate();
  const [specialEvents, setSpecialEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editFormData, setEditFormData] = useState({
    name: '',
    type: '',
    date: '',
    time: '',
    location: '',
    description: '',
    capacity: '',
    registrationDeadlineDate: '',
    registrationDeadlineTime: ''
  });
  const [editErrors, setEditErrors] = useState({});
  const [updating, setUpdating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState({});

  useEffect(() => {
    fetchSpecialEvents();
  }, []);

  const fetchSpecialEvents = async () => {
    try {
      setLoading(true);
      const response = await specialEventAPI.getMyEvents();
      if (response.success) {
        setSpecialEvents(response.specialEvents || []);
      } else {
        setError('Failed to fetch special events');
      }
    } catch (err) {
      console.error('Error fetching special events:', err);
      setError(err.message || 'Failed to fetch special events');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (event) => {
    setSelectedEvent(event);
    // Pre-fill form with event data
    const eventDate = new Date(event.date);
    const deadlineDate = new Date(event.registrationDeadline);
    setEditFormData({
      name: event.name,
      type: event.type,
      date: eventDate.toISOString().split('T')[0],
      time: event.time || '',
      location: event.location,
      description: event.description,
      capacity: event.capacity.toString(),
      registrationDeadlineDate: deadlineDate.toISOString().split('T')[0],
      registrationDeadlineTime: deadlineDate.toTimeString().slice(0, 5)
    });
    setEditErrors({});
    setShowEditModal(true);
  };

  const combineDateTime = (date, time) => {
    if (!date || !time) return null;
    return new Date(`${date}T${time}`);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!selectedEvent) return;

    // Basic validation
    const newErrors = {};
    if (!editFormData.name.trim()) newErrors.name = 'Name is required';
    if (!editFormData.type.trim()) newErrors.type = 'Type is required';
    if (!editFormData.location.trim()) newErrors.location = 'Location is required';
    if (!editFormData.capacity || parseInt(editFormData.capacity) < 1) {
      newErrors.capacity = 'Capacity must be at least 1';
    }
    if (!editFormData.date) newErrors.date = 'Date is required';
    if (!editFormData.time) newErrors.time = 'Time is required';
    if (!editFormData.registrationDeadlineDate) newErrors.registrationDeadlineDate = 'Deadline date is required';
    if (!editFormData.registrationDeadlineTime) newErrors.registrationDeadlineTime = 'Deadline time is required';

    setEditErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    try {
      setUpdating(true);
      const eventDate = combineDateTime(editFormData.date, editFormData.time);
      const deadline = combineDateTime(editFormData.registrationDeadlineDate, editFormData.registrationDeadlineTime);

      await specialEventAPI.update(selectedEvent.id, {
        name: editFormData.name.trim(),
        type: editFormData.type.trim(),
        date: eventDate.toISOString(),
        time: editFormData.time.trim(),
        location: editFormData.location.trim(),
        description: editFormData.description.trim(),
        capacity: parseInt(editFormData.capacity),
        registrationDeadline: deadline.toISOString()
      });

      setShowEditModal(false);
      setSelectedEvent(null);
      fetchSpecialEvents();
    } catch (err) {
      console.error('Error updating special event:', err);
      alert(err.message || 'Failed to update special event');
    } finally {
      setUpdating(false);
    }
  };

  const handleDelete = (event) => {
    setSelectedEvent(event);
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    if (!selectedEvent) return;

    try {
      setDeleting(true);
      await specialEventAPI.delete(selectedEvent.id);
      setShowDeleteModal(false);
      setSelectedEvent(null);
      fetchSpecialEvents();
    } catch (err) {
      console.error('Error deleting special event:', err);
      alert(err.message || 'Failed to delete special event');
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = async (eventId, eventName) => {
    try {
      setExporting(prev => ({ ...prev, [eventId]: true }));
      await exportAPI.exportEventRegistrations('specialEvent', eventId);
    } catch (err) {
      console.error('Error exporting registrations:', err);
      alert(err.message || 'Failed to export registrations');
    } finally {
      setExporting(prev => ({ ...prev, [eventId]: false }));
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });
  };

  const formatDateTime = (dateString, timeString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    const formattedDate = date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });
    return timeString ? `${formattedDate} at ${timeString}` : formattedDate;
  };

  const canEdit = (event) => {
    const now = new Date();
    const deadline = new Date(event.registrationDeadline);
    return deadline > now;
  };

  const canDelete = (event) => {
    return event.registeredCount === 0;
  };

  if (loading) {
    return (
      <div className="special-events-list-page">
        <Card>
          <Card.Content>
            <p>Loading special events...</p>
          </Card.Content>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="special-events-list-page">
        <Card>
          <Card.Content>
            <p className="error-message">{error}</p>
            <Button onClick={fetchSpecialEvents}>Retry</Button>
          </Card.Content>
        </Card>
      </div>
    );
  }

  return (
    <div className="special-events-list-page">
      <div className="page-header">
        <h1>My Special Events</h1>
        <Button
          variant="primary"
          onClick={() => navigate('/event-office/create-special-event')}
        >
          <Icons.plus size={16} style={{ marginRight: '0.5rem' }} />
          Create New Special Event
        </Button>
      </div>

      {specialEvents.length === 0 ? (
        <Card>
          <Card.Content>
            <p className="empty-state">No special events created yet.</p>
            <Button
              variant="primary"
              onClick={() => navigate('/event-office/create-special-event')}
            >
              Create Your First Special Event
            </Button>
          </Card.Content>
        </Card>
      ) : (
        <div className="events-grid">
          {specialEvents.map((event) => (
            <Card key={event.id} className="event-card">
              <Card.Header>
                <Card.Title>{event.name}</Card.Title>
                <Card.Description>{event.type}</Card.Description>
              </Card.Header>
              <Card.Content>
                <div className="event-details">
                  <div className="detail-row">
                    <span className="detail-label">Date & Time:</span>
                    <span className="detail-value">{formatDateTime(event.date, event.time)}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Location:</span>
                    <span className="detail-value">{event.location}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Registration Deadline:</span>
                    <span className="detail-value">{formatDateTime(event.registrationDeadline, '')}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Capacity:</span>
                    <span className="detail-value">
                      {event.registeredCount} / {event.capacity} registered
                    </span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Status:</span>
                    <span className={`status-badge status-${event.status}`}>
                      {event.status}
                    </span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Description:</span>
                    <span className="detail-value description-text">{event.description}</span>
                  </div>
                </div>

                <div className="event-actions">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleExport(event.id, event.name)}
                    disabled={exporting[event.id]}
                    loading={exporting[event.id]}
                  >
                    <Icons.download size={16} style={{ marginRight: '0.25rem' }} />
                    Export Registrations
                  </Button>
                  {canEdit(event) && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleEdit(event)}
                    >
                      <Icons.edit size={16} style={{ marginRight: '0.25rem' }} />
                      Edit
                    </Button>
                  )}
                  {canDelete(event) && (
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => handleDelete(event)}
                    >
                      <Icons.delete size={16} style={{ marginRight: '0.25rem' }} />
                      Delete
                    </Button>
                  )}
                </div>
              </Card.Content>
            </Card>
          ))}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={showDeleteModal}
        onClose={() => {
          setShowDeleteModal(false);
          setSelectedEvent(null);
        }}
        title="Delete Special Event"
      >
        {selectedEvent && (
          <div>
            <p>Are you sure you want to delete "{selectedEvent.name}"?</p>
            {selectedEvent.registeredCount > 0 && (
              <p className="warning-text">
                Warning: This event has {selectedEvent.registeredCount} registered user(s). 
                You cannot delete events with registrations.
              </p>
            )}
            <div className="modal-actions">
              <Button
                variant="danger"
                onClick={confirmDelete}
                loading={deleting}
                disabled={deleting || selectedEvent.registeredCount > 0}
              >
                Delete
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setShowDeleteModal(false);
                  setSelectedEvent(null);
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Edit Modal */}
      <Modal
        isOpen={showEditModal}
        onClose={() => {
          setShowEditModal(false);
          setSelectedEvent(null);
          setEditErrors({});
        }}
        title="Edit Special Event"
      >
        {selectedEvent && (
          <form onSubmit={handleEditSubmit}>
            <div className="modal-content">
              <Input
                label="Event Name"
                name="name"
                value={editFormData.name}
                onChange={(e) => setEditFormData(prev => ({ ...prev, name: e.target.value }))}
                error={editErrors.name}
                required
              />

              <Input
                label="Event Type"
                name="type"
                value={editFormData.type}
                onChange={(e) => setEditFormData(prev => ({ ...prev, type: e.target.value }))}
                error={editErrors.type}
                required
              />

              <div className="form-row">
                <Input
                  label="Location"
                  name="location"
                  value={editFormData.location}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, location: e.target.value }))}
                  error={editErrors.location}
                  required
                />
                <Input
                  label="Capacity"
                  name="capacity"
                  type="number"
                  min="1"
                  value={editFormData.capacity}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, capacity: e.target.value }))}
                  error={editErrors.capacity}
                  required
                />
              </div>

              <div className="form-row">
                <Input
                  label="Event Date"
                  name="date"
                  type="date"
                  value={editFormData.date}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, date: e.target.value }))}
                  error={editErrors.date}
                  required
                />
                <Input
                  label="Event Time"
                  name="time"
                  type="time"
                  value={editFormData.time}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, time: e.target.value }))}
                  error={editErrors.time}
                  required
                />
              </div>

              <div className="form-row">
                <Input
                  label="Registration Deadline Date"
                  name="registrationDeadlineDate"
                  type="date"
                  value={editFormData.registrationDeadlineDate}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, registrationDeadlineDate: e.target.value }))}
                  error={editErrors.registrationDeadlineDate}
                  required
                />
                <Input
                  label="Registration Deadline Time"
                  name="registrationDeadlineTime"
                  type="time"
                  value={editFormData.registrationDeadlineTime}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, registrationDeadlineTime: e.target.value }))}
                  error={editErrors.registrationDeadlineTime}
                  required
                />
              </div>

              <div className="form-group">
                <label className="input-label">Description</label>
                <textarea
                  name="description"
                  value={editFormData.description}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, description: e.target.value }))}
                  rows={4}
                  className="textarea"
                  required
                />
              </div>

              <div className="modal-actions">
                <Button
                  type="submit"
                  variant="primary"
                  loading={updating}
                  disabled={updating}
                >
                  Update
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setShowEditModal(false);
                    setSelectedEvent(null);
                    setEditErrors({});
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

export default SpecialEventsListPage;
