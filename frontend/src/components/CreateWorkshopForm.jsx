import React, { useState } from "react";
import { eventAPI } from "../services/api";
import RoleSelectionModal from "./RoleSelectionModal";

export default function CreateWorkshopForm({ onBack, onSuccess }) {
  const [formData, setFormData] = useState({
    name: "",
    location: "GUC Cairo",
    startDate: "",
    endDate: "",
    startTime: "",
    endTime: "",
    description: "",
    agenda: "",
    faculty: "",
    professors: "",
    requiredBudget: "",
    fundingSource: "GUC",
    extraResources: "",
    capacity: "",
    registrationDeadline: "",
    allowedRoles: []
  });

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleRolesSave = (selectedRoles) => {
    setFormData(prev => ({
      ...prev,
      allowedRoles: selectedRoles
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");
    setLoading(true);

    try {
      // Get professor ID from localStorage
      const professorData = JSON.parse(localStorage.getItem("userData"));
      if (!professorData || !professorData._id) {
        throw new Error("No professor ID found in localStorage");
      }

      // Combine date and time for proper datetime format
      const startDateTime = new Date(`${formData.startDate}T${formData.startTime}`);
      const endDateTime = new Date(`${formData.endDate}T${formData.endTime}`);
      const registrationDeadline = new Date(formData.registrationDeadline);

      // Prepare data exactly as backend expects
      const payload = {
        name: formData.name.trim(),
        location: formData.location,
        startDate: startDateTime,
        endDate: endDateTime,
        description: formData.description.trim(),
        agenda: formData.agenda.trim(),
        faculty: formData.faculty,
        professors: formData.professors.split(',').map(p => p.trim()).filter(p => p),
        requiredBudget: parseFloat(formData.requiredBudget),
        fundingSource: formData.fundingSource.toUpperCase(),
        extraResources: formData.extraResources.trim(),
        capacity: parseInt(formData.capacity),
        registrationDeadline: registrationDeadline,
        allowedRoles: formData.allowedRoles,
        createdBy: professorData._id,
        status: 'pending'
      };

      console.log('📤 Creating workshop with payload:', payload);

      const result = await eventAPI.createWorkshop(payload);
      
      setMessage("✅ Workshop created successfully! Submitted for Events Office approval.");
      
      // Reset form
      setFormData({
        name: "",
        location: "GUC Cairo",
        startDate: "",
        endDate: "",
        startTime: "",
        endTime: "",
        description: "",
        agenda: "",
        faculty: "",
        professors: "",
        requiredBudget: "",
        fundingSource: "GUC",
        extraResources: "",
        capacity: "",
        registrationDeadline: "",
        allowedRoles: []
      });

      // Call success callback if provided
      if (onSuccess) {
        setTimeout(() => onSuccess(), 1500);
      }

    } catch (error) {
      console.error('❌ Workshop creation failed:', error);
      setMessage("❌ Error: " + (error.message || "Failed to create workshop"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="create-workshop-form">
      {/* Header */}
      <div className="form-header">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h2 className="text-2xl font-bold text-gray-800">Create New Workshop</h2>
            <p className="text-gray-600 mt-2">
              Fill in the workshop details below. All fields marked with * are required.
            </p>
          </div>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="back-button"
            >
              ← Back to List
            </button>
          )}
        </div>

        {/* Quick Info */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
          <div className="flex items-center">
            <div className="text-blue-600 mr-3">💡</div>
            <div>
              <h3 className="font-semibold text-blue-800">Workshop Submission Process</h3>
              <p className="text-blue-700 text-sm">
                After creation, your workshop will be submitted for Events Office approval. 
                You'll be able to track its status and make revisions if requested.
              </p>
            </div>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Basic Information Section */}
        <div className="form-section">
          <h3 className="section-title">📋 Basic Information</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Workshop Name */}
            <div className="form-group md:col-span-2">
              <label className="form-label">
                Workshop Name *
              </label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                className="form-input"
                placeholder="Enter workshop title"
              />
            </div>

            {/* Location */}
            <div className="form-group">
              <label className="form-label">
                Location *
              </label>
              <select
                name="location"
                value={formData.location}
                onChange={handleChange}
                required
                className="form-input"
              >
                <option value="GUC Cairo">GUC Cairo</option>
                <option value="GUC Berlin">GUC Berlin</option>
              </select>
            </div>

            {/* Faculty */}
            <div className="form-group">
              <label className="form-label">
                Faculty *
              </label>
              <select
                name="faculty"
                value={formData.faculty}
                onChange={handleChange}
                required
                className="form-input"
              >
                <option value="">Select Faculty</option>
                <option value="MET">MET</option>
                <option value="IET">IET</option>
                <option value="MKT">MKT</option>
                <option value="LAW">LAW</option>
                <option value="Pharmacy">Pharmacy</option>
                <option value="Biotechnology">Biotechnology</option>
              </select>
            </div>

            {/* Professors */}
            <div className="form-group md:col-span-2">
              <label className="form-label">
                Professors Participating *
              </label>
              <input
                type="text"
                name="professors"
                value={formData.professors}
                onChange={handleChange}
                required
                className="form-input"
                placeholder="Enter professor names, separated by commas (e.g., Dr. John Smith, Dr. Sarah Johnson)"
              />
              <p className="form-hint">Separate multiple professors with commas</p>
            </div>
          </div>
        </div>

        {/* Date & Time Section */}
        <div className="form-section">
          <h3 className="section-title">📅 Schedule & Timing</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Start Date & Time */}
            <div className="form-group">
              <label className="form-label">
                Start Date *
              </label>
              <input
                type="date"
                name="startDate"
                value={formData.startDate}
                onChange={handleChange}
                required
                className="form-input"
              />
            </div>

            <div className="form-group">
              <label className="form-label">
                Start Time *
              </label>
              <input
                type="time"
                name="startTime"
                value={formData.startTime}
                onChange={handleChange}
                required
                className="form-input"
              />
            </div>

            {/* End Date & Time */}
            <div className="form-group">
              <label className="form-label">
                End Date *
              </label>
              <input
                type="date"
                name="endDate"
                value={formData.endDate}
                onChange={handleChange}
                required
                className="form-input"
              />
            </div>

            <div className="form-group">
              <label className="form-label">
                End Time *
              </label>
              <input
                type="time"
                name="endTime"
                value={formData.endTime}
                onChange={handleChange}
                required
                className="form-input"
              />
            </div>

            {/* Registration Deadline */}
            <div className="form-group md:col-span-2">
              <label className="form-label">
                Registration Deadline *
              </label>
              <input
                type="date"
                name="registrationDeadline"
                value={formData.registrationDeadline}
                onChange={handleChange}
                required
                className="form-input"
              />
              <p className="form-hint">Last date for participants to register</p>
            </div>
          </div>
        </div>

        {/* Content Section */}
        <div className="form-section">
          <h3 className="section-title">📝 Workshop Content</h3>
          <div className="space-y-6">
            {/* Description */}
            <div className="form-group">
              <label className="form-label">
                Description *
              </label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                required
                rows="4"
                className="form-input"
                placeholder="Describe the workshop objectives, target audience, and learning outcomes..."
              />
            </div>

            {/* Agenda */}
            <div className="form-group">
              <label className="form-label">
                Agenda *
              </label>
              <textarea
                name="agenda"
                value={formData.agenda}
                onChange={handleChange}
                required
                rows="4"
                className="form-input"
                placeholder="Provide a detailed schedule including topics, activities, and timing..."
              />
            </div>
          </div>
        </div>

        {/* Resources & Logistics Section */}
        <div className="form-section">
          <h3 className="section-title">💰 Resources & Logistics</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Budget & Funding */}
            <div className="form-group">
              <label className="form-label">
                Required Budget *
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500">$</span>
                <input
                  type="number"
                  name="requiredBudget"
                  value={formData.requiredBudget}
                  onChange={handleChange}
                  min="0"
                  step="0.01"
                  required
                  className="form-input pl-8"
                  placeholder="0.00"
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">
                Funding Source *
              </label>
              <select
                name="fundingSource"
                value={formData.fundingSource}
                onChange={handleChange}
                required
                className="form-input"
              >
                <option value="GUC">GUC Funding</option>
                <option value="EXTERNAL">External Funding</option>
              </select>
            </div>

            {/* Capacity */}
            <div className="form-group">
              <label className="form-label">
                Capacity *
              </label>
              <input
                type="number"
                name="capacity"
                value={formData.capacity}
                onChange={handleChange}
                min="1"
                required
                className="form-input"
                placeholder="Number of participants"
              />
            </div>

            {/* Extra Resources */}
            <div className="form-group md:col-span-2">
              <label className="form-label">
                Extra Required Resources
              </label>
              <input
                type="text"
                name="extraResources"
                value={formData.extraResources}
                onChange={handleChange}
                className="form-input"
                placeholder="Any special equipment, software, or facilities needed"
              />
              <p className="form-hint">Optional: List any additional resources required</p>
            </div>

            {/* Allowed Roles */}
            <div className="form-group md:col-span-2">
              <label className="form-label">
                Allowed Roles
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={formData.allowedRoles.length > 0 ? formData.allowedRoles.map(role => role.charAt(0).toUpperCase() + role.slice(1)).join(', ') : 'No roles selected'}
                  readOnly
                  className="form-input flex-1"
                />
                <button
                  type="button"
                  onClick={() => setIsModalOpen(true)}
                  className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                >
                  Role selection
                </button>
              </div>
              <p className="form-hint">Select roles that can register for this workshop</p>
            </div>
          </div>
        </div>

        {/* Form Actions */}
        <div className="form-actions">
          <button
            type="submit"
            disabled={loading}
            className="submit-button primary"
          >
            {loading ? (
              <>
                <span className="animate-spin mr-2">⏳</span>
                Creating Workshop...
              </>
            ) : (
              <>
                📋 Create Workshop
              </>
            )}
          </button>
          
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="submit-button secondary"
            >
              Cancel
            </button>
          )}
        </div>

        {/* Message */}
        {message && (
          <div className={`message ${message.includes("✅") ? "success" : "error"}`}>
            <div className="flex items-center">
              <span className="mr-2 text-lg">{message.includes("✅") ? "✅" : "❌"}</span>
              {message}
            </div>
          </div>
        )}
      </form>

      <RoleSelectionModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleRolesSave}
        initialSelectedRoles={formData.allowedRoles}
      />
    </div>
  );
}
