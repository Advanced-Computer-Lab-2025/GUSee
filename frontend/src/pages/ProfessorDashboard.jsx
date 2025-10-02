import React from 'react';
import LogoutButton from '../components/LogoutButton';

const ProfessorDashboard = () => {
  const userData = JSON.parse(localStorage.getItem('userData') || '{}');
  
  return (
    <div className="dashboard">
      <h1>Professor Dashboard</h1>
      <p>Welcome, {userData.firstName} {userData.lastName}!</p>
      <LogoutButton />
    </div>
  );
};

export default ProfessorDashboard;