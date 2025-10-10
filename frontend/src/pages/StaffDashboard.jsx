// src/pages/StaffDashboard.jsx
import React from "react";
import { Link } from "react-router-dom";
import LogoutButton from "../components/LogoutButton";
import EventsExplorePage from "./EventsExplorePage";

const StaffDashboard = () => {
  const userData = JSON.parse(localStorage.getItem("userData") || "{}");

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        minHeight: "100vh",
        backgroundColor: "#fafafa",
      }}
    >
      {/* ===== Header ===== */}
      <header
        style={{
          background: "#111",
          color: "#fff",
          padding: "20px 30px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          borderBottom: "2px solid #000",
        }}
      >
        <div>
          <h1 style={{ margin: 0 }}>Staff Dashboard</h1>
          <p style={{ margin: "6px 0", fontSize: 15, color: "#e5e5e5" }}>
            Welcome, <b>{userData.firstName} {userData.lastName}</b>!
          </p>
        </div>

        <Link
          to="/gym"
          style={{
            background: "#fff",
            color: "#111",
            borderRadius: 8,
            padding: "8px 14px",
            textDecoration: "none",
            fontWeight: 600,
          }}
        >
          Gym Sessions
        </Link>
      </header>

      {/* ===== Main Content (Events Explorer) ===== */}
      <main style={{ flex: 1, padding: "24px 30px" }}>
        <EventsExplorePage />
      </main>

      {/* ===== Footer (Logout) ===== */}
      <footer
        style={{
          textAlign: "center",
          padding: "20px",
          borderTop: "1px solid #ddd",
          background: "#fff",
        }}
      >
        <LogoutButton />
      </footer>
    </div>
  );
};

export default StaffDashboard;
