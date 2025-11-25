import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import './DashboardLayout.css';

const DashboardLayout = ({ children, menuItems = [], title, subtitle, headerActions }) => {
  const navigate = useNavigate();
  const [sidebarHovered, setSidebarHovered] = useState(false);

  const handleLogout = () => {
    localStorage.removeItem('sessionId');
    localStorage.removeItem('userRole');
    localStorage.removeItem('userData');
    navigate('/');
    window.location.reload();
  };

  return (
    <div className="dashboard-layout">
      <Sidebar 
        menuItems={menuItems} 
        onLogout={handleLogout}
      />
      <main 
        className={`dashboard-main ${sidebarHovered ? 'sidebar-hovered' : ''}`}
      >
        {(title || subtitle || headerActions) && (
          <header className="dashboard-header">
            <div className="dashboard-header-content">
              <div className="dashboard-header-left">
                {title && <h1 className="dashboard-title">{title}</h1>}
                {subtitle && <p className="dashboard-subtitle">{subtitle}</p>}
              </div>
              {headerActions && (
                <div className="dashboard-header-right">
                  {headerActions}
                </div>
              )}
            </div>
          </header>
        )}
        <div className="dashboard-content">
          {children}
        </div>
      </main>
    </div>
  );
};

export default DashboardLayout;

