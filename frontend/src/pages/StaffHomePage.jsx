import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from '../components/ui';
import { Icons } from '../utils/icons';
import NotificationsPanel from '../components/notifications/NotificationsPanel';
import './StaffHomePage.css';

const StaffHomePage = () => {
  const navigate = useNavigate();

  return (
    <div className="staff-home-page">
      <NotificationsPanel 
        showWhenEmpty
        emptyStateText="No notifications yet. You're all caught up!"
      />
      <div className="home-actions">
        <Card 
          variant="default" 
          padding="lg" 
          hover 
          className="action-card"
          onClick={() => navigate('/staff/events')}
        >
          <div className="action-card-content">
            <div className="action-icon">
              <Icons.calendar size={48} />
            </div>
            <div className="action-info">
              <h3>View All Events</h3>
              <p>Browse and discover all available upcoming events</p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default StaffHomePage;

