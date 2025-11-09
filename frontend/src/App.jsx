import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import AuthPage from "./pages/AuthPage";
import StudentDashboard from "./pages/StudentDashboard";
import StaffDashboard from "./pages/StaffDashboard";
import ProfessorDashboard from "./pages/ProfessorDashboard";
import TADashboard from "./pages/TADashboard";
import VendorDashboard from "./pages/VendorDashboard";
import AdminDashboard from "./pages/AdminDashboard";
import EventOfficeDashboard from "./pages/EventOfficeDashboard";
import "./index.css";
import EventsExplorePage from "./pages/EventsExplorePage";
import GymPage from "./pages/GymPage";
import VerifyEmailPage from "./pages/VerifyEmailPage";
import LoyaltyPartnersPage from "./pages/LoyaltyPartnersPage";
import VendorPollsPage from "./pages/VendorPollsPage";
import WalletPage from "./pages/WalletPage";

function RoleSwitch() {
  const userRole = localStorage.getItem("userRole");
  switch (userRole) {
    case "student":       return <StudentDashboard />;
    case "staff":         return <StaffDashboard />;
    case "professor":     return <ProfessorDashboard />;
    case "ta":            return <TADashboard />;
    case "vendor":        return <VendorDashboard />;
    case "admin":         return <AdminDashboard />;
    case "event_office":  return <EventOfficeDashboard />;
    default:              return <AuthPage />;
  }
}

export default function App() {
  const sessionId = localStorage.getItem("sessionId");

  return (
    <Routes>
      {/* PUBLIC ROUTES - accessible without login */}
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      
      {/* If logged in, show protected routes */}
      {sessionId ? (
        <>
          <Route path="/" element={<RoleSwitch />} />
          <Route path="/events" element={<EventsExplorePage />} />
          <Route path="/gym" element={<GymPage />} />
          <Route path="/loyalty" element={<LoyaltyPartnersPage />} />
          <Route path="/polls" element={<VendorPollsPage />} />
          <Route path="/wallet" element={<WalletPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </>
      ) : (
        /* If not logged in, only show auth page for root, otherwise specific public routes */
        <>
          <Route path="/" element={<AuthPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="*" element={<AuthPage />} />
        </>
      )}
    </Routes>
  );
}