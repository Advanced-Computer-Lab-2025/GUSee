import React, { useState, useEffect } from 'react';
import { Card, Button } from '../components/ui';
import { gymSessionAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './GymSchedulePage.css';

const GymSchedulePage = () => {
  const [schedule, setSchedule] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [sessionsMap, setSessionsMap] = useState({}); // Map of date strings to sessions

  // NEW: state for selected day & registrations
  const [selectedDateKey, setSelectedDateKey] = useState(null);
  const [selectedSessions, setSelectedSessions] = useState([]);
  const [registeringSessionId, setRegisteringSessionId] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [feedbackType, setFeedbackType] = useState(''); // 'success' | 'error'

  useEffect(() => {
    fetchSchedule();
  }, []);

  const fetchSchedule = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await gymSessionAPI.getGymSchedule();

      if (response && response.success && response.schedule) {
        setSchedule(response.schedule);

        // Create a map of all sessions by date for easy lookup
        const sessionsByDate = {};
        response.schedule.forEach((monthData) => {
          monthData.sessions.forEach((session) => {
            const dateKey = session.date; // YYYY-MM-DD format
            if (!sessionsByDate[dateKey]) {
              sessionsByDate[dateKey] = [];
            }
            sessionsByDate[dateKey].push(session);
          });
        });
        setSessionsMap(sessionsByDate);
      } else {
        setSchedule([]);
        setSessionsMap({});
        setError('Invalid response format from server');
      }
    } catch (err) {
      console.error('Error fetching gym schedule:', err);
      setError(err.message || 'Failed to fetch gym schedule');
      setSchedule([]);
      setSessionsMap({});
    } finally {
      setLoading(false);
    }
  };

  const formatSessionType = (type) => {
    const typeMap = {
      yoga: 'Yoga',
      pilates: 'Pilates',
      aerobics: 'Aerobics',
      zumba: 'Zumba',
      crossCircuit: 'Cross Circuit',
      kickBoxing: 'Kick Boxing'
    };
    return typeMap[type] || type;
  };

  const formatTime = (timeString) => {
    if (!timeString) return 'N/A';
    const [hours, minutes] = timeString.split(':');
    const hour = parseInt(hours, 10);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour % 12 || 12;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  const getStatusBadge = (status) => {
    const statusMap = {
      upcoming: { label: 'Upcoming', class: 'status-upcoming' },
      ongoing: { label: 'Ongoing', class: 'status-ongoing' },
      completed: { label: 'Completed', class: 'status-completed' },
      cancelled: { label: 'Cancelled', class: 'status-cancelled' }
    };
    const statusInfo = statusMap[status] || { label: status, class: 'status-default' };
    return (
      <span className={`status-badge ${statusInfo.class}`}>
        {statusInfo.label}
      </span>
    );
  };

  // Get calendar days for the current month
  const getCalendarDays = () => {
    const firstDay = new Date(currentYear, currentMonth, 1);
    const lastDay = new Date(currentYear, currentMonth + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay(); // 0 = Sunday, 1 = Monday, etc.

    const days = [];

    // Add empty cells for days before the first day of the month
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null);
    }

    // Add all days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(currentYear, currentMonth, day);
      const dateKey = date.toISOString().split('T')[0]; // YYYY-MM-DD format
      days.push({
        day,
        date,
        dateKey,
        sessions: sessionsMap[dateKey] || []
      });
    }

    return days;
  };

  const navigateMonth = (direction) => {
    if (direction === 'prev') {
      if (currentMonth === 0) {
        setCurrentMonth(11);
        setCurrentYear(currentYear - 1);
      } else {
        setCurrentMonth(currentMonth - 1);
      }
    } else {
      if (currentMonth === 11) {
        setCurrentMonth(0);
        setCurrentYear(currentYear + 1);
      } else {
        setCurrentMonth(currentMonth + 1);
      }
    }
    // NEW: clear selected day when switching months
    setSelectedDateKey(null);
    setSelectedSessions([]);
    setFeedback('');
    setFeedbackType('');
  };

  const goToToday = () => {
    const today = new Date();
    setCurrentMonth(today.getMonth());
    setCurrentYear(today.getFullYear());
    // NEW: also auto-select today if it has sessions
    const todayKey = today.toISOString().split('T')[0];
    if (sessionsMap[todayKey]) {
      setSelectedDateKey(todayKey);
      setSelectedSessions(sessionsMap[todayKey]);
    } else {
      setSelectedDateKey(null);
      setSelectedSessions([]);
    }
    setFeedback('');
    setFeedbackType('');
  };

  const monthNames = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December'
  ];

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const calendarDays = getCalendarDays();
  const today = new Date();
  const isToday = (date) => {
    if (!date) return false;
    return (
      date.getDate() === today.getDate() &&
      date.getMonth() === today.getMonth() &&
      date.getFullYear() === today.getFullYear()
    );
  };

  // NEW: click on a day to view/register to its sessions
  const handleDayClick = (dayData) => {
    if (!dayData || !dayData.sessions || dayData.sessions.length === 0) return;
    setSelectedDateKey(dayData.dateKey);
    setSelectedSessions(dayData.sessions);
    setFeedback('');
    setFeedbackType('');
  };

  // NEW: register to attend a gym session
  const handleRegisterToSession = async (session) => {
    if (!session) return;

    const id = session._id || session.id;
    if (!id) {
      setFeedbackType('error');
      setFeedback('Cannot register: session id is missing.');
      return;
    }

    try {
      setRegisteringSessionId(id);
      setFeedback('');
      setFeedbackType('');

      const response = await gymSessionAPI.registerForSession(id);

      if (response && response.success) {
        setFeedbackType('success');
        setFeedback(response.message || 'Successfully registered for this session.');

        // Mark this session as registered in the selectedSessions state
        setSelectedSessions((prev) =>
          prev.map((s) =>
            (s._id || s.id) === id ? { ...s, isRegistered: true } : s
          )
        );
      } else {
        setFeedbackType('error');
        setFeedback(
          (response && response.message) ||
            'Failed to register for this session.'
        );
      }
    } catch (err) {
      console.error('Error registering for gym session:', err);
      setFeedbackType('error');
      setFeedback(err.message || 'Server error while registering.');
    } finally {
      setRegisteringSessionId(null);
    }
  };

  if (loading) {
    return (
      <div className="gym-schedule-page">
        <div className="loading-state">
          <p>Loading gym schedule...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="gym-schedule-page">
        <div className="error-state">
          <p>{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="gym-schedule-page">
      <div className="page-header">
        <h1>Gym Schedule</h1>
        <p>
          View all gym sessions in calendar format and{' '}
          <strong>register to attend</strong> a session.
        </p>
      </div>

      <div className="calendar-container">
        {/* Calendar Header with Navigation */}
        <div className="calendar-header">
          <Button variant="secondary" onClick={() => navigateMonth('prev')}>
            <Icons.chevronLeft size={20} />
            Previous
          </Button>
          <div className="calendar-title">
            <h2>
              {monthNames[currentMonth]} {currentYear}
            </h2>
            <Button variant="secondary" onClick={goToToday} size="sm">
              Today
            </Button>
          </div>
          <Button variant="secondary" onClick={() => navigateMonth('next')}>
            Next
            <Icons.chevronRight size={20} />
          </Button>
        </div>

        {/* Calendar Grid */}
        <div className="calendar-grid">
          {/* Day Headers */}
          <div className="calendar-weekdays">
            {dayNames.map((day) => (
              <div key={day} className="weekday-header">
                {day}
              </div>
            ))}
          </div>

          {/* Calendar Days */}
          <div className="calendar-days">
            {calendarDays.map((dayData, index) => {
              if (dayData === null) {
                return (
                  <div
                    key={`empty-${index}`}
                    className="calendar-day empty-day"
                  ></div>
                );
              }

              const { day, date, dateKey, sessions } = dayData;
              const dayIsToday = isToday(date);
              const hasSessions = sessions.length > 0;

              return (
                <div
                  key={dateKey}
                  className={`calendar-day ${
                    dayIsToday ? 'today' : ''
                  } ${hasSessions ? 'has-sessions' : ''} ${
                    selectedDateKey === dateKey ? 'selected-day' : ''
                  }`}
                  onClick={() => handleDayClick(dayData)}
                >
                  <div className="day-number">{day}</div>
                  <div className="day-sessions">
                    {sessions.slice(0, 3).map((session) => (
                      <div
                        key={session.id || session._id}
                        className="session-indicator"
                        title={`${formatSessionType(
                          session.type
                        )} - ${formatTime(session.time)}`}
                      >
                        <span className="session-type-short">
                          {formatSessionType(session.type).substring(0, 3)}
                        </span>
                        <span className="session-time">
                          {formatTime(session.time)}
                        </span>
                      </div>
                    ))}
                    {sessions.length > 3 && (
                      <div className="more-sessions">
                        +{sessions.length - 3} more
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Legend */}
        <div className="calendar-legend">
          <div className="legend-item">
            <div className="legend-color today"></div>
            <span>Today</span>
          </div>
          <div className="legend-item">
            <div className="legend-color has-sessions"></div>
            <span>Has Sessions</span>
          </div>
          <div className="legend-item">
            <div className="legend-color selected-day"></div>
            <span>Selected Day</span>
          </div>
        </div>
      </div>

      {/* NEW: Selected day sessions + registration area */}
      {selectedDateKey && selectedSessions.length > 0 && (
        <div className="selected-sessions-panel">
          <h3>Sessions on {selectedDateKey}</h3>

          {feedback && (
            <div className={`session-feedback ${feedbackType}`}>
              {feedback}
            </div>
          )}

          <div className="selected-sessions-list">
            {selectedSessions.map((session) => {
              const id = session._id || session.id;
              const isRegistered = session.isRegistered;
              const status = session.status || 'upcoming';
              const canRegister =
                !isRegistered && (status === 'upcoming' || status === 'ongoing');

              return (
                <Card
                  key={id}
                  className="gym-session-card"
                >
                  <div className="gym-session-info">
                    <h4>{formatSessionType(session.type)}</h4>
                    <p className="session-time-text">
                      <Icons.clock size={16} /> {formatTime(session.time)}
                    </p>
                    {session.coach && (
                      <p className="session-coach">
                        <Icons.user size={16} /> Coach: {session.coach}
                      </p>
                    )}
                    <p className="session-status">{getStatusBadge(status)}</p>
                  </div>
                  <div className="gym-session-actions">
                    <Button
                      variant={isRegistered ? 'secondary' : 'primary'}
                      disabled={!canRegister || registeringSessionId === id}
                      onClick={() => handleRegisterToSession(session)}
                    >
                      {isRegistered
                        ? 'Registered'
                        : registeringSessionId === id
                        ? 'Registering...'
                        : 'Register'}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default GymSchedulePage;
