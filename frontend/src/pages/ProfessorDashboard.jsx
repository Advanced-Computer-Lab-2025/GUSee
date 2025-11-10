import React, { useState, useEffect } from "react"; // <-- added useEffect
import { useNavigate } from "react-router-dom";
import LogoutButton from "../components/LogoutButton";
import ProfessorWorkshopsList from "../components/ProfessorWorkshopsList";
import CreateWorkshopForm from "../components/CreateWorkshopForm";
import EditWorkshopForm from "../components/EditWorkshopForm";
import axios from "axios"; // <-- added for API calls
import { FaBell } from "react-icons/fa";



const ProfessorDashboard = () => {
  const navigate = useNavigate();
  const userData = JSON.parse(localStorage.getItem("userData") || "{}");
  const [view, setView] = useState("list");
  const [selectedWorkshop, setSelectedWorkshop] = useState(null);
  const [showNotifications, setShowNotifications] = useState(false);

  // --- NEW STATE for workshop details and notifications ---
  const [workshopDetails, setWorkshopDetails] = useState(null);
  const [notifications, setNotifications] = useState([]);

  const handleEditClick = (workshop) => {
    setSelectedWorkshop(workshop);
    setView("edit");
  };
  const handleBackToList = () => {
    setSelectedWorkshop(null);
    setWorkshopDetails(null); // <-- clear details when going back
    setView("list");
  };
  const handleCreateSuccess = () => setView("list");
  const handleEditSuccess = () => {
    setSelectedWorkshop(null);
    setView("list");
  };

  // --- NEW: fetch notifications ---
  const fetchNotifications = async () => {
    try {
      const res = await axios.get("/api/secure/workshops/notifications");
      setNotifications(res.data.notifications || []);
    } catch (err) {
      console.error("Failed to fetch notifications:", err);
    }
  };

  // --- NEW: fetch workshop participants, remaining spots, status, and requested edits ---
  const fetchWorkshopDetails = async (workshopId) => {
    try {
      const [participantsRes, statusRes] = await Promise.all([
        axios.get(`/api/secure/workshops/${workshopId}/participants`),
        axios.get(`/api/secure/workshops/${workshopId}/status`),
      ]);

      setWorkshopDetails({
        participants: participantsRes.data.participants,
        remainingSpots: participantsRes.data.remainingSpots,
        status: statusRes.data.status,
        requestedEdits: statusRes.data.requestedEdits,
      });
      setView("details");
    } catch (err) {
      console.error("Failed to fetch workshop details:", err);
    }
  };

  // --- NEW: handle "View Details" click ---
  const handleViewDetailsClick = (workshop) => {
    setSelectedWorkshop(workshop);
    fetchWorkshopDetails(workshop._id);
  };

  const getCurrentViewTitle = () => {
    switch (view) {
      case "create":
        return "Create New Workshop";
      case "edit":
        return "Edit Workshop";
      case "details":
        return selectedWorkshop ? `Workshop Details: ${selectedWorkshop.title}` : "Workshop Details";
      default:
        return "My Workshops";
    }
  };

  // --- fetch notifications on mount ---
  useEffect(() => {
    fetchNotifications();
  }, []);

  return (
    <div className="professor-dashboard">
      {/* Header */}
      <header className="dashboard-header">
        <div className="header-info">
          <h1>🎓 Professor Dashboard</h1>
          <p>Welcome, {userData.firstName} {userData.lastName}!</p>
        </div>
        <LogoutButton />
        {/* --- NEW: Notification Bell Dropdown --- */}
        <div style={{ position: "relative", marginTop: 8 }}>
          <button
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              fontSize: 24,
              position: "relative"
            }}
            onClick={() => setShowNotifications(!showNotifications)}
            title="Notifications"
          >
            <FaBell />
            {notifications.length > 0 && (
              <span
                style={{
                  position: "absolute",
                  top: -4,
                  right: -4,
                  background: "red",
                  color: "white",
                  borderRadius: "50%",
                  padding: "2px 6px",
                  fontSize: 12
                }}
              >
                {notifications.length}
              </span>
            )}
          </button>

          {showNotifications && (
            <div
              style={{
                position: "absolute",
                top: 30,
                right: 0,
                background: "white",
                border: "1px solid #ccc",
                borderRadius: 4,
                boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
                width: 300,
                maxHeight: 200,
                overflowY: "auto",
                zIndex: 10,
                padding: 8
              }}
            >
              {notifications.length === 0 ? (
                <p style={{ textAlign: "center", margin: 0 }}>No notifications</p>
              ) : (
                <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                  {notifications.map((n, i) => (
                    <li
                      key={i}
                      style={{
                        borderBottom: "1px solid #eee",
                        padding: "4px 0",
                        fontSize: 14
                      }}
                    >
                      {n.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

      </header>

      {/* Navigation Tabs + Quick Links */}
      <nav className="dashboard-tabs" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <button
          onClick={() => setView("list")}
          className={`tab-button ${view === "list" ? "active" : ""}`}
        >
          📚 My Workshops
        </button>

        <button
          onClick={() => setView("create")}
          className={`tab-button ${view === "create" ? "active" : ""}`}
        >
          ➕ Create New Workshop
        </button>

        {view === "edit" && (
          <button className="tab-button active">✏️ Edit Workshop</button>
        )}

        {/* --- NEW: Workshop Details tab button --- */}
        {view !== "create" && view !== "edit" && (
          <button
            onClick={() => handleViewDetailsClick(selectedWorkshop)}
            className={`tab-button ${view === "details" ? "active" : ""}`}
            disabled={!selectedWorkshop}
            title="View workshop details"
          >
            📊 Workshop Insights
          </button>
        )}

        {/* --- Quick navigation buttons --- */}
        <span style={{ flex: "0 0 12px" }} />
        <button onClick={() => navigate("/events")} className="tab-button" title="Browse events">
          🗓️ Events Explorer
        </button>
        <button onClick={() => navigate("/gym")} className="tab-button" title="Open gym page">
          🏋️ Gym
        </button>
      </nav>

      {/* Content Area */}
      <div className="dashboard-content">
        <div className="content-header">
          <h2>{getCurrentViewTitle()}</h2>
          {view !== "list" && view !== "details" && (
            <button onClick={handleBackToList} className="back-button">
              ← Back to List
            </button>
          )}
        </div>

        {view === "list" && <ProfessorWorkshopsList onEdit={handleEditClick} />}
        {view === "create" && <CreateWorkshopForm onBack={handleBackToList} onSuccess={handleCreateSuccess} />}
        {view === "edit" && selectedWorkshop && (
          <EditWorkshopForm workshop={selectedWorkshop} onBack={handleBackToList} onSuccess={handleEditSuccess} />
        )}

        {/* --- NEW: Workshop Details view --- */}
        {view === "details" && workshopDetails && (
          <div className="workshop-details">
            <p>Status: <strong>{workshopDetails.status}</strong></p>

            {workshopDetails.requestedEdits?.length > 0 && (
              <div>
                <h4>Requested Edits:</h4>
                <ul>
                  {workshopDetails.requestedEdits.map((edit, i) => (
                    <li key={i}>{edit}</li>
                  ))}
                </ul>
              </div>
            )}

            <h4>Participants ({workshopDetails.participants.length})</h4>
            <p>Remaining spots: {workshopDetails.remainingSpots}</p>
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Name</th>
                  <th>Email</th>
                </tr>
              </thead>
              <tbody>
                {workshopDetails.participants.map((p, i) => (
                  <tr key={i}>
                    <td>{i + 1}</td>
                    <td>{p.fullName}</td>
                    <td>{p.email}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <button onClick={handleBackToList} className="back-button">← Back to List</button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProfessorDashboard;
