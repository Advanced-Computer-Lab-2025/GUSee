import React, { useState, useEffect } from 'react';
import { Card, Button } from '../ui';
import { notificationAPI } from '../../services/api';
import { Icons } from '../../utils/icons';
import './NotificationsPanel.css';

const NotificationsPanel = ({
  title = 'Notifications',
  maxVisible = 5,
  showWhenEmpty = false,
  emptyStateText = 'You are all caught up!'
}) => {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchNotifications();
  }, []);

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      setError('');
      const [notifResponse, countResponse] = await Promise.all([
        notificationAPI.getMyNotifications(),
        notificationAPI.getUnreadCount()
      ]);

      if (notifResponse.success) {
        setNotifications(notifResponse.notifications || []);
      }

      if (countResponse.success && typeof countResponse.unreadCount === 'number') {
        setUnreadCount(countResponse.unreadCount);
      }
    } catch (err) {
      console.error('Error fetching notifications:', err);
      setError(err.message || 'Failed to load notifications');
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

  const handleMarkAllAsRead = async () => {
    try {
      await notificationAPI.markAllAsRead();
      fetchNotifications();
    } catch (err) {
      console.error('Error marking all notifications as read:', err);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) {
      return 'N/A';
    }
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
      case 'workshop_submitted':
        return <Icons.workshop size={20} color="#f59e0b" />;
      case 'new_event':
        return <Icons.calendar size={20} color="blue" />;
      case 'event_reminder_1day':
      case 'event_reminder_1hour':
        return <Icons.time size={20} color="orange" />;
      case 'new_loyalty_partner':
        return <Icons.star size={20} color="gold" />;
      case 'new_loyalty_partner_available':
        return <Icons.star size={20} color="gold" />;
      case 'loyalty_partner_pending':
        return <Icons.star size={20} color="#f59e0b" />;
      case 'vendor_application_pending':
        return <Icons.list size={20} color="#8b5cf6" />;
      default:
        return <Icons.bell size={20} />;
    }
  };

  const visibleNotifications = notifications.slice(0, maxVisible);
  const hasNotifications = visibleNotifications.length > 0;

  if (!showWhenEmpty && !loading && !hasNotifications) {
    return null;
  }

  return (
    <div className="notifications-panel">
      <div className="notifications-panel__header">
        <h2>
          {title}
          {unreadCount > 0 && (
            <span className="notifications-panel__badge">{unreadCount}</span>
          )}
        </h2>
        {unreadCount > 0 && (
          <Button variant="ghost" size="sm" onClick={handleMarkAllAsRead}>
            Mark All Read
          </Button>
        )}
      </div>

      {error && (
        <div className="notifications-panel__message notifications-panel__message--error">
          {error}
        </div>
      )}

      {loading ? (
        <div className="notifications-panel__message">Loading notifications...</div>
      ) : hasNotifications ? (
        <div className="notifications-panel__list">
          {visibleNotifications.map((notif) => {
            const notificationId = notif._id || notif.id;
            return (
              <Card
                key={notificationId}
                variant={notif.isRead ? 'default' : 'primary'}
                padding="md"
                className={`notifications-panel__item ${!notif.isRead ? 'is-unread' : ''}`}
                onClick={() => !notif.isRead && handleMarkAsRead(notificationId)}
              >
                <div className="notifications-panel__content">
                  <div className="notifications-panel__icon">
                    {getNotificationIcon(notif.type)}
                  </div>
                  <div className="notifications-panel__text">
                    <h4>{notif.title}</h4>
                    <p>{notif.message}</p>
                    <span className="notifications-panel__date">
                      {formatDate(notif.createdAt)}
                    </span>
                  </div>
                  {!notif.isRead && <div className="notifications-panel__indicator" />}
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="notifications-panel__message notifications-panel__message--empty">
          {emptyStateText}
        </div>
      )}
    </div>
  );
};

export default NotificationsPanel;

