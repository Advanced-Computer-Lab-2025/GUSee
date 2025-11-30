import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import DashboardLayout from '../components/layout/DashboardLayout';
import TAHomePage from './TAHomePage';
import AllEventsPage from './AllEventsPage';
import MyRegistrationsPage from './MyRegistrationsPage';
import GymSchedulePage from './GymSchedulePage';
import { Icons } from '../utils/icons';

const TADashboard = () => {
  const menuItems = [
    {
      id: 'home',
      label: 'Home',
      icon: Icons.home,
      path: '/ta'
    },
    {
      id: 'all-events',
      label: 'All Events',
      icon: Icons.calendar,
      path: '/ta/events'
    },
    {
      id: 'my-registrations',
      label: 'My Registrations',
      icon: Icons.ticket,
      path: '/ta/registrations'
    },
    {
      id: 'gym-schedule',
      label: 'Gym Schedule',
      icon: Icons.gym,
      path: '/ta/gym-schedule'
    }
  ];

  return (
    <DashboardLayout 
      menuItems={menuItems} 
      title="TA Dashboard"
      subtitle="View events and manage your activities"
    >
      <Routes>
        <Route index element={<TAHomePage />} />
        <Route path="events" element={<AllEventsPage />} />
        <Route path="registrations" element={<MyRegistrationsPage />} />
        <Route path="gym-schedule" element={<GymSchedulePage />} />
        <Route path="*" element={<Navigate to="/ta" replace />} />
      </Routes>
    </DashboardLayout>
  );
};

export default TADashboard;

