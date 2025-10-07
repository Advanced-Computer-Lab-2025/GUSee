import React, { useState } from "react";
import { eventAPI } from "../services/api";

export default function CreateWorkshopForm() {
  const [formData, setFormData] = useState({
    name: "",
    location: "GUC Cairo",
    startDate: "",
    endDate: "",
    startTime: "",
    endTime: "",
    shortDescription: "",
    fullAgenda: "",
    faculty: "",
    professors: "",
    budget: "",
    fundingSource: "GUC",
    extraResources: "",
    capacity: "",
    registrationDeadline: "",
  });

  const [message, setMessage] = useState("");

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const handleSubmit = async (e) => {
  e.preventDefault();
  setMessage("");

  try {
    // Get professor ID from localStorage
    const professorData = JSON.parse(localStorage.getItem("userData"));
    if (!professorData || !professorData._id) {
      throw new Error("No professor ID found in localStorage");
    }

    // Prepare data exactly as backend expects
    const payload = {
      title: formData.name,           // backend expects "title"
      location: formData.location,
      startDate: formData.startDate,
      endDate: formData.endDate,
      startTime: formData.startTime,
      endTime: formData.endTime,
      description: formData.shortDescription,  // backend field
      agenda: formData.fullAgenda,             // backend field
      faculty: formData.faculty,
      professors: formData.professors,
      requiredBudget: formData.budget,
      fundingSource: formData.fundingSource.toUpperCase(), // must match enum
      extraResources: formData.extraResources,
      capacity: formData.capacity,
      registrationDeadline: formData.registrationDeadline,
      createdBy: professorData._id,  // professor ID
    };

    const res = await eventAPI.createWorkshop(payload);

    if (res.status === 201 || res.status === 200) {
      setMessage("✅ Workshop created successfully!");
      // Reset form
      setFormData({
        name: "",
        location: "GUC Cairo",
        startDate: "",
        endDate: "",
        startTime: "",
        endTime: "",
        shortDescription: "",
        fullAgenda: "",
        faculty: "",
        professors: "",
        budget: "",
        fundingSource: "GUC",
        extraResources: "",
        capacity: "",
        registrationDeadline: "",
      });
    }
  } catch (error) {
    console.error(error);
    setMessage("❌ API Error: " + (error.message || "Failed to create workshop"));
  }
};



  return (
    <div className="max-w-2xl mx-auto bg-white p-6 rounded-2xl shadow-md mt-6">
      <h2 className="text-2xl font-bold mb-4 text-center">Create Workshop</h2>

      <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-4">
        <input
          type="text"
          name="name"
          value={formData.name}
          onChange={handleChange}
          placeholder="Workshop Name"
          className="border p-2 rounded-lg col-span-2"
          required
        />

        <select
          name="location"
          value={formData.location}
          onChange={handleChange}
          className="border p-2 rounded-lg"
        >
          <option value="GUC Cairo">GUC Cairo</option>
          <option value="GUC Berlin">GUC Berlin</option>
        </select>

        <select
          name="faculty"
          value={formData.faculty}
          onChange={handleChange}
          className="border p-2 rounded-lg"
          required
        >
          <option value="">Select Faculty</option>
          <option value="MET">MET</option>
          <option value="IET">IET</option>
          <option value="MKT">MKT</option>
          <option value="LAW">LAW</option>
        </select>

        <input
          type="text"
          name="professors"
          value={formData.professors}
          onChange={handleChange}
          placeholder="Professor(s) Participating"
          className="border p-2 rounded-lg col-span-2"
          required
        />

        <div className="col-span-1">
          <label className="block text-sm font-medium mb-1">Start Date</label>
          <input
            type="date"
            name="startDate"
            value={formData.startDate}
            onChange={handleChange}
            className="border p-2 rounded-lg w-full"
            required
          />
        </div>

        <div className="col-span-1">
          <label className="block text-sm font-medium mb-1">End Date</label>
          <input
            type="date"
            name="endDate"
            value={formData.endDate}
            onChange={handleChange}
            className="border p-2 rounded-lg w-full"
            required
          />
        </div>

        <div className="col-span-1">
          <label className="block text-sm font-medium mb-1">Start Time</label>
          <input
            type="time"
            name="startTime"
            value={formData.startTime}
            onChange={handleChange}
            className="border p-2 rounded-lg w-full"
            required
          />
        </div>

        <div className="col-span-1">
          <label className="block text-sm font-medium mb-1">End Time</label>
          <input
            type="time"
            name="endTime"
            value={formData.endTime}
            onChange={handleChange}
            className="border p-2 rounded-lg w-full"
            required
          />
        </div>

        <textarea
          name="shortDescription"
          value={formData.shortDescription}
          onChange={handleChange}
          placeholder="Short Description"
          className="border p-2 rounded-lg col-span-2"
          required
        />

        <textarea
          name="fullAgenda"
          value={formData.fullAgenda}
          onChange={handleChange}
          placeholder="Full Agenda"
          className="border p-2 rounded-lg col-span-2"
        />

        <input
          type="number"
          name="budget"
          value={formData.budget}
          onChange={handleChange}
          placeholder="Required Budget"
          className="border p-2 rounded-lg col-span-1"
          required
        />

        <select
          name="fundingSource"
          value={formData.fundingSource}
          onChange={handleChange}
          className="border p-2 rounded-lg col-span-1"
        >
          <option value="GUC">GUC</option>
          <option value="External">External</option>
        </select>

        <input
          type="text"
          name="extraResources"
          value={formData.extraResources}
          onChange={handleChange}
          placeholder="Extra Required Resources"
          className="border p-2 rounded-lg col-span-2"
        />

        <input
          type="number"
          name="capacity"
          value={formData.capacity}
          onChange={handleChange}
          placeholder="Capacity"
          className="border p-2 rounded-lg col-span-1"
          required
        />

        <div className="col-span-1">
          <label className="block text-sm font-medium mb-1">
            Registration Deadline
          </label>
          <input
            type="date"
            name="registrationDeadline"
            value={formData.registrationDeadline}
            onChange={handleChange}
            className="border p-2 rounded-lg w-full"
            required
          />
        </div>

        <button
          type="submit"
          className="col-span-2 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 transition"
        >
          Create Workshop
        </button>
      </form>

      {message && <p className="text-center mt-4">{message}</p>}
    </div>
  );
}
