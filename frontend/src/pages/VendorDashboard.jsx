import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import DashboardLayout from '../components/layout/DashboardLayout';
import VendorHomePage from './VendorHomePage';
import UpcomingBazaarsPage from './UpcomingBazaarsPage';
import ApplyToBazaarPage from './ApplyToBazaarPage';
import MyApplicationsPage from './MyApplicationsPage';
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
      id: 'my-applications',
      label: 'My Applications',
      icon: Icons.list,
      path: '/vendor/my-applications'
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
        <Route path="my-applications" element={<MyApplicationsPage />} />
        <Route path="bazaars/:bazaarId/apply" element={<ApplyToBazaarPage />} />
        <Route path="*" element={<Navigate to="/vendor" replace />} />
      </Routes>
    </DashboardLayout>
  );
};

export default VendorDashboard;

