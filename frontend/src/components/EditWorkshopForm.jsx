import React, { useState, useEffect } from "react";
import { eventAPI } from "../services/api";

export default function EditWorkshopForm({ workshop, onSuccess, onCancel }) {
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
    registrationDeadline: ""
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (workshop) {
      // Format dates for form inputs
      const startDate = workshop.startDate ? new Date(workshop.startDate).toISOString().split('T')[0] : "";
      const endDate = workshop.endDate ? new Date(workshop.endDate).toISOString().split('T')[0] : "";
      const startTime = workshop.startDate ? new Date(workshop.startDate).toTimeString().slice(0, 5) : "";
      const endTime = workshop.endDate ? new Date(workshop.endDate).toTimeString().slice(0, 5) : "";
      const registrationDeadline = workshop.registrationDeadline ? new Date(workshop.registrationDeadline).toISOString().split('T')[0] : "";

      setFormData({
        name: workshop.name || "",
        location: workshop.location || "GUC Cairo",
        startDate: startDate,
        endDate: endDate,
        startTime: startTime,
        endTime: endTime,
        description: workshop.description || "",
        agenda: workshop.agenda || "",
        faculty: workshop.faculty || "",
        professors: workshop.professors?.join(", ") || "",
        requiredBudget: workshop.requiredBudget?.toString() || "",
        fundingSource: workshop.fundingSource || "GUC",
        extraResources: workshop.extraResources || "",
        capacity: workshop.capacity?.toString() || "",
        registrationDeadline: registrationDeadline
      });
    }
  }, [workshop]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      // Combine date and time for proper datetime format
      const startDateTime = new Date(`${formData.startDate}T${formData.startTime}`);
      const endDateTime = new Date(`${formData.endDate}T${formData.endTime}`);
      const registrationDeadline = new Date(formData.registrationDeadline);

      const payload = {
        name: formData.name.trim(),
        location: formData.location,
        startDate: startDateTime,
        endDate: endDateTime,
        description: formData.description.trim(),
        agenda: formData.agenda.trim(),
        faculty: formData.faculty.trim(),
        professors: formData.professors.split(',').map(p => p.trim()).filter(p => p),
        requiredBudget: parseFloat(formData.requiredBudget),
        fundingSource: formData.fundingSource.toUpperCase(),
        extraResources: formData.extraResources.trim(),
        capacity: parseInt(formData.capacity),
        registrationDeadline: registrationDeadline,
        // CRITICAL: When professor submits edits after revision request, change status back to pending
        status: workshop.status === 'needs_revision' ? 'pending' : workshop.status,
        revisionNotes: workshop.status === 'needs_revision' ? undefined : workshop.revisionNotes
      };

      console.log('📤 Updating workshop:', payload);

      await eventAPI.updateWorkshop(workshop._id, payload);
      
      if (workshop.status === 'needs_revision') {
        setMessage("✅ Workshop updated successfully! Resubmitted for Events Office approval.");
      } else {
        setMessage("✅ Workshop updated successfully!");
      }
      
      // Call success callback after a delay
      setTimeout(() => {
        if (onSuccess) onSuccess();
      }, 1500);

    } catch (error) {
      console.error('❌ Workshop update failed:', error);
      setMessage("❌ Error: " + (error.message || "Failed to update workshop"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="edit-workshop-form">
      <div className="form-header">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-800">Edit Workshop</h2>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="text-gray-600 hover:text-gray-800 font-medium"
            >
              ← Back to List
            </button>
          )}
        </div>
        
        {/* Workshop Status */}
        <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-blue-800">Workshop Status</h3>
              <p className="text-blue-600 text-sm">
                Current status: <span className="font-medium capitalize">{workshop.status?.replace('_', ' ')}</span>
              </p>
            </div>
            {workshop.revisionNotes && (
              <div className="text-sm text-orange-700 bg-orange-100 px-3 py-1 rounded-full">
                ✏️ Revision Requested
              </div>
            )}
          </div>
          {workshop.revisionNotes && (
            <p className="mt-2 text-sm text-orange-800">
              <strong>Revision Notes:</strong> {workshop.revisionNotes}
            </p>
          )}
          {workshop.status === 'needs_revision' && (
            <p className="mt-2 text-sm text-blue-700">
              <strong>Note:</strong> After making changes, your workshop will be resubmitted for Events Office approval.
            </p>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Workshop Name */}
          <div className="form-group md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Workshop Name *
            </label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Enter workshop name"
            />
          </div>

          {/* Location */}
          <div className="form-group">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Location *
            </label>
            <select
              name="location"
              value={formData.location}
              onChange={handleChange}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="GUC Cairo">GUC Cairo</option>
              <option value="GUC Berlin">GUC Berlin</option>
            </select>
          </div>

          {/* Faculty */}
          <div className="form-group">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Faculty *
            </label>
            <select
              name="faculty"
              value={formData.faculty}
              onChange={handleChange}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select Faculty</option>
              <option value="MET">MET</option>
              <option value="IET">IET</option>
              <option value="MKT">MKT</option>
              <option value="LAW">LAW</option>
            </select>
          </div>

          {/* Professors */}
          <div className="form-group md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Professors Participating *
            </label>
            <input
              type="text"
              name="professors"
              value={formData.professors}
              onChange={handleChange}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Enter professor names, separated by commas"
            />
          </div>

          {/* Start Date & Time */}
          <div className="form-group">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Start Date *
            </label>
            <input
              type="date"
              name="startDate"
              value={formData.startDate}
              onChange={handleChange}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="form-group">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Start Time *
            </label>
            <input
              type="time"
              name="startTime"
              value={formData.startTime}
              onChange={handleChange}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* End Date & Time */}
          <div className="form-group">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              End Date *
            </label>
            <input
              type="date"
              name="endDate"
              value={formData.endDate}
              onChange={handleChange}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="form-group">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              End Time *
            </label>
            <input
              type="time"
              name="endTime"
              value={formData.endTime}
              onChange={handleChange}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Budget & Funding */}
          <div className="form-group">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Required Budget *
            </label>
            <input
              type="number"
              name="requiredBudget"
              value={formData.requiredBudget}
              onChange={handleChange}
              min="0"
              step="0.01"
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="0.00"
            />
          </div>

          <div className="form-group">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Funding Source *
            </label>
            <select
              name="fundingSource"
              value={formData.fundingSource}
              onChange={handleChange}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="GUC">GUC</option>
              <option value="EXTERNAL">External</option>
            </select>
          </div>

          {/* Capacity & Registration Deadline */}
          <div className="form-group">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Capacity *
            </label>
            <input
              type="number"
              name="capacity"
              value={formData.capacity}
              onChange={handleChange}
              min="1"
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Number of participants"
            />
          </div>

          <div className="form-group">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Registration Deadline *
            </label>
            <input
              type="date"
              name="registrationDeadline"
              value={formData.registrationDeadline}
              onChange={handleChange}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Description */}
          <div className="form-group md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Description *
            </label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              required
              rows="3"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Describe the workshop content and objectives"
            />
          </div>

          {/* Agenda */}
          <div className="form-group md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Agenda *
            </label>
            <textarea
              name="agenda"
              value={formData.agenda}
              onChange={handleChange}
              required
              rows="3"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Detailed agenda and schedule"
            />
          </div>

          {/* Extra Resources */}
          <div className="form-group md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Extra Required Resources
            </label>
            <input
              type="text"
              name="extraResources"
              value={formData.extraResources}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Any additional resources needed"
            />
          </div>
        </div>

        {/* Form Actions */}
        <div className="form-actions flex gap-4 pt-6 border-t border-gray-200">
          <button
            type="submit"
            disabled={loading}
            className="flex-1 bg-green-600 text-white py-3 rounded-lg font-semibold hover:bg-green-700 transition disabled:bg-green-400 disabled:cursor-not-allowed"
          >
            {loading ? "Updating..." : workshop.status === 'needs_revision' ? "📤 Resubmit for Approval" : "💾 Save Changes"}
          </button>
          
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg font-semibold hover:bg-gray-50 transition"
            >
              Cancel
            </button>
          )}
        </div>

        {/* Message */}
        {message && (
          <div className={`p-4 rounded-lg ${
            message.includes("✅") 
              ? "bg-green-100 text-green-800 border border-green-200" 
              : "bg-red-100 text-red-800 border border-red-200"
          }`}>
            {message}
          </div>
        )}
      </form>
    </div>
  );
}