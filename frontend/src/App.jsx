import React from 'react';
import AuthPage from './pages/AuthPage';
import StudentDashboard from './pages/StudentDashboard';
import StaffDashboard from './pages/StaffDashboard';
import ProfessorDashboard from './pages/ProfessorDashboard';
import TADashboard from './pages/TADashboard';
import VendorDashboard from './pages/VendorDashboard';
import AdminDashboard from './pages/AdminDashboard';
import EventOfficeDashboard from './pages/EventOfficeDashboard';
import '../src/index.css';
import EventsExplorePage from './pages/EventsExplorePage'; 
function App() {
  // Checks if user is logged in
  const sessionId = localStorage.getItem('sessionId');
  const userRole = localStorage.getItem('userRole');

  if (!sessionId) {
    return <AuthPage />;
  }
  const isEventsPage =
    window.location.pathname === '/events' ||
    window.location.hash === '#/events';

  if (isEventsPage) {
    return <EventsExplorePage />;
  }

  // dashboard based on role
  const renderDashboard = () => {
    switch (userRole) {
      case 'student': return <StudentDashboard />;
      case 'staff': return <StaffDashboard />;
      case 'professor': return <ProfessorDashboard />;
      case 'ta': return <TADashboard />;
      case 'vendor': return <VendorDashboard />;
      case 'admin': return <AdminDashboard />;
      case 'event_office': return <EventOfficeDashboard />;
      default: return <AuthPage />;
    }
  };

  return (
    <div className="App">
      {renderDashboard()}
    </div>
  );
}

export default App;