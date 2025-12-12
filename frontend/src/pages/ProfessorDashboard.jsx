import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import DashboardLayout from '../components/layout/DashboardLayout';
import ProfessorHomePage from './ProfessorHomePage';
import CreateWorkshopPage from './CreateWorkshopPage';
import AllEventsPage from './AllEventsPage';
import SpecialEventsPage from './SpecialEventsPage';
import SubmitSuggestionPage from './SubmitSuggestionPage';
import MyRegistrationsPage from './MyRegistrationsPage';
import MyWorkshopsPage from './MyWorkshopsPage';
import WorkshopParticipantsPage from './WorkshopParticipantsPage';
import GymSchedulePage from './GymSchedulePage';
import WalletPage from './WalletPage';
import FavoritesPage from './FavoritesPage';
import LoyaltyPartnersPage from './LoyaltyPartnersPage';
import { Icons } from '../utils/icons';
import VendorBoothPollPage from './VendorBoothPollPage';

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
      id: 'special-events',
      label: 'Special Events',
      icon: Icons.calendar,
      path: '/professor/special-events'
    },
    {
      id: 'submit-suggestion',
      label: 'Submit Event Suggestion',
      icon: Icons.calendar,
      path: '/professor/submit-suggestion'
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
    },
    {
      id: 'wallet',
      label: 'My Wallet',
      icon: Icons.wallet,
      path: '/professor/wallet'
    },
    {
      id: 'favorites',
      label: 'My Favorites',
      icon: Icons.heart,
      path: '/professor/favorites'
    },
    {
      id: 'loyalty-partners',
      label: 'GUC Loyalty Partners',
      icon: Icons.star,
      path: '/professor/loyalty-partners'
    },{
  id: 'vendor-booth-poll',
  label: 'Vendor Booth Poll',
  icon: Icons.poll,
  path: '/professor/vendor-booth-poll'
}

  ];

  return (
    <DashboardLayout 
      menuItems={menuItems} 
      title="Professor Dashboard"
      subtitle="Manage workshops and events"
      showLanguageSwitcher={true}
    >
      <Routes>
        <Route index element={<ProfessorHomePage />} />
        <Route path="events" element={<AllEventsPage />} />
        <Route path="special-events" element={<SpecialEventsPage />} />
        <Route path="submit-suggestion" element={<SubmitSuggestionPage />} />
        <Route path="registrations" element={<MyRegistrationsPage />} />
        <Route path="create-workshop" element={<CreateWorkshopPage />} />
        <Route path="my-workshops" element={<MyWorkshopsPage />} />
        <Route path="workshops/:workshopId/participants" element={<WorkshopParticipantsPage />} />
        <Route path="gym-schedule" element={<GymSchedulePage />} />
        <Route path="wallet" element={<WalletPage />} />
        <Route path="favorites" element={<FavoritesPage />} />
        <Route path="loyalty-partners" element={<LoyaltyPartnersPage />} />
        <Route path="vendor-booth-poll" element={<VendorBoothPollPage />} />

        <Route path="*" element={<Navigate to="/professor" replace />} />
      </Routes>
    </DashboardLayout>
  );
};

export default ProfessorDashboard;

