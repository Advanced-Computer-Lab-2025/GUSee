import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import DashboardLayout from '../components/layout/DashboardLayout';
import StudentHomePage from './StudentHomePage';
import AllEventsPage from './AllEventsPage';
import SpecialEventsPage from './SpecialEventsPage';
import SubmitSuggestionPage from './SubmitSuggestionPage';
import MyRegistrationsPage from './MyRegistrationsPage';
import GymSchedulePage from './GymSchedulePage';
import CourtsPage from './CourtsPage';
import WalletPage from './WalletPage';
import FavoritesPage from './FavoritesPage';
import LoyaltyPartnersPage from './LoyaltyPartnersPage';
import { Icons } from '../utils/icons';
import VendorBoothPollPage from './VendorBoothPollPage';

const StudentDashboard = () => {
  const { t } = useTranslation();
  
  const menuItems = [
    {
      id: 'home',
      label: t('nav.home'),
      icon: Icons.home,
      path: '/student'
    },
    {
      id: 'all-events',
      label: t('nav.allEvents'),
      icon: Icons.calendar,
      path: '/student/events'
    },
    {
      id: 'special-events',
      label: t('nav.specialEvents'),
      icon: Icons.calendar,
      path: '/student/special-events'
    },
    {
      id: 'submit-suggestion',
      label: 'Submit Event Suggestion',
      icon: Icons.calendar,
      path: '/student/submit-suggestion'
    },
    {
      id: 'my-registrations',
      label: t('nav.myRegistrations'),
      icon: Icons.ticket,
      path: '/student/registrations'
    },
    {
      id: 'gym-schedule',
      label: t('nav.gymSchedule'),
      icon: Icons.gym,
      path: '/student/gym-schedule'
    },
    {
      id: 'courts',
      label: t('nav.courts'),
      icon: Icons.court,
      path: '/student/courts'
    },
    {
      id: 'wallet',
      label: t('nav.myWallet'),
      icon: Icons.wallet,
      path: '/student/wallet'
    },
    {
      id: 'favorites',
      label: t('nav.myFavorites'),
      icon: Icons.heart,
      path: '/student/favorites'
    },
    {
      id: 'loyalty-partners',
      label: t('nav.loyaltyPartners'),
      icon: Icons.star,
      path: '/student/loyalty-partners'
    },
    {
      id: 'vendor-booth-poll',
      label: t('nav.vendorBoothPoll'),
      icon: Icons.poll,
      path: '/student/vendor-booth-poll'
    }
  ];

  return (
    <DashboardLayout 
      menuItems={menuItems} 
      title={t('dashboard.student.title')}
      subtitle={t('dashboard.student.subtitle')}
      showLanguageSwitcher={true}
    >
      <Routes>
        <Route index element={<StudentHomePage />} />
        <Route path="events" element={<AllEventsPage />} />
        <Route path="special-events" element={<SpecialEventsPage />} />
        <Route path="submit-suggestion" element={<SubmitSuggestionPage />} />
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

