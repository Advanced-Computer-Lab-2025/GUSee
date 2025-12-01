import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from '../components/ui';
import { Icons } from '../utils/icons';
import NotificationsPanel from '../components/notifications/NotificationsPanel';
import './EventOfficeHomePage.css';

const EventOfficeHomePage = () => {
  const navigate = useNavigate();

  return (
    <div className="event-office-home-page">
      <NotificationsPanel 
        title="Notifications"
        showWhenEmpty
        emptyStateText="No notifications yet. You're all caught up!"
      />
      <div className="home-actions">
        <Card 
          variant="default" 
          padding="lg" 
          hover 
          className="action-card"
          onClick={() => navigate('/event-office/create-bazaar')}
        >
          <div className="action-card-content">
            <div className="action-icon action-icon-bazaar">
              <Icons.bazaar size={48} />
            </div>
            <div className="action-info">
              <h3>Create New Bazaar</h3>
              <p>Create a new bazaar event with all the necessary details</p>
            </div>
          </div>
        </Card>
        <Card 
          variant="default" 
          padding="lg" 
          hover 
          className="action-card"
          onClick={() => navigate('/event-office/create-trip')}
        >
          <div className="action-card-content">
            <div className="action-icon action-icon-trip">
              <Icons.trip size={48} />
            </div>
            <div className="action-info">
              <h3>Create New Trip</h3>
              <p>Create a new trip event with location, price, and capacity</p>
            </div>
          </div>
        </Card>
        <Card 
          variant="default" 
          padding="lg" 
          hover 
          className="action-card"
          onClick={() => navigate('/event-office/create-conference')}
        >
          <div className="action-card-content">
            <div className="action-icon action-icon-conference">
              <Icons.conference size={48} />
            </div>
            <div className="action-info">
              <h3>Create New Conference</h3>
              <p>Create a new conference with website link and agenda</p>
            </div>
          </div>
        </Card>
        <Card 
          variant="default" 
          padding="lg" 
          hover 
          className="action-card"
          onClick={() => navigate('/event-office/create-gym-session')}
        >
          <div className="action-card-content">
            <div className="action-icon action-icon-gym">
              <Icons.gym size={48} />
            </div>
            <div className="action-info">
              <h3>Create Gym Session</h3>
              <p>Create a new gym session with date, time, duration, and type</p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default EventOfficeHomePage;

