import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Icon } from '../../utils/icons';
import './Sidebar.css';

// Import logo
import Logo from '../../assets/images/image_one_-removebg-preview.png';

const Sidebar = ({ menuItems = [], onLogout }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const handleMouseEnter = () => setIsExpanded(true);
  const handleMouseLeave = () => setIsExpanded(false);

  const handleNavigation = (path, onClick) => {
    if (onClick) {
      onClick();
    } else if (path) {
      navigate(path);
    }
  };

  const isActive = (path) => {
    if (!path) return false;
    return location.pathname === path || location.pathname.startsWith(path + '/');
  };

  return (
    <aside 
      className={`sidebar ${isExpanded ? 'sidebar-expanded' : 'sidebar-collapsed'}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* Logo Section */}
      <div className="sidebar-logo">
        <img src={Logo} alt="GUSee" className="sidebar-logo-img" />
        <span className="sidebar-logo-text">GUSee</span>
      </div>

      {/* Navigation */}
      <nav className="sidebar-nav">
        <ul className="sidebar-menu">
          {menuItems.map((item, index) => (
            <li key={item.id || index} className="sidebar-menu-item">
              {item.divider ? (
                <div className="sidebar-divider">
                  <span className="sidebar-divider-text">{item.label}</span>
                </div>
              ) : (
                <button
                  className={`sidebar-menu-link ${isActive(item.path) ? 'active' : ''}`}
                  onClick={() => handleNavigation(item.path, item.onClick)}
                  title={item.label}
                >
                  <span className="sidebar-menu-icon">
                    {item.icon ? (
                      typeof item.icon === 'string' ? (
                        <Icon name={item.icon} size={20} />
                      ) : React.isValidElement(item.icon) ? (
                        item.icon
                      ) : typeof item.icon === 'function' ? (
                        React.createElement(item.icon, { size: 20 })
                      ) : item.icon && typeof item.icon === 'object' && item.icon.$$typeof ? (
                        // Handle React component references (like Icons.plus)
                        React.createElement(item.icon, { size: 20 })
                      ) : null
                    ) : (
                      <div style={{ width: 20, height: 20 }} />
                    )}
                  </span>
                  <span className="sidebar-menu-label">{item.label}</span>
                  {item.badge && (
                    <span className="sidebar-menu-badge">{item.badge}</span>
                  )}
                </button>
              )}
            </li>
          ))}
        </ul>
      </nav>

      {/* Logout Button */}
      {onLogout && (
        <div className="sidebar-footer">
          <button className="sidebar-logout" onClick={onLogout} title="Logout">
            <span className="sidebar-menu-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </span>
            <span className="sidebar-menu-label">Logout</span>
          </button>
        </div>
      )}
    </aside>
  );
};

export default Sidebar;

