import React from 'react';
import LogoutButton from '../components/LogoutButton';

const StudentDashboard = () => {
  const userData = JSON.parse(localStorage.getItem('userData') || '{}');
  
  return (
    <div className="dashboard">
      <h1>Student Dashboard</h1>
      <p>Welcome, {userData.firstName} {userData.lastName}!</p>
      <LogoutButton />
      <a href="/events" className="inline-block rounded bg-black text-white px-4 py-2">
  Explore Events
</a>
    </div>
  );
};

export default StudentDashboard;