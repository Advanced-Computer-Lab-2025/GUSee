import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import DashboardLayout from '../components/layout/DashboardLayout';
import VendorHomePage from './VendorHomePage';
import UpcomingBazaarsPage from './UpcomingBazaarsPage';
import ApplyToBazaarPage from './ApplyToBazaarPage';
import ApplyToBoothPage from './ApplyToBoothPage';
import MyApplicationsPage from './MyApplicationsPage';
import MyParticipationsPage from './MyParticipationsPage';
import WalletPage from './WalletPage';
import ApplyToLoyaltyProgramPage from './ApplyToLoyaltyProgramPage';
import MyLoyaltyProgramPage from './MyLoyaltyProgramPage';
import { Icons } from '../utils/icons';

const VendorDashboard = () => {
  const menuItems = [
    {
      id: 'home',
      label: 'Home',
      icon: Icons.home,
      path: '/vendor'
    },
    {
      id: 'upcoming-bazaars',
      label: 'Upcoming Bazaars',
      icon: Icons.bazaar,
      path: '/vendor/upcoming-bazaars'
    },
    {
      id: 'apply-booth',
      label: 'Apply for Booth',
      icon: Icons.storefront,
      path: '/vendor/apply-booth'
    },
    {
      id: 'my-applications',
      label: 'My Applications',
      icon: Icons.list,
      path: '/vendor/my-applications'
    },
    {
      id: 'my-accepted-applications',
      label: 'My Accepted Applications',
      icon: Icons.calendar,
      path: '/vendor/my-accepted-applications'
    },
    {
      id: 'wallet',
      label: 'My Wallet',
      icon: Icons.wallet,
      path: '/vendor/wallet'
    },
    {
      id: 'loyalty-program',
      label: 'Loyalty Program',
      icon: Icons.star,
      path: '/vendor/loyalty-program'
    }
  ];

  return (
    <DashboardLayout 
      menuItems={menuItems} 
      title="Vendor Dashboard"
      subtitle="View and apply for bazaars"
    >
      <Routes>
        <Route index element={<VendorHomePage />} />
        <Route path="upcoming-bazaars" element={<UpcomingBazaarsPage />} />
        <Route path="apply-booth" element={<ApplyToBoothPage />} />
        <Route path="my-applications" element={<MyApplicationsPage />} />
        <Route path="my-accepted-applications" element={<MyParticipationsPage />} />
        <Route path="wallet" element={<WalletPage />} />
        <Route path="loyalty-program" element={<MyLoyaltyProgramPage />} />
        <Route path="loyalty-program/apply" element={<ApplyToLoyaltyProgramPage />} />
        <Route path="bazaars/:bazaarId/apply" element={<ApplyToBazaarPage />} />
        <Route path="*" element={<Navigate to="/vendor" replace />} />
      </Routes>
    </DashboardLayout>
  );
};

export default VendorDashboard;

