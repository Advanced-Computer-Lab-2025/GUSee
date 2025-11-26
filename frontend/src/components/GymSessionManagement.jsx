// components/GymSessionManagement.jsx
import React, { useState, useEffect } from 'react';
import CreateGymSession from './CreateGymSession';
import { eventAPI } from '../services/api';
import RoleSelectionModal from './RoleSelectionModal';
import '../styles/GymSessions.css';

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
  const [currentDate, setCurrentDate] = useState(new Date());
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
      
      const API_ROOT = (import.meta?.env?.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '');
      const sessionId = localStorage.getItem('sessionId') || '';
      
      const response = await fetch(`${API_ROOT}/api/events/gym-sessions`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId,
          'x-session-id': sessionId,
          'Authorization': `Session ${sessionId}`
        },
        credentials: 'include'
      });
      
      if (!response.ok) {
        throw new Error(`Failed to fetch gym sessions: ${response.status}`);
      }
      
      const data = await response.json();
      console.log('✅ Gym sessions response:', data);
      
      // Handle different response formats
      let sessionsData = [];
      if (data && Array.isArray(data.sessions)) {
        sessionsData = data.sessions;
        console.log('📋 Found sessions in data.sessions:', sessionsData.length);
      } else if (data && Array.isArray(data)) {
        sessionsData = data;
        console.log('📋 Found sessions as direct array:', sessionsData.length);
      } else if (data && data.gymSessions && Array.isArray(data.gymSessions)) {
        sessionsData = data.gymSessions;
        console.log('📋 Found sessions in data.gymSessions:', sessionsData.length);
      } else {
        console.warn('⚠️ Unexpected response format:', data);
        sessionsData = [];
      }
      
      // Show all sessions (including cancelled) - user can see them in calendar
      // Only filter out null/undefined sessions
      const validSessions = sessionsData.filter(s => s && s._id);
      
      console.log(`✅ Setting ${validSessions.length} sessions to state`);
      console.log('📅 Sample session:', validSessions[0]);
      setSessions(validSessions);
      console.log(`✅ Loaded ${validSessions.length} sessions (including cancelled/archived)`);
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
      setSelectedRoles(selectedRoles);
      await eventAPI.updateGymSessionRoles(sessionId, { allowedRoles: selectedRoles });
      alert(`✅ Roles updated successfully for "${sessionName}"!\n\nSelected roles: ${selectedRoles.join(', ') || 'None'}`);
      loadSessions();
    } catch (error) {
      console.error('Error updating gym session roles:', error);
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
      [name]: name === 'duration' || name === 'maxParticipants'
        ? value === '' ? '' : Number(value)
        : value,
    }));
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = {
        date: editForm.date,
        startTime: editForm.startTime,
        endTime: editForm.endTime,
        duration: Number(editForm.duration)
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
      const res = await eventAPI.cancelGymSession(sessionId);
      const updatedSession = res.session || res;
      if (!updatedSession || !updatedSession._id) {
        alert('Cancel succeeded but response did not contain updated session');
        return;
      }
      setSessions(prev => prev.map(s => (s._id === updatedSession._id ? updatedSession : s)));
      alert('Gym session cancelled successfully!');
    } catch (err) {
      console.error('❌ Error cancelling gym session:', err);
      setError(err.message || 'Failed to cancel gym session');
      alert(`Error cancelling gym session: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Calendar helper functions
  const getDaysInMonth = (date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();
    
    const days = [];
    // Add empty cells for days before the first day of the month
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null);
    }
    // Add all days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      days.push(new Date(year, month, day));
    }
    return days;
  };

  const getSessionsForDate = (date) => {
    if (!date) return [];
    const dateStr = date.toISOString().split('T')[0];
    return sessions.filter(session => {
      const sessionDate = new Date(session.date);
      const sessionDateStr = sessionDate.toISOString().split('T')[0];
      return sessionDateStr === dateStr;
    });
  };

  const formatTime = (timeString) => {
    if (!timeString) return '';
    const [hours, minutes] = timeString.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour % 12 || 12;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  const getSessionTypeColor = (type) => {
    const colors = {
      yoga: '#4CAF50',
      pilates: '#2196F3',
      aerobics: '#FF9800',
      zumba: '#E91E63',
      cross_circuit: '#9C27B0',
      kick_boxing: '#F44336',
      default: '#EF4444'
    };
    return colors[type] || colors.default;
  };

  const getSessionTypeIcon = (type) => {
    const icons = {
      yoga: '🧘',
      pilates: '💪',
      aerobics: '🏃',
      zumba: '💃',
      cross_circuit: '⚡',
      kick_boxing: '🥊',
      default: '🏋️'
    };
    return icons[type] || icons.default;
  };

  const navigateMonth = (direction) => {
    setCurrentDate(prev => {
      const newDate = new Date(prev);
      newDate.setMonth(prev.getMonth() + direction);
      return newDate;
    });
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  const isToday = (date) => {
    if (!date) return false;
    const today = new Date();
    return date.toDateString() === today.toDateString();
  };

  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 
    'July', 'August', 'September', 'October', 'November', 'December'];
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const calendarDays = getDaysInMonth(currentDate);

  if (showCreateForm) {
    return (
      <CreateGymSession 
        onSuccess={handleCreateSuccess}
        onCancel={() => setShowCreateForm(false)}
      />
    );
  }

  return (
    <div className="gym-session-management-new">
      <div className="management-header-new">
        <h2>💪 Gym Session Management</h2>
        <div className="header-actions-new">
          <button 
            onClick={() => setShowCreateForm(true)}
            className="btn-primary-new"
          >
            ➕ Create New Session
          </button>
          <div className="view-toggle-new">
            <button 
              onClick={() => setView('calendar')}
              className={view === 'calendar' ? 'btn-primary-new active' : 'btn-secondary-new'}
            >
              📅 Calendar
            </button>
            <button 
              onClick={() => setView('list')}
              className={view === 'list' ? 'btn-primary-new active' : 'btn-secondary-new'}
            >
              📋 List
            </button>
          </div>
        </div>
      </div>

      <div className="management-stats-new">
        <button onClick={loadSessions} className="btn-secondary-new">
          🔄 Refresh
        </button>
        <span className="session-count-new">
          📊 Total Sessions: <strong>{sessions.length}</strong>
        </span>
      </div>

      {error && (
        <div className="error-message-new">
          ❌ {error}
          <button onClick={loadSessions} className="btn-secondary-new" style={{ marginLeft: '10px' }}>
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="loading-state-new">
          <div className="spinner-new"></div>
          <p>Loading gym sessions...</p>
        </div>
      ) : view === 'calendar' ? (
        <div className="calendar-view-new">
          <div className="calendar-header-new">
            <button onClick={() => navigateMonth(-1)} className="nav-btn-new">←</button>
            <h3 className="month-title-new">
              {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
            </h3>
            <button onClick={() => navigateMonth(1)} className="nav-btn-new">→</button>
            <button onClick={goToToday} className="btn-secondary-new today-btn-new">Today</button>
          </div>

          <div className="calendar-grid-new">
            {dayNames.map(day => (
              <div key={day} className="calendar-day-header-new">
                {day}
              </div>
            ))}
            
            {calendarDays.map((date, index) => {
              const daySessions = getSessionsForDate(date);
              const isCurrentDay = isToday(date);
              
              return (
                <div
                  key={index}
                  className={`calendar-day-cell-new ${!date ? 'empty' : ''} ${isCurrentDay ? 'today' : ''}`}
                >
                  {date && (
                    <>
                      <div className="day-number-new">{date.getDate()}</div>
                      <div className="day-sessions-new">
                        {daySessions.slice(0, 3).map(session => (
                          <div
                            key={session._id}
                            className={`session-badge-new ${session.status === 'cancelled' ? 'cancelled' : ''}`}
                            style={{ 
                              backgroundColor: session.status === 'cancelled' ? '#9ca3af' : getSessionTypeColor(session.type),
                              borderLeft: `3px solid ${session.status === 'cancelled' ? '#6b7280' : getSessionTypeColor(session.type)}`,
                              opacity: session.status === 'cancelled' ? 0.6 : 1
                            }}
                            onClick={() => setSelectedSession(session)}
                            title={`${session.name} - ${formatTime(session.startTime)}${session.status === 'cancelled' ? ' (Cancelled)' : ''}`}
                          >
                            <span className="session-badge-icon-new">
                              {getSessionTypeIcon(session.type)}
                            </span>
                            <span className="session-badge-time-new">
                              {formatTime(session.startTime)}
                            </span>
                            {session.status === 'cancelled' && (
                              <span style={{ fontSize: '0.6rem', marginLeft: '2px' }}>❌</span>
                            )}
                          </div>
                        ))}
                        {daySessions.length > 3 && (
                          <div className="more-sessions-new">
                            +{daySessions.length - 3} more
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : sessions.length === 0 ? (
        <div className="empty-state-new">
          <div className="empty-icon-new">💪</div>
          <h3>No Gym Sessions Found</h3>
          <p>Create your first gym session to get started!</p>
          <button 
            onClick={() => setShowCreateForm(true)}
            className="btn-primary-new"
          >
            Create Your First Session
          </button>
        </div>
      ) : (
        <div className="sessions-grid-new">
          {sessions.map(session => {
            const sessionDate = new Date(session.date);
            const now = new Date();
            const [startHour, startMin] = session.startTime.split(':').map(Number);
            const sessionStart = new Date(sessionDate);
            sessionStart.setHours(startHour, startMin, 0, 0);
            
            let status = 'upcoming';
            if (session.status === 'cancelled') status = 'cancelled';
            else if (now >= sessionStart) status = 'past';

            return (
              <div key={session._id} className="session-card-new" style={{ borderTop: `4px solid ${getSessionTypeColor(session.type)}` }}>
                <div className="session-card-header-new">
                  <span className="session-type-icon-new">{getSessionTypeIcon(session.type)}</span>
                  <span className="session-type-tag-new" style={{ background: getSessionTypeColor(session.type) }}>
                    {session.type}
                  </span>
                  {status === 'cancelled' && (
                    <span className="status-badge-new cancelled">Cancelled</span>
                  )}
                </div>
                
                <h3 className="session-title-new">{session.name}</h3>
                
                <div className="session-details-new">
                  <div className="session-detail-item-new">
                    <span>📅</span>
                    <span>{sessionDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                  </div>
                  <div className="session-detail-item-new">
                    <span>⏰</span>
                    <span>{formatTime(session.startTime)} - {formatTime(session.endTime)}</span>
                  </div>
                  <div className="session-detail-item-new">
                    <span>📍</span>
                    <span>{session.location || 'GUC Gym'}</span>
                  </div>
                  <div className="session-detail-item-new">
                    <span>👥</span>
                    <span>{session.registeredUsers?.length || 0} / {session.maxParticipants}</span>
                  </div>
                  {session.instructor && (
                    <div className="session-detail-item-new">
                      <span>👨‍🏫</span>
                      <span>{session.instructor}</span>
                    </div>
                  )}
                </div>

                {session.description && (
                  <p className="session-description-new">{session.description}</p>
                )}

                <div className="session-actions-new">
                  <button
                    onClick={() => handleEditClick(session)}
                    className="btn-secondary-new"
                  >
                    ✏️ Edit
                  </button>
                  <button
                    onClick={() => handleCancelSession(session._id, session.name)}
                    className="btn-secondary-new"
                    disabled={session.status === 'cancelled'}
                  >
                    {session.status === 'cancelled' ? 'Cancelled' : '❌ Cancel'}
                  </button>
                  <button
                    onClick={() => handleExportRegistrations(session._id, session.name)}
                    className="btn-secondary-new"
                  >
                    📊 Export
                  </button>
                  <button
                    onClick={() => {
                      setCurrentSessionForRoles({
                        sessionId: session._id,
                        sessionName: session.name
                      });
                      setIsRoleModalOpen(true);
                    }}
                    className="btn-secondary-new"
                  >
                    👥 Roles
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Session Details Modal */}
      {selectedSession && (
        <div className="modal-overlay-new" onClick={() => setSelectedSession(null)}>
          <div className="modal-content-new" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-new">
              <h3>{selectedSession.name}</h3>
              <button onClick={() => setSelectedSession(null)} className="close-btn-new">×</button>
            </div>
            <div className="modal-body-new">
              <div className="modal-detail-row-new">
                <span>Type:</span>
                <span style={{ color: getSessionTypeColor(selectedSession.type) }}>
                  {getSessionTypeIcon(selectedSession.type)} {selectedSession.type}
                </span>
              </div>
              <div className="modal-detail-row-new">
                <span>Date:</span>
                <span>{new Date(selectedSession.date).toLocaleDateString()}</span>
              </div>
              <div className="modal-detail-row-new">
                <span>Time:</span>
                <span>{formatTime(selectedSession.startTime)} - {formatTime(selectedSession.endTime)}</span>
              </div>
              <div className="modal-detail-row-new">
                <span>Location:</span>
                <span>{selectedSession.location}</span>
              </div>
              <div className="modal-detail-row-new">
                <span>Capacity:</span>
                <span>{selectedSession.currentParticipants || 0}/{selectedSession.maxParticipants}</span>
              </div>
              {selectedSession.instructor && (
                <div className="modal-detail-row-new">
                  <span>Instructor:</span>
                  <span>{selectedSession.instructor}</span>
                </div>
              )}
              {selectedSession.description && (
                <div className="modal-detail-row-new full-width">
                  <span>Description:</span>
                  <span>{selectedSession.description}</span>
                </div>
              )}
              <div className="modal-actions-new">
                <button 
                  onClick={() => {
                    handleExportRegistrations(selectedSession._id, selectedSession.name);
                    setSelectedSession(null);
                  }}
                  className="btn-primary-new"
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
                  className="btn-secondary-new"
                >
                  👥 Manage Roles
                </button>
                <button 
                  onClick={() => setSelectedSession(null)}
                  className="btn-secondary-new"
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

      {/* Edit Modal */}
      {editingSession && (
        <div className="modal-overlay-new" onClick={handleCancelEditForm}>
          <div className="modal-content-new" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-new">
              <h3>Edit Gym Session: {editingSession.name}</h3>
              <button onClick={handleCancelEditForm} className="close-btn-new">×</button>
            </div>
            <div className="modal-body-new">
              <form onSubmit={handleEditSubmit}>
                <div className="form-group-new">
                  <label>Date</label>
                  <input
                    type="date"
                    name="date"
                    value={editForm.date}
                    onChange={handleEditFormChange}
                    required
                  />
                </div>
                <div className="form-group-new">
                  <label>Start Time</label>
                  <input
                    type="time"
                    name="startTime"
                    value={editForm.startTime}
                    onChange={handleEditFormChange}
                    required
                  />
                </div>
                <div className="form-group-new">
                  <label>End Time</label>
                  <input
                    type="time"
                    name="endTime"
                    value={editForm.endTime}
                    onChange={handleEditFormChange}
                    required
                  />
                </div>
                <div className="form-group-new">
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
                <div className="modal-actions-new">
                  <button type="submit" disabled={loading} className="btn-primary-new">
                    {loading ? 'Updating...' : 'Update Session'}
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelEditForm}
                    className="btn-secondary-new"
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
