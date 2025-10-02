import React from 'react';
import { authAPI } from '../services/api';

const LogoutButton = () => {
  const handleLogout = async () => {
    try {
      const sessionId = localStorage.getItem('sessionId');
      await authAPI.logout(sessionId);
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      localStorage.removeItem('sessionId');
      localStorage.removeItem('userRole');
      localStorage.removeItem('userData');
      window.location.href = '/';
    }
  };

  return (
    <button onClick={handleLogout} className="logout-btn">
      Logout
    </button>
  );
};

export default LogoutButton;