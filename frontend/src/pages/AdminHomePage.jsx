import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Button } from '../components/ui';
import { Icons } from '../utils/icons';
import NotificationsPanel from '../components/notifications/NotificationsPanel';
import { adminAPI, loyaltyProgramAPI } from '../services/api';
import './AdminHomePage.css';

const AdminHomePage = () => {
  const navigate = useNavigate();
  const [pendingUsersCount, setPendingUsersCount] = useState(0);
  const [pendingLoyaltyPartnersCount, setPendingLoyaltyPartnersCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPendingCounts();
  }, []);

  const fetchPendingCounts = async () => {
    try {
      setLoading(true);
      const [usersResponse, partnersResponse] = await Promise.all([
        adminAPI.getPendingRegistrationRequests().catch(() => ({ requests: [] })),
        loyaltyProgramAPI.getPendingLoyaltyPartners().catch(() => ({ partners: [] }))
      ]);

      setPendingUsersCount(usersResponse.requests?.length || 0);
      setPendingLoyaltyPartnersCount(partnersResponse.partners?.length || 0);
    } catch (err) {
      console.error('Error fetching pending counts:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-home-page">
      <NotificationsPanel 
        title="Notifications"
        showWhenEmpty
        emptyStateText="No notifications yet. You're all caught up!"
      />

      <div className="pending-actions">
        <Card 
          variant="default" 
          padding="lg" 
          hover 
          className="pending-card"
          onClick={() => navigate('/admin/registration-requests')}
        >
          <div className="pending-card-content">
            <div className="pending-icon pending-icon-users">
              <Icons.people size={48} />
            </div>
            <div className="pending-info">
              <h3>Registration Requests</h3>
              <p>Users awaiting approval to sign in</p>
              {!loading && (
                <div className="pending-count">
                  {pendingUsersCount > 0 ? (
                    <span className="count-badge">{pendingUsersCount} Pending</span>
                  ) : (
                    <span className="count-badge count-badge-empty">All Approved</span>
                  )}
                </div>
              )}
            </div>
            <Icons.chevronRight size={24} className="pending-arrow" />
          </div>
        </Card>

        <Card 
          variant="default" 
          padding="lg" 
          hover 
          className="pending-card"
          onClick={() => navigate('/admin/loyalty-partner-applications')}
        >
          <div className="pending-card-content">
            <div className="pending-icon pending-icon-loyalty">
              <Icons.star size={48} />
            </div>
            <div className="pending-info">
              <h3>Loyalty Partner Applications</h3>
              <p>Vendors awaiting approval for loyalty program</p>
              {!loading && (
                <div className="pending-count">
                  {pendingLoyaltyPartnersCount > 0 ? (
                    <span className="count-badge">{pendingLoyaltyPartnersCount} Pending</span>
                  ) : (
                    <span className="count-badge count-badge-empty">All Approved</span>
                  )}
                </div>
              )}
            </div>
            <Icons.chevronRight size={24} className="pending-arrow" />
          </div>
        </Card>
      </div>

      <div className="home-actions">
        <Card 
          variant="default" 
          padding="lg" 
          hover 
          className="action-card"
          onClick={() => navigate('/admin/users')}
        >
          <div className="action-card-content">
            <div className="action-icon action-icon-users">
              <Icons.people size={48} />
            </div>
            <div className="action-info">
              <h3>All Users</h3>
              <p>View and manage all system users</p>
            </div>
          </div>
        </Card>
        <Card 
          variant="default" 
          padding="lg" 
          hover 
          className="action-card"
          onClick={() => navigate('/admin/events')}
        >
          <div className="action-card-content">
            <div className="action-icon action-icon-events">
              <Icons.calendar size={48} />
            </div>
            <div className="action-info">
              <h3>All Events</h3>
              <p>View and manage all events</p>
            </div>
          </div>
        </Card>
        <Card 
          variant="default" 
          padding="lg" 
          hover 
          className="action-card"
          onClick={() => navigate('/admin/vendor-applications')}
        >
          <div className="action-card-content">
            <div className="action-icon action-icon-vendors">
              <Icons.storefront size={48} />
            </div>
            <div className="action-info">
              <h3>Vendor Applications</h3>
              <p>Review vendor bazaar and booth applications</p>
            </div>
          </div>
        </Card>
        <Card 
          variant="default" 
          padding="lg" 
          hover 
          className="action-card"
          onClick={() => navigate('/admin/create-account')}
        >
          <div className="action-card-content">
            <div className="action-icon action-icon-create">
              <Icons.plus size={48} />
            </div>
            <div className="action-info">
              <h3>Create Admin Account</h3>
              <p>Create a new admin account</p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default AdminHomePage;
