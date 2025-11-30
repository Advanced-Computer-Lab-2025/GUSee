import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import DashboardLayout from '../components/layout/DashboardLayout';
import ProfessorHomePage from './ProfessorHomePage';
import CreateWorkshopPage from './CreateWorkshopPage';
import AllEventsPage from './AllEventsPage';
import MyRegistrationsPage from './MyRegistrationsPage';
import MyWorkshopsPage from './MyWorkshopsPage';
import GymSchedulePage from './GymSchedulePage';
import { Icons } from '../utils/icons';

const ProfessorDashboard = () => {
  const menuItems = [
    {
      id: 'home',
      label: 'Home',
      icon: Icons.home,
      path: '/professor'
    },
    {
      id: 'all-events',
      label: 'All Events',
      icon: Icons.calendar,
      path: '/professor/events'
    },
    {
      id: 'my-registrations',
      label: 'My Registrations',
      icon: Icons.ticket,
      path: '/professor/registrations'
    },
    {
      id: 'create-workshop',
      label: 'Create Workshop',
      icon: Icons.workshop,
      path: '/professor/create-workshop'
    },
    {
      id: 'my-workshops',
      label: 'My Workshops',
      icon: Icons.workshop,
      path: '/professor/my-workshops'
    },
    {
      id: 'gym-schedule',
      label: 'Gym Schedule',
      icon: Icons.gym,
      path: '/professor/gym-schedule'
    }
  ];

  return (
    <DashboardLayout 
      menuItems={menuItems} 
      title="Professor Dashboard"
      subtitle="Manage workshops and events"
    >
      <Routes>
        <Route index element={<ProfessorHomePage />} />
        <Route path="events" element={<AllEventsPage />} />
        <Route path="registrations" element={<MyRegistrationsPage />} />
        <Route path="create-workshop" element={<CreateWorkshopPage />} />
        <Route path="my-workshops" element={<MyWorkshopsPage />} />
        <Route path="gym-schedule" element={<GymSchedulePage />} />
        <Route path="*" element={<Navigate to="/professor" replace />} />
      </Routes>
    </DashboardLayout>
  );
};

export default ProfessorDashboard;

