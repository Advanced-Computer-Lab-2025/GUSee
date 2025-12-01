import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Button } from '../components/ui';
import { Icons } from '../utils/icons';
import { notificationAPI } from '../services/api';
import './ProfessorHomePage.css';

const ProfessorHomePage = () => {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchNotifications();
  }, []);

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const [notifResponse, countResponse] = await Promise.all([
        notificationAPI.getMyNotifications(),
        notificationAPI.getUnreadCount()
      ]);
      
      if (notifResponse.success) {
        setNotifications(notifResponse.notifications || []);
      }
      if (countResponse.success) {
        setUnreadCount(countResponse.unreadCount || 0);
      }
    } catch (err) {
      console.error('Error fetching notifications:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAsRead = async (notificationId) => {
    try {
      await notificationAPI.markAsRead(notificationId);
      fetchNotifications();
    } catch (err) {
      console.error('Error marking notification as read:', err);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'workshop_approved':
        return <Icons.check size={20} color="green" />;
      case 'workshop_rejected':
        return <Icons.error size={20} color="red" />;
      case 'new_event':
        return <Icons.calendar size={20} color="blue" />;
      case 'event_reminder_1day':
      case 'event_reminder_1hour':
        return <Icons.time size={20} color="orange" />;
      case 'new_loyalty_partner':
        return <Icons.star size={20} color="gold" />;
      default:
        return <Icons.bell size={20} />;
    }
  };

  return (
    <div className="professor-home-page">
      {/* Notifications Section */}
      {!loading && notifications.length > 0 && (
        <div className="notifications-section">
          <div className="notifications-header">
            <h2>Notifications {unreadCount > 0 && <span className="unread-badge">{unreadCount}</span>}</h2>
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={async () => {
                  try {
                    await notificationAPI.markAllAsRead();
                    fetchNotifications();
                  } catch (err) {
                    console.error('Error marking all as read:', err);
                  }
                }}
              >
                Mark All Read
              </Button>
            )}
          </div>
          <div className="notifications-list">
            {notifications.slice(0, 5).map(notif => (
              <Card
                key={notif._id || notif.id}
                variant={notif.isRead ? "default" : "primary"}
                padding="md"
                className={`notification-item ${!notif.isRead ? 'unread' : ''}`}
                onClick={() => !notif.isRead && handleMarkAsRead(notif._id || notif.id)}
              >
                <div className="notification-content">
                  <div className="notification-icon">
                    {getNotificationIcon(notif.type)}
                  </div>
                  <div className="notification-text">
                    <h4>{notif.title}</h4>
                    <p>{notif.message}</p>
                    <span className="notification-date">{formatDate(notif.createdAt)}</span>
                  </div>
                  {!notif.isRead && (
                    <div className="unread-indicator" />
                  )}
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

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

