import React, { useEffect, useState } from "react";
import { eventAPI } from "../services/api";
import EditWorkshopForm from "./EditWorkshopForm";

export default function ProfessorWorkshopsList({ onEdit, onViewDetails }) {
  const [workshops, setWorkshops] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");

  const fetchWorkshops = async () => {
    try {
      setLoading(true);
      setError("");
      
      const userData = JSON.parse(localStorage.getItem("userData") || "{}");
      const professorId = userData._id;
      
      if (!professorId) {
        throw new Error("No professor ID found. Please login again.");
      }

      console.log("🔄 Fetching workshops for professor:", professorId);

      const response = await eventAPI.getWorkshops();
      console.log("📋 All workshops response:", response);

      const professorWorkshops = response.workshops?.filter(
        workshop => workshop.createdBy === professorId
      ) || [];

      console.log("✅ Professor's workshops:", professorWorkshops);
      setWorkshops(professorWorkshops);

    } catch (error) {
      console.error("❌ Error fetching workshops:", error);
      setError("Failed to load workshops: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWorkshops();
  }, []);

  const filteredWorkshops = workshops.filter(workshop => {
    if (filter === "all") return true;
    return workshop.status === filter;
  });

  const getStatusBadge = (status) => {
    const statusConfig = {
      draft: { color: "bg-gray-100 text-gray-800", label: "Draft" },
      pending: { color: "bg-yellow-100 text-yellow-800", label: "⏳ Under Review" },
      approved: { color: "bg-green-100 text-green-800", label: "✅ Approved & Locked" },
      rejected: { color: "bg-red-100 text-red-800", label: "❌ Rejected" },
      needs_revision: { color: "bg-orange-100 text-orange-800", label: "✏️ Needs Revision" }
    };
    
    const config = statusConfig[status] || statusConfig.draft;
    
    return (
      <span className={`px-3 py-1 rounded-full text-sm font-medium ${config.color}`}>
        {config.label}
      </span>
    );
  };

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric"
    });
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return "N/A";
    return new Date(dateString).toLocaleString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  const handleEditSuccess = () => {
    setEditingId(null);
    fetchWorkshops();
    if (onEdit) onEdit();
  };

  const getStatusCounts = () => {
    const counts = {
      all: workshops.length,
      pending: workshops.filter(w => w.status === "pending").length,
      approved: workshops.filter(w => w.status === "approved").length,
      rejected: workshops.filter(w => w.status === "rejected").length,
      needs_revision: workshops.filter(w => w.status === "needs_revision").length,
    };
    return counts;
  };

  // Check if workshop can be edited
  const canEditWorkshop = (workshop) => {
    return workshop.status === 'draft' || workshop.status === 'needs_revision' || workshop.status === 'rejected';
  };

  const getEditButtonText = (workshop) => {
    if (workshop.status === 'approved') return 'Locked 🔒';
    if (workshop.status === 'pending') return 'Under Review ⏳';
    return 'Edit';
  };

  const statusCounts = getStatusCounts();

  if (loading) {
    return (
      <div className="management-section">
        <div className="section-header">
          <h2>📚 My Workshops</h2>
        </div>
        <div className="loading">Loading workshops...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="management-section">
        <div className="section-header">
          <h2>📚 My Workshops</h2>
        </div>
        <div className="error-message">
          <p>{error}</p>
          <button onClick={fetchWorkshops} className="btn-primary mt-4">
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="management-section">
      {/* Header */}
      <div className="section-header">
        <h2>📚 My Workshops</h2>
        <button onClick={fetchWorkshops} className="btn-secondary">
          🔄 Refresh
        </button>
      </div>

      {/* Stats Overview */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-number">{statusCounts.all}</div>
          <div className="stat-label">Total Workshops</div>
        </div>
        <div className="stat-card">
          <div className="stat-number">{statusCounts.pending}</div>
          <div className="stat-label">Under Review</div>
        </div>
        <div className="stat-card">
          <div className="stat-number">{statusCounts.approved}</div>
          <div className="stat-label">Approved</div>
        </div>
        <div className="stat-card">
          <div className="stat-number">{statusCounts.needs_revision}</div>
          <div className="stat-label">Needs Revision</div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="filter-tabs">
        {[
          { key: "all", label: "All", count: statusCounts.all },
          { key: "pending", label: "Under Review", count: statusCounts.pending },
          { key: "approved", label: "Approved", count: statusCounts.approved },
          { key: "rejected", label: "Rejected", count: statusCounts.rejected },
          { key: "needs_revision", label: "Needs Revision", count: statusCounts.needs_revision },
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key)}
            className={`filter-tab ${filter === tab.key ? "active" : ""}`}
          >
            {tab.label}
            <span className="tab-count">{tab.count}</span>
          </button>
        ))}
      </div>

      {/* Workshops Grid */}
      {filteredWorkshops.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">📚</div>
          <h3>No workshops found</h3>
          <p>
            {filter === "all" 
              ? "You haven't created any workshops yet." 
              : `No workshops with ${filter.replace('_', ' ')} status.`
            }
          </p>
        </div>
      ) : (
        <div className="events-grid">
          {filteredWorkshops.map((workshop) => (
            <div key={workshop._id} className="event-card workshop-card">
              {/* Card Header */}
              <div className="event-card-header">
                <h3 className="event-title">{workshop.name || "Untitled Workshop"}</h3>
                <div className="event-actions">
  {getStatusBadge(workshop.status)}
  
  {/* View Details Button - ALWAYS visible */}
  <button
    onClick={() => onViewDetails(workshop)}
    className="action-btn primary"
    title="View participants and details"
  >
    📊 Insights
  </button>
  
  {/* Edit Button */}
  <button
    onClick={() => setEditingId(editingId === workshop._id ? null : workshop._id)}
    disabled={!canEditWorkshop(workshop)}
    className={`action-btn ${
      editingId === workshop._id ? "secondary" : 
      !canEditWorkshop(workshop) ? "disabled" : "primary"
    }`}
  >
    {editingId === workshop._id ? "Close" : getEditButtonText(workshop)}
  </button>
</div>
              </div>

              {/* Workshop Details */}
              <div className="event-details">
                <div className="detail-row">
                  <span className="detail-label">📍 Location:</span>
                  <span className="detail-value">{workshop.location}</span>
                </div>
                
                <div className="detail-row">
                  <span className="detail-label">📅 Date & Time:</span>
                  <span className="detail-value">
                    {formatDateTime(workshop.startDate)} - {formatDateTime(workshop.endDate)}
                  </span>
                </div>

                <div className="detail-row">
                  <span className="detail-label">👨‍🏫 Faculty:</span>
                  <span className="detail-value">{workshop.faculty || "N/A"}</span>
                </div>

                <div className="detail-row">
                  <span className="detail-label">🎓 Professors:</span>
                  <span className="detail-value">
                    {workshop.professors?.join(", ") || "N/A"}
                  </span>
                </div>

                <div className="detail-grid">
                  <div className="detail-item">
                    <span className="detail-label">💰 Budget:</span>
                    <span className="detail-value">${workshop.requiredBudget || "0"}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">🎯 Funding:</span>
                    <span className="detail-value">{workshop.fundingSource || "N/A"}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">👥 Capacity:</span>
                    <span className="detail-value">{workshop.capacity || "N/A"}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">⏰ Reg Deadline:</span>
                    <span className="detail-value">{formatDate(workshop.registrationDeadline)}</span>
                  </div>
                </div>

                {/* Description */}
                {workshop.description && (
                  <div className="detail-row">
                    <span className="detail-label">📝 Description:</span>
                    <span className="detail-value description-text">{workshop.description}</span>
                  </div>
                )}

                {/* Status Messages */}
                {workshop.revisionNotes && (
                  <div className="status-message revision">
                    <strong>📝 Revision Requested by Events Office:</strong> {workshop.revisionNotes}
                  </div>
                )}

                {workshop.rejectionReason && (
                  <div className="status-message rejected">
                    <strong>❌ Rejection Reason:</strong> {workshop.rejectionReason}
                  </div>
                )}

                {/* Approved Message */}
                {workshop.status === 'approved' && (
                  <div className="status-message approved">
                    <strong>✅ Approved & Locked:</strong> This workshop has been approved and published. No further edits are allowed.
                  </div>
                )}

                {/* Pending Message */}
                {workshop.status === 'pending' && (
                  <div className="status-message pending">
                    <strong>⏳ Under Review:</strong> Your workshop is currently being reviewed by the Events Office.
                  </div>
                )}
              </div>

              {/* Edit Form */}
              {editingId === workshop._id && canEditWorkshop(workshop) && (
                <div className="edit-form-container">
                  <EditWorkshopForm 
                    workshop={workshop} 
                    onSuccess={handleEditSuccess}
                    onCancel={() => setEditingId(null)}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Quick Stats */}
      <div className="quick-stats">
        <p>
          Showing <strong>{filteredWorkshops.length}</strong> of <strong>{workshops.length}</strong> workshops
          {filter !== "all" && ` (filtered by ${filter.replace('_', ' ')})`}
        </p>
        <p className="text-sm text-gray-600 mt-2">
          <strong>Note:</strong> Workshops can only be edited when in "Draft", "Needs Revision", or "Rejected" status.
        </p>
      </div>
    </div>
  );
}