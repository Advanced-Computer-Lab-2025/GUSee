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

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">🎓 Professor Dashboard</h1>
          <p className="text-gray-600">
            Welcome, {userData.firstName} {userData.lastName}!
          </p>
        </div>
        <LogoutButton />
      </div>

      {/* Navigation buttons */}
      <div className="flex justify-center space-x-4 mb-6">
        <button
          onClick={() => setView("list")}
          className={`px-4 py-2 rounded-xl font-semibold ${
            view === "list"
              ? "bg-blue-600 text-white"
              : "bg-white border border-blue-600 text-blue-600"
          }`}
        >
          My Workshops
        </button>

        <button
          onClick={() => setView("create")}
          className={`px-4 py-2 rounded-xl font-semibold ${
            view === "create"
              ? "bg-green-600 text-white"
              : "bg-white border border-green-600 text-green-600"
          }`}
        >
          + Create New Workshop
        </button>
      </div>

      {/* Content Area */}
      <div className="bg-white shadow-lg rounded-2xl p-6 max-w-5xl mx-auto">
        {view === "list" && (
          <ProfessorWorkshopsList onEdit={handleEditClick} />
        )}

        {view === "create" && (
          <CreateWorkshopForm onBack={handleBackToList} />
        )}

        {view === "edit" && selectedWorkshop && (
          <EditWorkshopForm
            workshop={selectedWorkshop}
            onBack={handleBackToList}
          />
        )}
      </div>
    </div>
  );
};

export default ProfessorDashboard;
