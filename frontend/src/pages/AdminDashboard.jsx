import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import DashboardLayout from '../components/layout/DashboardLayout';
import AdminHomePage from './AdminHomePage';
import CreateAdminAccountPage from './CreateAdminAccountPage';
import RegistrationRequestsPage from './RegistrationRequestsPage';
import AllUsersPage from './AllUsersPage';
import AllEventsPage from './AllEventsPage';
import VendorApplicationsPage from './VendorApplicationsPage';
import { Icons } from '../utils/icons';

const AdminDashboard = () => {
  const menuItems = [
    {
      id: 'home',
      label: 'Home',
      icon: Icons.home,
      path: '/admin'
    },
    {
      id: 'all-events',
      label: 'All Events',
      icon: Icons.calendar,
      path: '/admin/events'
    },
    {
      id: 'all-users',
      label: 'All Users',
      icon: Icons.people,
      path: '/admin/users'
    },
    {
      id: 'registration-requests',
      label: 'Registration Requests',
      icon: Icons.bell,
      path: '/admin/registration-requests'
    },
    {
      id: 'create-account',
      label: 'Create Admin Account',
      icon: Icons.plus,
      path: '/admin/create-account'
    },
    {
      id: 'vendor-applications',
      label: 'Vendor Applications',
      icon: Icons.list,
      path: '/admin/vendor-applications'
    }
  ];

  return (
    <DashboardLayout 
      menuItems={menuItems} 
      title="Admin Dashboard"
      subtitle="Manage system accounts and settings"
    >
      <Routes>
        <Route index element={<AdminHomePage />} />
        <Route path="events" element={<AllEventsPage />} />
        <Route path="users" element={<AllUsersPage />} />
        <Route path="registration-requests" element={<RegistrationRequestsPage />} />
        <Route path="create-account" element={<CreateAdminAccountPage />} />
        <Route path="vendor-applications" element={<VendorApplicationsPage />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </DashboardLayout>
  );
};

export default AdminDashboard;

