import React, { useState, useEffect, useRef } from 'react';
import { FaBell, FaTimes } from 'react-icons/fa';

const API_ROOT = (import.meta?.env?.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '');

const NotificationBell = () => {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef(null);

  const getHeaders = () => {
    const sessionId = localStorage.getItem('sessionId');
    const headers = {
      'Content-Type': 'application/json',
    };
    if (sessionId) {
      headers.Authorization = `Session ${sessionId}`;
      headers['x-session-id'] = sessionId;
      headers['session-id'] = sessionId;
    }
    return headers;
  };

  // Fetch notifications
  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const headers = getHeaders();
      
      // Fetch notifications
      const notificationsRes = await fetch(`${API_ROOT}/api/notifications`, {
        method: 'GET',
        headers,
        credentials: 'include'
      });
      
      let notificationsData = [];
      if (notificationsRes.ok) {
        const data = await notificationsRes.json();
        // Handle different response formats
        notificationsData = data.notifications || data.notification || data || [];
        notificationsData = Array.isArray(notificationsData) ? notificationsData : [];
        setNotifications(notificationsData);
        console.log('🔔 NotificationBell: Loaded', notificationsData.length, 'notifications');
      } else {
        console.error('Failed to fetch notifications:', notificationsRes.status);
        setNotifications([]);
      }

      // Fetch unread count
      const countRes = await fetch(`${API_ROOT}/api/notifications/unread-count`, {
        method: 'GET',
        headers,
        credentials: 'include'
      });
      
      if (countRes.ok) {
        const countData = await countRes.json();
        const count = countData.unreadCount || countData.count || 0;
        setUnreadCount(count);
        console.log('🔔 NotificationBell: Unread count:', count);
      } else {
        console.error('Failed to fetch unread count:', countRes.status);
        // Calculate from notifications if API fails
        const unread = notificationsData.filter(n => !n.isRead).length;
        setUnreadCount(unread);
      }
    } catch (error) {
      console.error('Error fetching notifications:', error);
      setNotifications([]);
      setUnreadCount(0);
    } finally {
      setLoading(false);
    }
  };

  // Initial fetch and set up polling
  useEffect(() => {
    fetchNotifications();
    
    // Poll for new notifications every 30 seconds
    const interval = setInterval(fetchNotifications, 30000);
    
    return () => clearInterval(interval);
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Mark notification as read
  const handleMarkAsRead = async (notificationId) => {
    try {
      const headers = getHeaders();
      const res = await fetch(`${API_ROOT}/api/notifications/${notificationId}/read`, {
        method: 'PUT',
        headers,
        credentials: 'include'
      });
      
      if (res.ok) {
        setNotifications(prev => 
          prev.map(n => 
            n._id === notificationId 
              ? { ...n, isRead: true, readAt: new Date() }
              : n
          )
        );
        setUnreadCount(prev => Math.max(0, prev - 1));
      } else {
        console.error('Failed to mark notification as read:', res.status);
      }
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  // Mark all as read
  const handleMarkAllAsRead = async () => {
    try {
      const headers = getHeaders();
      const res = await fetch(`${API_ROOT}/api/notifications/read-all`, {
        method: 'PUT',
        headers,
        credentials: 'include'
      });
      
      if (res.ok) {
        setNotifications(prev => 
          prev.map(n => ({ ...n, isRead: true, readAt: new Date() }))
        );
        setUnreadCount(0);
      } else {
        console.error('Failed to mark all as read:', res.status);
      }
    } catch (error) {
      console.error('Error marking all as read:', error);
    }
  };

  // Delete notification
  const handleDelete = async (notificationId) => {
    try {
      const headers = getHeaders();
      const res = await fetch(`${API_ROOT}/api/notifications/${notificationId}`, {
        method: 'DELETE',
        headers,
        credentials: 'include'
      });
      
      if (res.ok) {
        const deletedNotif = notifications.find(n => n._id === notificationId);
        setNotifications(prev => prev.filter(n => n._id !== notificationId));
        // Update unread count if deleted notification was unread
        if (deletedNotif && !deletedNotif.isRead) {
          setUnreadCount(prev => Math.max(0, prev - 1));
        }
      } else {
        console.error('Failed to delete notification:', res.status);
      }
    } catch (error) {
      console.error('Error deleting notification:', error);
    }
  };

  // Format date
  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  // Get notification icon based on type
  const getNotificationIcon = (type) => {
    switch (type) {
      case 'workshop_submitted':
      case 'workshop_approved':
      case 'workshop_rejected':
        return '📚';
      case 'new_event':
        return '🎪';
      case 'event_reminder_1day':
      case 'event_reminder_1hour':
        return '⏰';
      case 'new_loyalty_partner':
        return '🎁';
      case 'vendor_application_pending':
      case 'vendor_request_pending':
        return '🏪';
      case 'new_participant':
        return '👤';
      case 'registration_approved':
        return '✅';
      case 'registration_rejected':
        return '❌';
      default:
        return '🔔';
    }
  };

  // Get notification color based on type
  const getNotificationColor = (type) => {
    switch (type) {
      case 'workshop_approved':
      case 'registration_approved':
        return '#10b981'; // green
      case 'workshop_rejected':
      case 'registration_rejected':
        return '#ef4444'; // red
      case 'workshop_submitted':
      case 'new_event':
        return '#3b82f6'; // blue
      case 'event_reminder_1day':
      case 'event_reminder_1hour':
        return '#f59e0b'; // amber
      case 'new_loyalty_partner':
        return '#8b5cf6'; // purple
      case 'vendor_application_pending':
      case 'vendor_request_pending':
        return '#ec4899'; // pink
      case 'new_participant':
        return '#06b6d4'; // cyan
      default:
        return '#6b7280'; // gray
    }
  };

  return (
    <div style={{ position: 'relative' }} ref={dropdownRef}>
      {/* Bell Icon Button */}
      <button
        onClick={() => {
          setIsOpen(!isOpen);
          if (!isOpen) {
            fetchNotifications();
          }
        }}
        style={{
          position: 'relative',
          background: 'transparent',
          border: '1px solid #333',
          borderRadius: '8px',
          padding: '8px 12px',
          cursor: 'pointer',
          color: '#333',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          fontSize: '18px',
          transition: 'all 0.2s'
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = 'rgba(0, 0, 0, 0.05)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'transparent';
        }}
      >
        <FaBell />
        {unreadCount > 0 && (
          <span
            style={{
              position: 'absolute',
              top: '-4px',
              right: '-4px',
              background: '#ef4444',
              color: '#fff',
              borderRadius: '50%',
              width: '20px',
              height: '20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '11px',
              fontWeight: 'bold'
            }}
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            right: 0,
            marginTop: '8px',
            background: '#fff',
            borderRadius: '12px',
            boxShadow: '0 10px 40px rgba(0,0,0,0.2)',
            width: '400px',
            maxHeight: '500px',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            zIndex: 1000
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: '16px',
              borderBottom: '1px solid #e5e7eb',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: '#f9fafb'
            }}
          >
            <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '600' }}>
              Notifications
              {unreadCount > 0 && (
                <span style={{ marginLeft: '8px', color: '#6b7280', fontSize: '14px', fontWeight: '400' }}>
                  ({unreadCount} unread)
                </span>
              )}
            </h3>
            <div style={{ display: 'flex', gap: '8px' }}>
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllAsRead}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#3b82f6',
                    cursor: 'pointer',
                    fontSize: '12px',
                    padding: '4px 8px',
                    borderRadius: '4px'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#eff6ff';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                  }}
                >
                  Mark all read
                </button>
              )}
              <button
                onClick={() => setIsOpen(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#6b7280',
                  cursor: 'pointer',
                  padding: '4px'
                }}
              >
                <FaTimes />
              </button>
            </div>
          </div>

          {/* Notifications List */}
          <div
            style={{
              overflowY: 'auto',
              maxHeight: '400px'
            }}
          >
            {loading ? (
              <div style={{ padding: '20px', textAlign: 'center', color: '#6b7280' }}>
                Loading...
              </div>
            ) : notifications.length === 0 ? (
              <div style={{ padding: '40px', textAlign: 'center', color: '#6b7280' }}>
                <FaBell style={{ fontSize: '32px', marginBottom: '8px', opacity: 0.3 }} />
                <p style={{ margin: 0 }}>No notifications</p>
              </div>
            ) : (
              notifications.map((notification) => (
                <div
                  key={notification._id}
                  onClick={() => {
                    if (!notification.isRead) {
                      handleMarkAsRead(notification._id);
                    }
                  }}
                  style={{
                    padding: '12px 16px',
                    borderBottom: '1px solid #f3f4f6',
                    cursor: 'pointer',
                    background: notification.isRead ? '#fff' : '#eff6ff',
                    transition: 'background 0.2s',
                    display: 'flex',
                    gap: '12px',
                    alignItems: 'flex-start'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = notification.isRead ? '#f9fafb' : '#dbeafe';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = notification.isRead ? '#fff' : '#eff6ff';
                  }}
                >
                  {/* Icon */}
                  <div
                    style={{
                      fontSize: '24px',
                      flexShrink: 0,
                      width: '32px',
                      height: '32px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: '8px',
                      background: `${getNotificationColor(notification.type)}20`,
                      color: getNotificationColor(notification.type)
                    }}
                  >
                    {getNotificationIcon(notification.type)}
                  </div>

                  {/* Content */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        marginBottom: '4px'
                      }}
                    >
                      <h4
                        style={{
                          margin: 0,
                          fontSize: '14px',
                          fontWeight: notification.isRead ? '400' : '600',
                          color: notification.isRead ? '#6b7280' : '#111827'
                        }}
                      >
                        {notification.title}
                      </h4>
                      {!notification.isRead && (
                        <span
                          style={{
                            width: '8px',
                            height: '8px',
                            borderRadius: '50%',
                            background: '#3b82f6',
                            flexShrink: 0,
                            marginLeft: '8px'
                          }}
                        />
                      )}
                    </div>
                    <p
                      style={{
                        margin: 0,
                        fontSize: '13px',
                        color: '#6b7280',
                        lineHeight: '1.4'
                      }}
                    >
                      {notification.message}
                    </p>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginTop: '8px'
                      }}
                    >
                      <span style={{ fontSize: '11px', color: '#9ca3af' }}>
                        {formatDate(notification.createdAt)}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(notification._id);
                        }}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#9ca3af',
                          cursor: 'pointer',
                          fontSize: '12px',
                          padding: '2px 6px',
                          borderRadius: '4px'
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.color = '#ef4444';
                          e.currentTarget.style.background = '#fef2f2';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.color = '#9ca3af';
                          e.currentTarget.style.background = 'transparent';
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;