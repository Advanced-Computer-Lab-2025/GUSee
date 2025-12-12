import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import DashboardLayout from '../components/layout/DashboardLayout';
import TAHomePage from './TAHomePage';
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
      id: 'special-events',
      label: 'Special Events',
      icon: Icons.calendar,
      path: '/ta/special-events'
    },
    {
      id: 'submit-suggestion',
      label: 'Submit Event Suggestion',
      icon: Icons.calendar,
      path: '/ta/submit-suggestion'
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
    },
    {
      id: 'wallet',
      label: 'My Wallet',
      icon: Icons.wallet,
      path: '/ta/wallet'
    },
    {
      id: 'favorites',
      label: 'My Favorites',
      icon: Icons.heart,
      path: '/ta/favorites'
    },
    {
      id: 'loyalty-partners',
      label: 'GUC Loyalty Partners',
      icon: Icons.star,
      path: '/ta/loyalty-partners'
    },{
  id: 'vendor-booth-poll',
  label: 'Vendor Booth Poll',
  icon: Icons.poll,
  path: '/ta/vendor-booth-poll'
}

  ];

  return (
    <DashboardLayout 
      menuItems={menuItems} 
      title="TA Dashboard"
      subtitle="View events and manage your activities"
      showLanguageSwitcher={true}
    >
      <Routes>
        <Route index element={<TAHomePage />} />
        <Route path="events" element={<AllEventsPage />} />
        <Route path="special-events" element={<SpecialEventsPage />} />
        <Route path="submit-suggestion" element={<SubmitSuggestionPage />} />
        <Route path="registrations" element={<MyRegistrationsPage />} />
        <Route path="gym-schedule" element={<GymSchedulePage />} />
        <Route path="wallet" element={<WalletPage />} />
        <Route path="favorites" element={<FavoritesPage />} />
        <Route path="loyalty-partners" element={<LoyaltyPartnersPage />} />
        <Route path="vendor-booth-poll" element={<VendorBoothPollPage />} />

        <Route path="*" element={<Navigate to="/ta" replace />} />
      </Routes>
    </DashboardLayout>
  );
};

export default TADashboard;

