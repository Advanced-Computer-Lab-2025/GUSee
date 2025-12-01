import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from '../components/ui';
import { Icons } from '../utils/icons';
import NotificationsPanel from '../components/notifications/NotificationsPanel';
import './StudentHomePage.css';

const StudentHomePage = () => {
  const navigate = useNavigate();

  return (
    <div className="student-home-page">
      <NotificationsPanel />
      <div className="home-actions">
        <Card 
          variant="default" 
          padding="lg" 
          hover 
          className="action-card"
          onClick={() => navigate('/student/events')}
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

export default StudentHomePage;

