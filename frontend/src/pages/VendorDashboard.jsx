import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation();
  
  const menuItems = [
    {
      id: 'home',
      label: t('nav.home'),
      icon: Icons.home,
      path: '/vendor'
    },
    {
      id: 'upcoming-bazaars',
      label: t('nav.upcomingBazaars'),
      icon: Icons.bazaar,
      path: '/vendor/upcoming-bazaars'
    },
    {
      id: 'apply-booth',
      label: t('nav.applyForBooth'),
      icon: Icons.storefront,
      path: '/vendor/apply-booth'
    },
    {
      id: 'my-applications',
      label: t('nav.myApplications'),
      icon: Icons.list,
      path: '/vendor/my-applications'
    },
    {
      id: 'my-accepted-applications',
      label: t('nav.myAcceptedApplications'),
      icon: Icons.calendar,
      path: '/vendor/my-accepted-applications'
    },
    {
      id: 'wallet',
      label: t('nav.myWallet'),
      icon: Icons.wallet,
      path: '/vendor/wallet'
    },
    {
      id: 'loyalty-program',
      label: t('nav.loyaltyProgram'),
      icon: Icons.star,
      path: '/vendor/loyalty-program'
    }
  ];

  return (
    <DashboardLayout 
      menuItems={menuItems} 
      title={t('dashboard.vendor.title')}
      subtitle={t('dashboard.vendor.subtitle')}
      showLanguageSwitcher={true}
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

