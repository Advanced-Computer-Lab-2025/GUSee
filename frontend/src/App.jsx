import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import AuthPage from "./pages/AuthPage";
import VerifyEmailPage from "./pages/VerifyEmailPage";
import AdminDashboard from "./pages/AdminDashboard";
import EventOfficeDashboard from "./pages/EventOfficeDashboard";
import ProfessorDashboard from "./pages/ProfessorDashboard";
import StudentDashboard from "./pages/StudentDashboard";
import StaffDashboard from "./pages/StaffDashboard";
import TADashboard from "./pages/TADashboard";
import VendorDashboard from "./pages/VendorDashboard";
import RegisterEventPage from "./pages/RegisterEventPage";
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
  const userRole = localStorage.getItem("userRole");

  return (
    <Routes>
      {/* PUBLIC ROUTES */}
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      
      {/* PROTECTED ROUTES */}
      {sessionId ? (
        <>
          {/* Shared registration route for all authenticated users */}
          <Route path="/register/:eventType/:eventId" element={<RegisterEventPage />} />
          
          {/* Admin routes with nested routing */}
          {userRole === "admin" ? (
            <>
              <Route path="/admin/*" element={<AdminDashboard />} />
              <Route path="/" element={<Navigate to="/admin" replace />} />
            </>
          ) : userRole === "event_office" ? (
            <>
              <Route path="/event-office/*" element={<EventOfficeDashboard />} />
              <Route path="/" element={<Navigate to="/event-office" replace />} />
            </>
          ) : userRole === "professor" ? (
            <>
              <Route path="/professor/*" element={<ProfessorDashboard />} />
              <Route path="/" element={<Navigate to="/professor" replace />} />
            </>
          ) : userRole === "student" ? (
            <>
              <Route path="/student/*" element={<StudentDashboard />} />
              <Route path="/" element={<Navigate to="/student" replace />} />
            </>
          ) : userRole === "staff" ? (
            <>
              <Route path="/staff/*" element={<StaffDashboard />} />
              <Route path="/" element={<Navigate to="/staff" replace />} />
            </>
          ) : userRole === "ta" ? (
            <>
              <Route path="/ta/*" element={<TADashboard />} />
              <Route path="/" element={<Navigate to="/ta" replace />} />
            </>
          ) : userRole === "vendor" ? (
            <>
              <Route path="/vendor/*" element={<VendorDashboard />} />
              <Route path="/" element={<Navigate to="/vendor" replace />} />
            </>
          ) : (
            <Route path="/" element={<RoleSwitch />} />
          )}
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
