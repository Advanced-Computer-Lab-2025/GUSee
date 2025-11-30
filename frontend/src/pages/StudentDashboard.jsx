import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import DashboardLayout from '../components/layout/DashboardLayout';
import StudentHomePage from './StudentHomePage';
import AllEventsPage from './AllEventsPage';
import MyRegistrationsPage from './MyRegistrationsPage';
import GymSchedulePage from './GymSchedulePage';
import CourtsPage from './CourtsPage';
import { Icons } from '../utils/icons';

const StudentDashboard = () => {
  const menuItems = [
    {
      id: 'home',
      label: 'Home',
      icon: Icons.home,
      path: '/student'
    },
    {
      id: 'all-events',
      label: 'All Events',
      icon: Icons.calendar,
      path: '/student/events'
    },
    {
      id: 'my-registrations',
      label: 'My Registrations',
      icon: Icons.ticket,
      path: '/student/registrations'
    },
    {
      id: 'gym-schedule',
      label: 'Gym Schedule',
      icon: Icons.gym,
      path: '/student/gym-schedule'
    },
    {
      id: 'courts',
      label: 'Courts',
      icon: Icons.court,
      path: '/student/courts'
    }
  ];

  return (
    <DashboardLayout 
      menuItems={menuItems} 
      title="Student Dashboard"
      subtitle="View events and manage your activities"
    >
      <Routes>
        <Route index element={<StudentHomePage />} />
        <Route path="events" element={<AllEventsPage />} />
        <Route path="registrations" element={<MyRegistrationsPage />} />
        <Route path="gym-schedule" element={<GymSchedulePage />} />
        <Route path="courts" element={<CourtsPage />} />
        <Route path="*" element={<Navigate to="/student" replace />} />
      </Routes>
    </DashboardLayout>
  );
};

export default StudentDashboard;

