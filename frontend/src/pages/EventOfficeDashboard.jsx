import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import DashboardLayout from '../components/layout/DashboardLayout';
import EventOfficeHomePage from './EventOfficeHomePage';
import CreateBazaarPage from './CreateBazaarPage';
import CreateTripPage from './CreateTripPage';
import CreateConferencePage from './CreateConferencePage';
import CreateGymSessionPage from './CreateGymSessionPage';
import CreateSpecialEventPage from './CreateSpecialEventPage';
import SpecialEventsListPage from './SpecialEventsListPage';
import ViewSuggestionsPage from './ViewSuggestionsPage';
import AllEventsPage from './AllEventsPage';
import ArchivedEventsPage from './ArchivedEventsPage';
import PendingWorkshopsPage from './PendingWorkshopsPage';
import GymSchedulePage from './GymSchedulePage';
import VendorApplicationsPage from './VendorApplicationsPage';
import ExportRegistrationsPage from './ExportRegistrationsPage';
import AttendeesReportPage from './AttendeesReportPage';
import SalesReportPage from './SalesReportPage';
import QRCodeGenerationPage from './QRCodeGenerationPage';
import LoyaltyPartnersPage from './LoyaltyPartnersPage';
import LoyaltyPartnerApplicationsPage from './LoyaltyPartnerApplicationsPage';
import CreateVendorBoothPollPage from './CreateVendorBoothPollPage';
import VendorBoothPollPage from './VendorBoothPollPage';
import { Icons } from '../utils/icons';

const EventOfficeDashboard = () => {
  const menuItems = [
    {
      id: 'home',
      label: 'Home',
      icon: Icons.home,
      path: '/event-office'
    },
    {
      id: 'all-events',
      label: 'All Events',
      icon: Icons.calendar,
      path: '/event-office/events'
    },
    {
      id: 'archived-events',
      label: 'Archived Events',
      icon: Icons.archive,
      path: '/event-office/archived-events'
    },
    {
      id: 'pending-workshops',
      label: 'Pending Workshops',
      icon: Icons.workshop,
      path: '/event-office/pending-workshops'
    },
    {
      id: 'create-bazaar',
      label: 'Create Bazaar',
      icon: Icons.bazaar,
      path: '/event-office/create-bazaar'
    },
    {
      id: 'create-trip',
      label: 'Create Trip',
      icon: Icons.trip,
      path: '/event-office/create-trip'
    },
    {
      id: 'create-conference',
      label: 'Create Conference',
      icon: Icons.conference,
      path: '/event-office/create-conference'
    },
    {
      id: 'create-gym-session',
      label: 'Create Gym Session',
      icon: Icons.gym,
      path: '/event-office/create-gym-session'
    },
    {
      id: 'create-special-event',
      label: 'Create Special Event',
      icon: Icons.calendar,
      path: '/event-office/create-special-event'
    },
    {
      id: 'special-events',
      label: 'My Special Events',
      icon: Icons.calendar,
      path: '/event-office/special-events'
    },
    {
      id: 'view-suggestions',
      label: 'Event Suggestions',
      icon: Icons.calendar,
      path: '/event-office/view-suggestions'
    },
    {
      id: 'gym-schedule',
      label: 'Gym Schedule',
      icon: Icons.gym,
      path: '/event-office/gym-schedule'
    },
    {
      id: 'vendor-applications',
      label: 'Vendor Applications',
      icon: Icons.list,
      path: '/event-office/vendor-applications'
    },
    {
      id: 'export-registrations',
      label: 'Export Registrations',
      icon: Icons.download,
      path: '/event-office/export-registrations'
    },
    {
      id: 'attendees-report',
      label: 'Attendees Report',
      icon: Icons.document,
      path: '/event-office/attendees-report'
    },
    {
      id: 'sales-report',
      label: 'Sales Report',
      icon: Icons.wallet,
      path: '/event-office/sales-report'
    },
    {
      id: 'qr-code-generation',
      label: 'Generate QR Codes',
      icon: Icons.document,
      path: '/event-office/qr-code-generation'
    },
    {
      id: 'loyalty-partners',
      label: 'GUC Loyalty Partners',
      icon: Icons.star,
      path: '/event-office/loyalty-partners'
    },
    {
      id: 'loyalty-partner-applications',
      label: 'Loyalty Partner Applications',
      icon: Icons.list,
      path: '/event-office/loyalty-partner-applications'
    },
    {
      id: 'vendor-booth-polls',
      label: 'Vendor Booth Polls',
      icon: Icons.poll,
      path: '/event-office/vendor-booth-polls/create'
    }
  ];

  return (
    <DashboardLayout 
      menuItems={menuItems} 
      title="Event Office Dashboard"
      subtitle="Manage events and bazaars"
    >
      <Routes>
        <Route index element={<EventOfficeHomePage />} />
        <Route path="events" element={<AllEventsPage />} />
        <Route path="archived-events" element={<ArchivedEventsPage />} />
        <Route path="pending-workshops" element={<PendingWorkshopsPage />} />
        <Route path="create-bazaar" element={<CreateBazaarPage />} />
        <Route path="create-trip" element={<CreateTripPage />} />
        <Route path="create-conference" element={<CreateConferencePage />} />
        <Route path="create-gym-session" element={<CreateGymSessionPage />} />
        <Route path="create-special-event" element={<CreateSpecialEventPage />} />
        <Route path="special-events" element={<SpecialEventsListPage />} />
        <Route path="view-suggestions" element={<ViewSuggestionsPage />} />
        <Route path="gym-schedule" element={<GymSchedulePage />} />
        <Route path="vendor-applications" element={<VendorApplicationsPage />} />
        <Route path="export-registrations" element={<ExportRegistrationsPage />} />
        <Route path="attendees-report" element={<AttendeesReportPage />} />
        <Route path="sales-report" element={<SalesReportPage />} />
        <Route path="qr-code-generation" element={<QRCodeGenerationPage />} />
        <Route path="loyalty-partners" element={<LoyaltyPartnersPage />} />
        <Route path="loyalty-partner-applications" element={<LoyaltyPartnerApplicationsPage />} />
        <Route path="vendor-booth-polls/create" element={<CreateVendorBoothPollPage />} />
        <Route path="vendor-booth-polls/:pollId" element={<VendorBoothPollPage />} />
        <Route path="*" element={<Navigate to="/event-office" replace />} />
      </Routes>
    </DashboardLayout>
  );
};

export default EventOfficeDashboard;

