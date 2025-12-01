import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import DashboardLayout from '../components/layout/DashboardLayout';
import AdminHomePage from './AdminHomePage';
import CreateAdminAccountPage from './CreateAdminAccountPage';
import RegistrationRequestsPage from './RegistrationRequestsPage';
import AllUsersPage from './AllUsersPage';
import AllEventsPage from './AllEventsPage';
import VendorApplicationsPage from './VendorApplicationsPage';
import ManageCommentsPage from './ManageCommentsPage';
import AttendeesReportPage from './AttendeesReportPage';
import SalesReportPage from './SalesReportPage';
import LoyaltyPartnersPage from './LoyaltyPartnersPage';
import LoyaltyPartnerApplicationsPage from './LoyaltyPartnerApplicationsPage';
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
    },
    {
      id: 'manage-comments',
      label: 'Manage Comments',
      icon: Icons.comment,
      path: '/admin/manage-comments'
    },
    {
      id: 'attendees-report',
      label: 'Attendees Report',
      icon: Icons.document,
      path: '/admin/attendees-report'
    },
    {
      id: 'sales-report',
      label: 'Sales Report',
      icon: Icons.wallet,
      path: '/admin/sales-report'
    },
    {
      id: 'loyalty-partners',
      label: 'GUC Loyalty Partners',
      icon: Icons.star,
      path: '/admin/loyalty-partners'
    },
    {
      id: 'loyalty-partner-applications',
      label: 'Loyalty Partner Applications',
      icon: Icons.list,
      path: '/admin/loyalty-partner-applications'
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
        <Route path="manage-comments" element={<ManageCommentsPage />} />
        <Route path="attendees-report" element={<AttendeesReportPage />} />
        <Route path="sales-report" element={<SalesReportPage />} />
        <Route path="loyalty-partners" element={<LoyaltyPartnersPage />} />
        <Route path="loyalty-partner-applications" element={<LoyaltyPartnerApplicationsPage />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </DashboardLayout>
  );
};

export default AdminDashboard;

