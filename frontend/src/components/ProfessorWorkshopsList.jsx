import React, { useEffect, useState } from "react";
import { eventAPI } from "../services/api";
import EditWorkshopForm from "./EditWorkshopForm";

export default function ProfessorWorkshopsList() {
  const [workshops, setWorkshops] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchWorkshops = async () => {
  try {
    const profId = localStorage.getItem("professorId"); // Make sure you store professorId on login
    if (!profId) throw new Error("No professor ID found in localStorage");

    const res = await eventAPI.getWorkshopsByProfessor(profId); // Correct function
    setWorkshops(res.workshops || []); // Adjust depending on API response
  } catch (error) {
    console.error("Error fetching workshops:", error);
  } finally {
    setLoading(false);
  }
};


  useEffect(() => {
    fetchWorkshops();
  }, []);

  if (loading) return <p>Loading workshops...</p>;

  return (
    <div className="max-w-3xl mx-auto mt-6">
      <h2 className="text-2xl font-bold mb-4 text-center">My Workshops</h2>

      {workshops.length === 0 ? (
        <p className="text-center">No workshops created yet.</p>
      ) : (
        <ul className="space-y-4">
          {workshops.map((ws) => (
            <li
              key={ws._id}
              className="bg-white p-4 rounded-xl shadow flex justify-between items-center"
            >
              <div>
                <h3 className="text-lg font-semibold">{ws.title}</h3>
                <p className="text-gray-600">
                  {ws.date} — {ws.location}
                </p>
              </div>
              <button
                onClick={() =>
                  setEditingId(editingId === ws._id ? null : ws._id)
                }
                className="bg-blue-500 text-white px-4 py-1 rounded-lg hover:bg-blue-600"
              >
                {editingId === ws._id ? "Close" : "Edit"}
              </button>
            </li>
          ))}
        </ul>
      )}

      {editingId && (
        <div className="mt-6">
          <EditWorkshopForm workshopId={editingId} onSuccess={fetchWorkshops} />
        </div>
      )}
    </div>
  );
}
