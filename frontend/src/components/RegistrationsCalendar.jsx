import React, { useState } from 'react';
import { Card, Button } from '../components/ui';
import Tooltip from './ui/Tooltip';
import { Icons } from '../utils/icons';
import './RegistrationsCalendar.css';

const RegistrationsCalendar = ({ registrations }) => {
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());

  // Create a map of all events by date for easy lookup
  const eventsMap = {};
  registrations.forEach((registration) => {
    if (!registration.startDate) return; // Skip registrations without valid dates
    const date = new Date(registration.startDate);
    if (isNaN(date.getTime())) return; // Skip invalid dates
    const dateKey = date.toISOString().split('T')[0]; // YYYY-MM-DD format
    if (!eventsMap[dateKey]) {
      eventsMap[dateKey] = [];
    }
    eventsMap[dateKey].push(registration);
  });

  const formatTime = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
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
        events: eventsMap[dateKey] || []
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
  };

  const goToToday = () => {
    const today = new Date();
    setCurrentMonth(today.getMonth());
    setCurrentYear(today.getFullYear());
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

  return (
    <div className="registrations-calendar-container">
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

            const { day, date, dateKey, events } = dayData;
            const dayIsToday = isToday(date);
            const hasEvents = events.length > 0;

            return (
              <div
                key={dateKey}
                className={`calendar-day ${
                  dayIsToday ? 'today' : ''
                } ${hasEvents ? 'has-events' : ''}`}
              >
                <div className="day-number">{day}</div>
                <div className="day-events">
                  {events.map((event) => (
                    <Tooltip
                      key={event.registrationId}
                      text={`${event.name} - ${formatTime(event.startDate)}`}
                    >
                      <div
                        className="event-indicator"
                      >
                        <span className="event-name-short">{event.name}</span>
                        <span className="event-time">{formatTime(event.startDate)}</span>
                      </div>
                    </Tooltip>
                  ))}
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
          <div className="legend-color has-events"></div>
          <span>Has Events</span>
        </div>
      </div>
    </div>
  );
};

export default RegistrationsCalendar;
