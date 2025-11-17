import React, { useState, useEffect } from "react"; // <-- added useEffect
import { useNavigate } from "react-router-dom";
import LogoutButton from "../components/LogoutButton";
import ProfessorWorkshopsList from "../components/ProfessorWorkshopsList";
import CreateWorkshopForm from "../components/CreateWorkshopForm";
import EditWorkshopForm from "../components/EditWorkshopForm";
import { eventAPI } from "../services/api"; // <-- use the proper API functions
import { FaBell } from "react-icons/fa";
import MyRegistrations from "../components/MyRegistrations";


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
  setWorkshopDetails(null);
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
    const sessionId = localStorage.getItem('sessionId');
    const res = await fetch("http://localhost:4000/api/workshops/notifications", {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session'
      },
    });
    
    if (res.ok) {
      const data = await res.json();
      setNotifications(data.notifications || []);
    } else {
      console.error("Failed to fetch notifications:", res.status);
    }
  } catch (err) {
    console.error("Failed to fetch notifications:", err);
  }
};

  // --- NEW: fetch workshop participants, remaining spots, status, and requested edits ---
  // --- NEW: fetch workshop participants, remaining spots, status, and requested edits ---
const fetchWorkshopDetails = async (workshopId) => {
  try {
    console.log("🔍 Fetching details for workshop:", workshopId);
    console.log("📊 Selected workshop data:", selectedWorkshop);
    
    let participants = [];
    let remainingSpots = 0;
    let status = "unknown";
    let requestedEdits = [];

    // Try to get participants from API - USING PROPER API FUNCTION
    try {
      // We need to create a new API function for participants
      // For now, let's use axios but with the correct base URL
      const sessionId = localStorage.getItem('sessionId');
      const participantsRes = await fetch(`http://localhost:4000/api/workshops/${workshopId}/participants`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session'
        },
      });
      
      if (participantsRes.ok) {
        const data = await participantsRes.json();
        participants = data.participants || [];
        remainingSpots = data.remainingSpots || 0;
        console.log("✅ Participants API data:", participants);
      } else {
        throw new Error(`Failed to fetch participants: ${participantsRes.status}`);
      }
    } catch (partError) {
      console.error("❌ Failed to fetch participants:", partError);
      // Use fallback - get from workshop data
      participants = [];
      remainingSpots = selectedWorkshop?.capacity || 0;
    }

    // Try to get status from API - USING PROPER API FUNCTION
    try {
      const sessionId = localStorage.getItem('sessionId');
      const statusRes = await fetch(`http://localhost:4000/api/workshops/${workshopId}/status`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session'
        },
      });
      
      if (statusRes.ok) {
        const data = await statusRes.json();
        status = data.status || "unknown";
        requestedEdits = data.requestedEdits || [];
        console.log("✅ Status API data:", status, requestedEdits);
      } else {
        throw new Error(`Failed to fetch status: ${statusRes.status}`);
      }
    } catch (statusError) {
      console.error("❌ Failed to fetch status:", statusError);
      // Use fallback data from the workshop object
      status = selectedWorkshop?.status || "draft";
      requestedEdits = selectedWorkshop?.revisionNotes ? [selectedWorkshop.revisionNotes] : [];
    }

    // If API returned unknown, use workshop data
    if (status === "unknown" && selectedWorkshop?.status) {
      status = selectedWorkshop.status;
    }

    setWorkshopDetails({
      participants,
      remainingSpots,
      status,
      requestedEdits,
    });
    setView("details");
    console.log("✅ Successfully set workshop details:", { status, remainingSpots, participantsCount: participants.length });
    
  } catch (err) {
    console.error("❌ Failed to fetch workshop details:", err);
    // Ultimate fallback
    setWorkshopDetails({
      participants: [],
      remainingSpots: selectedWorkshop?.capacity || 0,
      status: selectedWorkshop?.status || "draft",
      requestedEdits: selectedWorkshop?.revisionNotes ? [selectedWorkshop.revisionNotes] : [],
    });
    setView("details");
  }
};

  // --- NEW: handle "View Details" click ---
  const handleViewDetailsClick = (workshop) => {
  console.log("🎯 Workshop Insights clicked for:", workshop);
  console.log("📊 Workshop status:", workshop.status);
  console.log("📊 Workshop revisionNotes:", workshop.revisionNotes);
  console.log("📊 Workshop capacity:", workshop.capacity);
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
    case "registrations":
      return "My Registrations";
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

        <button
          onClick={() => setView("registrations")}
          className={`tab-button ${view === "registrations" ? "active" : ""}`}
        >
          📋 My Registrations
        </button>

        {view === "edit" && (
          <button className="tab-button active">✏️ Edit Workshop</button>
        )}

        {/* --- NEW: Workshop Details tab button --- */}
        {view !== "create" && view !== "edit" && view !== "registrations" && (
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
        <button
              onClick={() => navigate('/loyalty')}
              style={{
                padding: "10px 20px",
                borderRadius: 10,
                border: "1px solid #E5E7EB",
                background: "#fff",
                color: "#374151",
                fontWeight: "600",
                fontSize: "14px",
                cursor: "pointer",
                transition: "all 0.2s",
                display: "flex",
                alignItems: "center",
                gap: 8
              }}
              onMouseEnter={(e) => {
                e.target.style.background = "#F9FAFB";
                e.target.style.borderColor = "#D1D5DB";
              }}
              onMouseLeave={(e) => {
                e.target.style.background = "#fff";
                e.target.style.borderColor = "#E5E7EB";
              }}
            >
              🎁 GUC Loyalty Program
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

        {view === "list" && (
  <ProfessorWorkshopsList 
    onEdit={handleEditClick} 
    onViewDetails={handleViewDetailsClick} 
  />
)}
        {view === "create" && <CreateWorkshopForm onBack={handleBackToList} onSuccess={handleCreateSuccess} />}
        {view === "edit" && selectedWorkshop && (
          <EditWorkshopForm workshop={selectedWorkshop} onBack={handleBackToList} onSuccess={handleEditSuccess} />
        )}
        {view === "registrations" && <MyRegistrations />}
        {/* --- NEW: Workshop Details view --- */}
        {view === "details" && workshopDetails && (
  <div className="workshop-details" style={{ padding: '20px', maxWidth: '800px', margin: '0 auto' }}>
    <h3>Workshop Details: {selectedWorkshop?.name || "Unknown Workshop"}</h3>
    
    <div style={{ marginBottom: '20px', padding: '15px', backgroundColor: '#f5f5f5', borderRadius: '8px' }}>
      <p><strong>Status:</strong> <span style={{ 
        color: workshopDetails.status === 'approved' ? 'green' : 
               workshopDetails.status === 'pending' ? 'orange' : 
               workshopDetails.status === 'rejected' ? 'red' : 'gray',
        fontWeight: 'bold'
      }}>{workshopDetails.status.toUpperCase()}</span></p>
      
      <p><strong>Remaining Spots:</strong> {workshopDetails.remainingSpots} out of {selectedWorkshop?.capacity || 0}</p>
    </div>

    {workshopDetails.requestedEdits?.length > 0 && (
      <div style={{ marginBottom: '20px', padding: '15px', backgroundColor: '#fff3cd', borderRadius: '8px', border: '1px solid #ffeaa7' }}>
        <h4 style={{ color: '#856404', marginTop: 0 }}>📝 Requested Edits:</h4>
        <ul style={{ margin: 0, paddingLeft: '20px' }}>
          {workshopDetails.requestedEdits.map((edit, i) => (
            <li key={i} style={{ marginBottom: '8px' }}>{edit}</li>
          ))}
        </ul>
      </div>
    )}

    <div style={{ marginBottom: '20px' }}>
      <h4>Participants ({workshopDetails.participants.length})</h4>
      
      {workshopDetails.participants.length === 0 ? (
        <p style={{ padding: '20px', textAlign: 'center', backgroundColor: '#f8f9fa', borderRadius: '8px' }}>
          No participants registered yet.
        </p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #ddd' }}>
            <thead>
              <tr style={{ backgroundColor: '#f8f9fa' }}>
                <th style={{ padding: '12px', border: '1px solid #ddd', textAlign: 'left' }}>#</th>
                <th style={{ padding: '12px', border: '1px solid #ddd', textAlign: 'left' }}>Name</th>
                <th style={{ padding: '12px', border: '1px solid #ddd', textAlign: 'left' }}>Email</th>
              </tr>
            </thead>
            <tbody>
              {workshopDetails.participants.map((p, i) => (
                <tr key={i}>
                  <td style={{ padding: '12px', border: '1px solid #ddd' }}>{i + 1}</td>
                  <td style={{ padding: '12px', border: '1px solid #ddd' }}>{p.fullName}</td>
                  <td style={{ padding: '12px', border: '1px solid #ddd' }}>{p.email}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>

    <button 
      onClick={handleBackToList} 
      className="back-button"
      style={{ padding: '10px 20px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
    >
      ← Back to List
    </button>
  </div>
)}
      </div>
    </div>
  );
};

export default ProfessorDashboard;
