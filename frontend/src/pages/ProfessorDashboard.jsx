import React, { useState } from "react";
import LogoutButton from "../components/LogoutButton";
import ProfessorWorkshopsList from "../components/ProfessorWorkshopsList";
import CreateWorkshopForm from "../components/CreateWorkshopForm";
import EditWorkshopForm from "../components/EditWorkshopForm";

const ProfessorDashboard = () => {
  const userData = JSON.parse(localStorage.getItem("userData") || "{}");
  const [view, setView] = useState("list"); // "list" | "create" | "edit"
  const [selectedWorkshop, setSelectedWorkshop] = useState(null);

  const handleEditClick = (workshop) => {
    setSelectedWorkshop(workshop);
    setView("edit");
  };

  const handleBackToList = () => {
    setSelectedWorkshop(null);
    setView("list");
  };

  const handleCreateSuccess = () => {
    setView("list");
  };

  const handleEditSuccess = () => {
    setSelectedWorkshop(null);
    setView("list");
  };

  const getCurrentViewTitle = () => {
    switch (view) {
      case "create":
        return "Create New Workshop";
      case "edit":
        return "Edit Workshop";
      default:
        return "My Workshops";
    }
  };

  return (
    <div className="professor-dashboard">
      {/* Header */}
      <header className="dashboard-header">
        <div className="header-info">
          <h1>🎓 Professor Dashboard</h1>
          <p>Welcome, {userData.firstName} {userData.lastName}!</p>
        </div>
        <LogoutButton />
      </header>

      {/* Navigation Tabs */}
      <nav className="dashboard-tabs">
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
          <button className="tab-button active">
            ✏️ Edit Workshop
          </button>
        )}
      </nav>

      {/* Content Area */}
      <div className="dashboard-content">
        <div className="content-header">
          <h2>{getCurrentViewTitle()}</h2>
          {view !== "list" && (
            <button
              onClick={handleBackToList}
              className="back-button"
            >
              ← Back to List
            </button>
          )}
        </div>

        {/* View Content */}
        {view === "list" && (
          <ProfessorWorkshopsList onEdit={handleEditClick} />
        )}

        {view === "create" && (
          <CreateWorkshopForm 
            onBack={handleBackToList}
            onSuccess={handleCreateSuccess}
          />
        )}

        {view === "edit" && selectedWorkshop && (
          <EditWorkshopForm
            workshop={selectedWorkshop}
            onBack={handleBackToList}
            onSuccess={handleEditSuccess}
          />
        )}
      </div>

      {/* Quick Stats Footer */}
      
    </div>
  );
};

export default ProfessorDashboard;