import React from 'react';
import LogoutButton from '../components/LogoutButton';

const TADashboard = () => {
  const userData = JSON.parse(localStorage.getItem('userData') || '{}');
  
  return (
    <div className="dashboard">
      <h1>TA's Dashboard</h1>
      <p>Welcome, {userData.firstName} {userData.lastName}!</p>
      <LogoutButton />
    </div>
  );
};

export default TADashboard;
