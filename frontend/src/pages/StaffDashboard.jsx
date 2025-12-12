import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import DashboardLayout from '../components/layout/DashboardLayout';
import StaffHomePage from './StaffHomePage';
import AllEventsPage from './AllEventsPage';
import SpecialEventsPage from './SpecialEventsPage';
import SubmitSuggestionPage from './SubmitSuggestionPage';
import MyRegistrationsPage from './MyRegistrationsPage';
import GymSchedulePage from './GymSchedulePage';
import WalletPage from './WalletPage';
import FavoritesPage from './FavoritesPage';
import LoyaltyPartnersPage from './LoyaltyPartnersPage';
import { Icons } from '../utils/icons';
import VendorBoothPollPage from './VendorBoothPollPage';

const StaffDashboard = () => {
  const menuItems = [
    {
      id: 'home',
      label: 'Home',
      icon: Icons.home,
      path: '/staff'
    },
    {
      id: 'all-events',
      label: 'All Events',
      icon: Icons.calendar,
      path: '/staff/events'
    },
    {
      id: 'special-events',
      label: 'Special Events',
      icon: Icons.calendar,
      path: '/staff/special-events'
    },
    {
      id: 'submit-suggestion',
      label: 'Submit Event Suggestion',
      icon: Icons.calendar,
      path: '/staff/submit-suggestion'
    },
    {
      id: 'my-registrations',
      label: 'My Registrations',
      icon: Icons.ticket,
      path: '/staff/registrations'
    },
    {
      id: 'gym-schedule',
      label: 'Gym Schedule',
      icon: Icons.gym,
      path: '/staff/gym-schedule'
    },
    {
      id: 'wallet',
      label: 'My Wallet',
      icon: Icons.wallet,
      path: '/staff/wallet'
    },
    {
      id: 'favorites',
      label: 'My Favorites',
      icon: Icons.heart,
      path: '/staff/favorites'
    },
    {
      id: 'loyalty-partners',
      label: 'GUC Loyalty Partners',
      icon: Icons.star,
      path: '/staff/loyalty-partners'
    },{
  id: 'vendor-booth-poll',
  label: 'Vendor Booth Poll',
  icon: Icons.poll,
  path: '/staff/vendor-booth-poll'
}

  ];

  return (
    <DashboardLayout 
      menuItems={menuItems} 
      title="Staff Dashboard"
      subtitle="View events and manage your activities"
      showLanguageSwitcher={true}
    >
      <Routes>
        <Route index element={<StaffHomePage />} />
        <Route path="events" element={<AllEventsPage />} />
        <Route path="special-events" element={<SpecialEventsPage />} />
        <Route path="submit-suggestion" element={<SubmitSuggestionPage />} />
        <Route path="registrations" element={<MyRegistrationsPage />} />
        <Route path="gym-schedule" element={<GymSchedulePage />} />
        <Route path="wallet" element={<WalletPage />} />
        <Route path="favorites" element={<FavoritesPage />} />
        <Route path="loyalty-partners" element={<LoyaltyPartnersPage />} />
        <Route path="vendor-booth-poll" element={<VendorBoothPollPage />} />

        <Route path="*" element={<Navigate to="/staff" replace />} />
      </Routes>
    </DashboardLayout>
  );
};

export default StaffDashboard;

