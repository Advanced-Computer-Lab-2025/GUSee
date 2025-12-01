import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from '../components/ui';
import { Icons } from '../utils/icons';
import NotificationsPanel from '../components/notifications/NotificationsPanel';
import './ProfessorHomePage.css';

const ProfessorHomePage = () => {
  const navigate = useNavigate();

  return (
    <div className="professor-home-page">
      <NotificationsPanel />
      <div className="home-actions">
        <Card 
          variant="default" 
          padding="lg" 
          hover 
          className="action-card"
          onClick={() => navigate('/professor/create-workshop')}
        >
          <div className="action-card-content">
            <div className="action-icon">
              <Icons.workshop size={48} />
            </div>
            <div className="action-info">
              <h3>Create New Workshop</h3>
              <p>Create a new workshop event with all the necessary details</p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default ProfessorHomePage;

