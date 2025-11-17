// components/GymSessionManagement.jsx
import React, { useState, useEffect } from 'react';
import CreateGymSession from './CreateGymSession';
import { Calendar, momentLocalizer, Views } from 'react-big-calendar';
import moment from 'moment';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import 'react-big-calendar/lib/addons/dragAndDrop/styles.css';
import { eventAPI } from '../services/api';
import "../styles/GymSessions.css";
import "../styles/GymSessionsCalendar.css";
import RoleSelectionModal from './RoleSelectionModal';

const localizer = momentLocalizer(moment);

const GymSessionManagement = ({ refreshTrigger, onRefresh }) => {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [error, setError] = useState('');
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [selectedRoles, setSelectedRoles] = useState([]);
  const [currentSessionForRoles, setCurrentSessionForRoles] = useState(null);
  const [view, setView] = useState('calendar'); // 'calendar' or 'list'
  const [selectedSession, setSelectedSession] = useState(null);
  const [currentView, setCurrentView] = useState('week'); // Add this state
  const [currentDate, setCurrentDate] = useState(new Date());
  // Editing a session
  const [editingSession, setEditingSession] = useState(null);
  const [editForm, setEditForm] = useState({
    name: '',
    type: '',
    date: '',
    startTime: '',
    endTime: '',
    duration: '',
    maxParticipants: '',
    location: '',
    instructor: '',
    description: '',
  });

  const loadSessions = async () => {
    try {
      setLoading(true);
      setError('');
      console.log('🔄 Loading gym sessions...');
      const response = await eventAPI.getGymSessions();
      console.log('✅ Gym sessions response:', response);
      
      // Check if response has sessions array
      if (response && Array.isArray(response.sessions)) {
        setSessions(response.sessions);
        console.log(`✅ Loaded ${response.sessions.length} sessions`);
      } else if (response && Array.isArray(response)) {
        // Handle case where response is directly the array
        setSessions(response);
        console.log(`✅ Loaded ${response.length} sessions (direct array)`);
      } else {
        console.warn('⚠️ Unexpected response format:', response);
        setSessions([]);
        setError('Unexpected response format from server');
      }
    } catch (error) {
      console.error('❌ Error loading gym sessions:', error);
      setError(`Failed to load gym sessions: ${error.message}`);
      setSessions([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSessions();
  }, [refreshTrigger]);

  const handleCreateSuccess = () => {
    console.log('✅ Gym session created, reloading data...');
    setShowCreateForm(false);
    loadSessions();
    if (onRefresh) onRefresh();
  };

  const handleExportRegistrations = async (eventId, eventName) => {
    try {
      setLoading(true);
      await eventAPI.exportRegistrations(eventId, eventName);
      alert(`Registrations for ${eventName} exported successfully!`);
    } catch (error) {
      console.error('Error exporting registrations:', error);
      alert(`Error exporting registrations: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleManageRoles = async (selectedRoles) => {
    if (!currentSessionForRoles) return;
    
    try {
      setLoading(true);
      
      const { sessionId, sessionName } = currentSessionForRoles;
      
      // Update the selected roles in state
      setSelectedRoles(selectedRoles);
      
      // Call API to update gym session roles in backend
      await eventAPI.updateGymSessionRoles(sessionId, { allowedRoles: selectedRoles });
      
      console.log('Successfully updated allowed roles for gym session:', sessionId, selectedRoles);
      
      // Show success message
      alert(`✅ Roles updated successfully for "${sessionName}"!\n\nSelected roles: ${selectedRoles.join(', ') || 'None'}`);
      
      // Refresh the sessions list
      loadSessions();
      
    } catch (error) {
      console.error('Error updating gym session roles:', error);
      
      // Revert local state if API call fails
      setSelectedRoles([]);
      
      alert(`❌ Error updating roles: ${error.message}`);
    } finally {
      setLoading(false);
      setIsRoleModalOpen(false);
      setCurrentSessionForRoles(null);
    }
  };
  const handleEditClick = (session) => {
    setEditingSession(session);
  
    const dateForInput = session.date
      ? new Date(session.date).toISOString().slice(0, 10)
      : '';
  
    setEditForm({
      name: session.name || '',
      type: session.type || '',
      date: dateForInput,
      startTime: session.startTime || '',
      endTime: session.endTime || '',
      duration: session.duration || '',
      maxParticipants: session.maxParticipants || '',
      location: session.location || '',
      instructor: session.instructor || '',
      description: session.description || '',
    });
  };
  
  const handleEditFormChange = (e) => {
    const { name, value } = e.target;
    setEditForm(prev => ({
      ...prev,
      [name]:
        name === 'duration' || name === 'maxParticipants'
          ? value === '' ? '' : Number(value)
          : value,
    }));
  };
  
  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
  
    try {
      const payload = {
        date: editForm.date,                // "YYYY-MM-DD"
        startTime: editForm.startTime,      // "HH:MM"
        endTime: editForm.endTime,          // "HH:MM"
        duration: Number(editForm.duration) // minutes
      };
  
      await eventAPI.updateGymSession(editingSession._id, payload);
  
      alert('Gym session updated successfully!');
      setEditingSession(null);
      await loadSessions();
    } catch (error) {
      console.error('Error updating gym session:', error);
      alert(`Error updating gym session: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };
  
  
  
  const handleCancelEditForm = () => {
    setEditingSession(null);
  };
  
  const handleCancelSession = async (sessionId, name) => {
    if (!window.confirm(`Are you sure you want to cancel the gym session "${name}"?`)) {
      return;
    }
  
    try {
      setLoading(true);
      setError('');
  
      console.log('🔄 Cancelling session:', sessionId);
      const res = await eventAPI.cancelGymSession(sessionId);
      console.log('✅ Cancel response:', res);
  
      const updatedSession = res.session || res;
  
      if (!updatedSession || !updatedSession._id) {
        alert('Cancel succeeded but response did not contain updated session');
        return;
      }
  
      setSessions(prev =>
        prev.map(s => (s._id === updatedSession._id ? updatedSession : s))
      );
  
      alert('Gym session cancelled successfully!');
    } catch (err) {
      console.error('❌ Error cancelling gym session:', err);
      setError(err.message || 'Failed to cancel gym session');
      alert(`Error cancelling gym session: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };
  
  

// Convert gym sessions to calendar events
const calendarEvents = sessions.map(session => {
  const sessionDate = new Date(session.date);
  const [startHour, startMinute] = session.startTime.split(':').map(Number);
  const [endHour, endMinute] = session.endTime.split(':').map(Number);
  
  const startDateTime = new Date(sessionDate);
  startDateTime.setHours(startHour, startMinute, 0, 0);
  
  const endDateTime = new Date(sessionDate);
  endDateTime.setHours(endHour, endMinute, 0, 0);

  return {
    id: session._id,
    title: `${session.name} (${session.type})`,
    start: startDateTime,
    end: endDateTime,
    resource: session,
    type: session.type,
    instructor: session.instructor,
    location: session.location,
    capacity: `${session.currentParticipants || 0}/${session.maxParticipants}`,
    status: session.status
  };
});

// Handle calendar event click
const handleSelectEvent = (event) => {
  setSelectedSession(event.resource);
};

// Handle time slot click (for creating new sessions)
const handleSelectSlot = (slotInfo) => {
  console.log('Selected time slot:', slotInfo);
  // You could use this to pre-fill the create form with the selected time
};

// Custom event styling
const eventStyleGetter = (event) => {
  const typeColors = {
    yoga: '#4CAF50',
    pilates: '#2196F3',
    aerobics: '#FF9800',
    zumba: '#E91E63',
    cross_circuit: '#9C27B0',
    kick_boxing: '#F44336',
    default: '#607D8B'
  };

  const backgroundColor = typeColors[event.type] || typeColors.default;

  return {
    style: {
      backgroundColor,
      borderRadius: '5px',
      opacity: 0.8,
      color: 'white',
      border: '0px',
      display: 'block'
    }
  };
};

// Session type legend
const sessionTypes = [
  { type: 'yoga', color: '#4CAF50', label: 'Yoga' },
  { type: 'pilates', color: '#2196F3', label: 'Pilates' },
  { type: 'aerobics', color: '#FF9800', label: 'Aerobics' },
  { type: 'zumba', color: '#E91E63', label: 'Zumba' },
  { type: 'cross_circuit', color: '#9C27B0', label: 'Cross Circuit' },
  { type: 'kick_boxing', color: '#F44336', label: 'Kick Boxing' }
];

  // Debug: Log current state
  useEffect(() => {
    console.log('📊 Current sessions state:', {
      loading,
      error,
      sessionsCount: sessions.length,
      sessions
    });
  }, [sessions, loading, error]);

  if (showCreateForm) {
    return (
      <CreateGymSession 
        onSuccess={handleCreateSuccess}
        onCancel={() => setShowCreateForm(false)}
      />
    );
  }

  return (
    <div className="gym-session-management">
    <div className="management-header">
        <h2>🏋️ Gym Session Management</h2>
        <div className="header-actions">
          <button 
            onClick={() => setShowCreateForm(true)}
            className="btn-primary"
          >
            ➕ Create New Session
          </button>
          <div className="view-toggle">
            <button 
              onClick={() => setView('calendar')}
              className={view === 'calendar' ? 'btn-primary' : 'btn-secondary'}
            >
              📅 Calendar View
            </button>
            <button 
              onClick={() => setView('list')}
              className={view === 'list' ? 'btn-primary' : 'btn-secondary'}
            >
              📋 List View
            </button>
          </div>
        </div>
      </div>

      <div className="management-actions">
        <button onClick={loadSessions} className="btn-secondary">
          🔄 Refresh
        </button>
        <span className="session-count">
          📊 Total Sessions: <strong>{sessions.length}</strong>
        </span>
      </div>

            {/* Session Type Legend */}
      <div className="session-legend">
        <h4>Session Types:</h4>
        <div className="legend-items">
          {sessionTypes.map(st => (
            <div key={st.type} className="legend-item">
              <span 
                className="type-color" 
                style={{ backgroundColor: st.color }}
              ></span>
              <span>{st.label}</span>
            </div>
          ))}
        </div>
      </div>

      {error && (
        <div className="error-message">
          ❌ {error}
          <div style={{ marginTop: '10px', fontSize: '14px' }}>
            <button onClick={loadSessions} className="btn-secondary" style={{ fontSize: '12px' }}>
              Retry
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="loading-state">
          <div className="management-spinner"></div>
          <p>Loading gym sessions...</p>
        </div>
      ) : sessions.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">🏋️</div>
          <h3>No Gym Sessions Found</h3>
          <p>Create your first gym session to get started!</p>
          <button 
            onClick={() => setShowCreateForm(true)}
            className="btn-primary"
          >
            Create Your First Session
          </button>
        </div>
      ) : view === 'calendar' ? (
        <div className="calendar-container">
        <Calendar
          localizer={localizer}
          events={calendarEvents}
          startAccessor="start"
          endAccessor="end"
          style={{ height: '100%', minHeight: '600px' }}
          eventPropGetter={eventStyleGetter}
          onSelectEvent={handleSelectEvent}
          onSelectSlot={handleSelectSlot}
          selectable
          views={['month', 'week', 'day', 'agenda']}
          view={currentView}
          onView={setCurrentView}
          onNavigate={setCurrentDate} // This handles back/next buttons
          date={currentDate} // This controls the current displayed date
          popup
          step={30}
          timeslots={2}
        />
      </div>
      ) : (
        <div className="sessions-grid">
          {sessions.map(session => {
            // Determine event status based on dates
            const getEventStatus = () => {
              const now = new Date();
              const sessionDate = new Date(session.date);
              const startTime = session.startTime;
              const endTime = session.endTime;

              // Create full datetime objects for comparison
              const sessionStart = new Date(sessionDate);
              const sessionEnd = new Date(sessionDate);

              // Parse time strings and set hours/minutes
              const [startHour, startMin] = startTime.split(':').map(Number);
              const [endHour, endMin] = endTime.split(':').map(Number);

              sessionStart.setHours(startHour, startMin, 0, 0);
              sessionEnd.setHours(endHour, endMin, 0, 0);

              if (now >= sessionStart && now <= sessionEnd) {
                return 'Live';
              } else if (now < sessionStart) {
                return 'Upcoming';
              } else {
                return 'Archived';
              }
            };

            const eventStatus = getEventStatus();

            return (
              <div key={session._id} className="session-card">
                <div className="event-status-label">
                  <span className={`event-status ${eventStatus.toLowerCase()}`}>
                    {eventStatus}
                  </span>
                </div>
                <div className="session-header">
                  <span className="session-type-emoji">
                    {session.type === 'yoga' ? '🧘' :
                     session.type === 'pilates' ? '💪' :
                     session.type === 'aerobics' ? '🏃' :
                     session.type === 'zumba' ? '💃' :
                     session.type === 'cross_circuit' ? '⚡' :
                     session.type === 'kick_boxing' ? '🥊' : '🏋️'}
                  </span>
                  <h3>{session.name}</h3>
                </div>
              
              <div className="session-details">
                <div className="detail-row">
                  <span className="detail-label">📅 Date:</span>
                  <span className="detail-value">
                    {new Date(session.date).toLocaleDateString()}
                  </span>
                </div>
                
                <div className="detail-row">
                  <span className="detail-label">⏰ Time:</span>
                  <span className="detail-value">{session.startTime} - {session.endTime}</span>
                </div>
                
                <div className="detail-row">
                  <span className="detail-label">⏱️ Duration:</span>
                  <span className="detail-value">{session.duration} minutes</span>
                </div>
                
                <div className="detail-row">
                  <span className="detail-label">📍 Location:</span>
                  <span className="detail-value">{session.location}</span>
                </div>
                
                <div className="detail-row">
                  <span className="detail-label">👥 Capacity:</span>
                  <span className="detail-value">
                    {session.currentParticipants || 0} / {session.maxParticipants}
                  </span>
                </div>
                
                {session.instructor && (
                  <div className="detail-row">
                    <span className="detail-label">👨‍🏫 Instructor:</span>
                    <span className="detail-value">{session.instructor}</span>
                  </div>
                )}
                
                {session.description && (
                  <div className="detail-row full-width">
                    <span className="detail-label">📝 Description:</span>
                    <span className="detail-value">{session.description}</span>
                  </div>
                )}
              </div>
              <div className="session-actions">
  <button
    onClick={() => handleEditClick(session)}
    className="btn-secondary"
    title="Edit this gym session"
  >
    ✏️ Edit
  </button>

  <button
    onClick={() => handleCancelSession(session._id, session.name)}
    className="archive-btn"
    disabled={session.status === 'cancelled'}
    title="Cancel this gym session"
  >
    {session.status === 'cancelled' ? 'Cancelled' : '❌ Cancel'}
  </button>

  <button
    onClick={() => handleExportRegistrations(session._id, session.name)}
    className="btn-secondary"
    title="Export registrations for this gym session"
  >
    📊 Export Registrations
  </button>

  <button
    onClick={() => {
      setCurrentSessionForRoles({
        sessionId: session._id,
        sessionName: session.name
      });
      setIsRoleModalOpen(true);
    }}
    className="role-btn"
    title="Manage which roles can register for this gym session"
  >
    👥 Manage Roles
  </button>
</div>

            </div>
            );
          })}
        </div>
      )}

            {/* Session Details Modal */}
      {selectedSession && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>{selectedSession.name}</h3>
              <button onClick={() => setSelectedSession(null)}>×</button>
            </div>
            <div className="modal-body">
              <p><strong>Type:</strong> {selectedSession.type}</p>
              <p><strong>Instructor:</strong> {selectedSession.instructor}</p>
              <p><strong>Date:</strong> {new Date(selectedSession.date).toLocaleDateString()}</p>
              <p><strong>Time:</strong> {selectedSession.startTime} - {selectedSession.endTime}</p>
              <p><strong>Location:</strong> {selectedSession.location}</p>
              <p><strong>Capacity:</strong> {selectedSession.currentParticipants || 0}/{selectedSession.maxParticipants}</p>
              {selectedSession.description && (
                <p><strong>Description:</strong> {selectedSession.description}</p>
              )}
              <div className="modal-actions">
                <button 
                  onClick={() => handleExportRegistrations(selectedSession._id, selectedSession.name)}
                  className="btn-secondary"
                >
                  📊 Export Registrations
                </button>
                <button 
                  onClick={() => {
                    setCurrentSessionForRoles({
                      sessionId: selectedSession._id,
                      sessionName: selectedSession.name
                    });
                    setIsRoleModalOpen(true);
                    setSelectedSession(null);
                  }}
                  className="role-btn"
                >
                  👥 Manage Roles
                </button>
                <button 
                  onClick={() => setSelectedSession(null)}
                  className="btn-primary"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Role Selection Modal */}
      {isRoleModalOpen && (
        <RoleSelectionModal
          isOpen={isRoleModalOpen}
          onClose={() => {
            setIsRoleModalOpen(false);
            setCurrentSessionForRoles(null);
          }}
          onSave={handleManageRoles}
          initialSelectedRoles={selectedRoles}
        />
      )}
         {editingSession && (
  <div className="modal-overlay">
    <div className="modal-content">
      <div className="modal-header">
        <h3>Edit Gym Session: {editingSession.name}</h3>
        <button onClick={handleCancelEditForm}>×</button>
      </div>

      <div className="modal-body">
        <form onSubmit={handleEditSubmit}>
          <div className="form-group">
            <input
              type="text"
              name="name"
              placeholder="Session Name"
              value={editForm.name}
              onChange={handleEditFormChange}
              required
            />
          </div>

          <div className="form-group">
            <label>Type</label>
            <select
              name="type"
              value={editForm.type}
              onChange={handleEditFormChange}
              required
              disabled
            >
              <option value="">Select type</option>
              <option value="yoga">Yoga</option>
              <option value="pilates">Pilates</option>
              <option value="aerobics">Aerobics</option>
              <option value="zumba">Zumba</option>
              <option value="cross_circuit">Cross Circuit</option>
              <option value="kick_boxing">Kick Boxing</option>
            </select>
          </div>

          <div className="form-group">
            <label>Date</label>
            <input
              type="date"
              name="date"
              value={editForm.date}
              onChange={handleEditFormChange}
              required
            />
          </div>

          <div className="form-group">
            <label>Start Time</label>
            <input
              type="time"
              name="startTime"
              value={editForm.startTime}
              onChange={handleEditFormChange}
              required
            />
          </div>

          <div className="form-group">
            <label>End Time</label>
            <input
              type="time"
              name="endTime"
              value={editForm.endTime}
              onChange={handleEditFormChange}
              required
            />
          </div>

          <div className="form-group">
            <label>Duration (minutes)</label>
            <input
              type="number"
              name="duration"
              min="15"
              value={editForm.duration}
              onChange={handleEditFormChange}
              required
            />
          </div>

          <div className="form-group">
            <label>Max Participants</label>
            <input
              type="number"
              name="maxParticipants"
              min="1"
              value={editForm.maxParticipants}
              onChange={handleEditFormChange}
              required
              disabled
            />
          </div>

          <div className="form-group">
            <input
              type="text"
              name="location"
              placeholder="Location"
              value={editForm.location}
              onChange={handleEditFormChange}
              disabled
            />
          </div>

          <div className="form-group">
            <input
              type="text"
              name="instructor"
              placeholder="Instructor"
              value={editForm.instructor}
              onChange={handleEditFormChange}
              disabled
            />
          </div>

          <div className="form-group">
            <textarea
              name="description"
              placeholder="Description"
              rows="3"
              value={editForm.description}
              onChange={handleEditFormChange}
              disabled
            />
          </div>

          <div className="modal-actions">
            <button type="submit" disabled={loading} className="btn-primary">
              {loading ? 'Updating...' : 'Update Session'}
            </button>
            <button
              type="button"
              onClick={handleCancelEditForm}
              className="btn-secondary"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
)}


    </div>
  );
};

export default GymSessionManagement;