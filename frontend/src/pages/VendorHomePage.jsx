import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Button } from '../components/ui';
import { Icons } from '../utils/icons';
import NotificationsPanel from '../components/notifications/NotificationsPanel';
import './VendorHomePage.css';

const VendorHomePage = () => {
  const navigate = useNavigate();

  return (
    <div className="vendor-home-page">
      <NotificationsPanel />
      <div className="action-cards">
        <Card
          variant="default"
          padding="lg"
          className="action-card"
          onClick={() => navigate('/vendor/upcoming-bazaars')}
        >
          <div className="card-icon-wrapper">
            <Icons.bazaar size={48} />
          </div>
          <h3>View Upcoming Bazaars</h3>
          <p>Browse all upcoming bazaars and apply to participate</p>
          <Button variant="primary" fullWidth style={{ marginTop: '1rem' }}>
            View Bazaars
          </Button>
        </Card>
      </div>
    </div>
  );
};

export default VendorHomePage;

