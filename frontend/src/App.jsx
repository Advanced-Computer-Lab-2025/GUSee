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
import VerifyEmailPage from "./pages/VerifyEmailPage";
import "./index.css";

function RoleSwitch() {
  const userRole = localStorage.getItem("userRole");
  switch (userRole) {
    case "student":
      return <StudentDashboard />;
    case "staff":
      return <StaffDashboard />;
    case "professor":
      return <ProfessorDashboard />;
    case "ta":
      return <TADashboard />;
    case "vendor":
      return <VendorDashboard />;
    case "admin":
      return <AdminDashboard />;
    case "event_office":
      return <EventOfficeDashboard />;
    default:
      return <AuthPage />;
  }
}

export default function App() {
  const sessionId = localStorage.getItem("sessionId");

  return (
    <Routes>
      {/* PUBLIC ROUTES */}
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      
      {/* PROTECTED ROUTES */}
      {sessionId ? (
        <>
          <Route path="/" element={<RoleSwitch />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </>
      ) : (
        <>
          <Route path="/" element={<AuthPage />} />
          <Route path="*" element={<AuthPage />} />
        </>
      )}
    </Routes>
  );
}
