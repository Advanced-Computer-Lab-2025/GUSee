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

  // If not logged in, always show AuthPage for any route
  if (!sessionId) return <AuthPage />;

  // Logged in: use proper routes
  return (
    <Routes>
      <Route path="/events" element={<EventsExplorePage />} />
      <Route path="/gym" element={<GymPage />} />  
      <Route path="/" element={<RoleSwitch />} />
      {/* fallback: anything unknown -> home */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

