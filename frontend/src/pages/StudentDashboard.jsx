import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import DashboardLayout from '../components/layout/DashboardLayout';
import StudentHomePage from './StudentHomePage';
import AllEventsPage from './AllEventsPage';
import SpecialEventsPage from './SpecialEventsPage';
import MyRegistrationsPage from './MyRegistrationsPage';
import GymSchedulePage from './GymSchedulePage';
import CourtsPage from './CourtsPage';
import WalletPage from './WalletPage';
import FavoritesPage from './FavoritesPage';
import LoyaltyPartnersPage from './LoyaltyPartnersPage';
import { Icons } from '../utils/icons';
import VendorBoothPollPage from './VendorBoothPollPage';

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
      id: 'special-events',
      label: 'Special Events',
      icon: Icons.calendar,
      path: '/student/special-events'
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
    },
    {
      id: 'wallet',
      label: 'My Wallet',
      icon: Icons.wallet,
      path: '/student/wallet'
    },
    {
      id: 'favorites',
      label: 'My Favorites',
      icon: Icons.heart,
      path: '/student/favorites'
    },
    {
      id: 'loyalty-partners',
      label: 'GUC Loyalty Partners',
      icon: Icons.star,
      path: '/student/loyalty-partners'
    },
    {
  id: 'vendor-booth-poll',
  label: 'Vendor Booth Poll',
  icon: Icons.poll,
  path: '/student/vendor-booth-poll'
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
        <Route path="special-events" element={<SpecialEventsPage />} />
        <Route path="registrations" element={<MyRegistrationsPage />} />
        <Route path="gym-schedule" element={<GymSchedulePage />} />
        <Route path="courts" element={<CourtsPage />} />
        <Route path="wallet" element={<WalletPage />} />
        <Route path="favorites" element={<FavoritesPage />} />
        <Route path="loyalty-partners" element={<LoyaltyPartnersPage />} />
        <Route path="vendor-booth-poll" element={<VendorBoothPollPage />} />

        <Route path="*" element={<Navigate to="/student" replace />} />
        
      </Routes>
    </DashboardLayout>
  );
};

export default StudentDashboard;

