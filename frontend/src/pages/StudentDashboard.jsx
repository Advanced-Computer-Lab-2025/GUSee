import React, { useState } from "react";
import LogoutButton from "../components/LogoutButton";
import EventsExplorePage from "./EventsExplorePage";
import CourtReservation from "../components/CourtReservation";
import GymPage from "./GymPage";
import MyRegistrations from "../components/MyRegistrations";
import LoyaltyPartnersPage from "./LoyaltyPartnersPage";
import NotificationBell from "../components/NotificationBell";

export default function StudentDashboard() {
  const userData = JSON.parse(localStorage.getItem("userData") || "{}");
  const [activeTab, setActiveTab] = useState("events"); // 'events', 'registrations', 'courts', 'gym', 'loyalty'

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        minHeight: "100vh",
        backgroundColor: "#fafafa",
      }}
    >
      {/* ===== Header Section ===== */}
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
          <h1 style={{ margin: 0 }}>Student Dashboard</h1>
          <p style={{ margin: "6px 0", fontSize: 15, color: "#e5e5e5" }}>
            Welcome, <b>{userData.firstName} {userData.lastName}</b>!
          </p>
        </div>

        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          <NotificationBell />
          <button
            onClick={() => setActiveTab("events")}
            style={{
              background: activeTab === "events" ? "#fff" : "transparent",
              color: activeTab === "events" ? "#111" : "#fff",
              border: "1px solid #fff",
              borderRadius: "8px",
              padding: "8px 16px",
              cursor: "pointer",
              fontWeight: "600",
            }}
          >
            🎪 Events
          </button>

          <button
            onClick={() => setActiveTab("registrations")}
            style={{
              background: activeTab === "registrations" ? "#fff" : "transparent",
              color: activeTab === "registrations" ? "#111" : "#fff",
              border: "1px solid #fff",
              borderRadius: "8px",
              padding: "8px 16px",
              cursor: "pointer",
              fontWeight: "600",
            }}
          >
            📋 My Registrations
          </button>

          <button
            onClick={() => setActiveTab("courts")}
            style={{
              background: activeTab === "courts" ? "#fff" : "transparent",
              color: activeTab === "courts" ? "#111" : "#fff",
              border: "1px solid #fff",
              borderRadius: "8px",
              padding: "8px 16px",
              cursor: "pointer",
              fontWeight: "600",
            }}
          >
            🏟️ Courts
          </button>

          <button
            onClick={() => setActiveTab("gym")}
            style={{
              background: activeTab === "gym" ? "#fff" : "transparent",
              color: activeTab === "gym" ? "#111" : "#fff",
              border: "1px solid #fff",
              borderRadius: "8px",
              padding: "8px 16px",
              cursor: "pointer",
              fontWeight: "600",
            }}
          >
            💪 Gym
          </button>

          <button
            onClick={() => setActiveTab("loyalty")}
            style={{
              background: activeTab === "loyalty" ? "#fff" : "transparent",
              color: activeTab === "loyalty" ? "#111" : "#fff",
              border: "1px solid #fff",
              borderRadius: "8px",
              padding: "8px 16px",
              cursor: "pointer",
              fontWeight: "600",
            }}
          >
            🎁 Loyalty Partners
          </button>
        </div>
      </header>

      {/* ===== Main Content ===== */}
      <main style={{ flex: 1, padding: "24px 30px" }}>
        {activeTab === "events" && <EventsExplorePage />}
        {activeTab === "registrations" && <MyRegistrations />}
        {activeTab === "courts" && <CourtReservation />}
        {activeTab === "gym" && <GymPage />}
        {activeTab === "loyalty" && <LoyaltyPartnersPage />}
      </main>

      {/* ===== Logout Button ===== */}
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
}
