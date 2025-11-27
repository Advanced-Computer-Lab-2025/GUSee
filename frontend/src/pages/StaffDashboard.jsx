import React, { useState, useEffect } from 'react';
import DashboardLayout from '../components/layout/DashboardLayout';
import { Card, Button, Modal } from '../components/ui';
import { eventAPI, registrationAPI, notificationAPI } from '../services/api';
// Import existing components
import NotificationBell from '../components/NotificationBell';
import WalletDisplay from '../components/WalletDisplay';
import CourtReservation from '../components/CourtReservation';
import LoyaltyPartners from '../components/LoyaltyPartners';
import VendorPollCard from '../components/VendorPollCard';
import PaymentModal from '../components/PaymentModal';
import MyRegistrations from '../components/MyRegistrations';
import EventSearch from '../components/EventSearch';
import { Icon, Icons } from '../utils/icons';
import '../styles/GymSessions.css';
import './StudentDashboard.css';

// API base for direct calls
const API_ROOT = (import.meta?.env?.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");

// Get auth headers helper
const getAuthHeaders = () => {
  const sessionId = localStorage.getItem("sessionId") || "";
  return {
    "Content-Type": "application/json",
    Authorization: `Session ${sessionId}`,
    "x-session-id": sessionId,
    "session-id": sessionId,
  };
};

const StaffDashboard = () => {
  const [activeTab, setActiveTab] = useState('home');
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [favorites, setFavorites] = useState([]);
  const [wallet, setWallet] = useState(0);
  const [polls, setPolls] = useState([]);
  
  // Search & Filter
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [filterDate, setFilterDate] = useState('all');
  
  // Modals
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [showEventModal, setShowEventModal] = useState(false);
  const [showCommentsModal, setShowCommentsModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [pendingRegistration, setPendingRegistration] = useState(null);
  const [registering, setRegistering] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  
  // Comments & Rating
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [newRating, setNewRating] = useState(0);
  const [submittingComment, setSubmittingComment] = useState(false);

  // Wallet refresh trigger
  const [walletRefresh, setWalletRefresh] = useState(0);

  // Gym sessions state
  const [gymCalendarDate, setGymCalendarDate] = useState(new Date());
  const [gymView, setGymView] = useState('calendar');

  useEffect(() => {
    const stored = localStorage.getItem('userData');
    if (stored) {
      setUserData(JSON.parse(stored));
    }
    loadData();
  }, []);

  // Refresh wallet when walletRefresh changes
  useEffect(() => {
    if (walletRefresh > 0) {
      const refreshWallet = async () => {
        try {
          const walletRes = await fetch(`${API_ROOT}/api/secure/registrations/wallet`, {
            headers: getAuthHeaders(),
            credentials: 'include'
          });
          if (walletRes.ok) {
            const walletData = await walletRes.json();
            setWallet(walletData.balance || 0);
            console.log('💰 Wallet balance refreshed:', walletData.balance);
          }
        } catch (e) {
          console.error('Wallet refresh error:', e);
        }
      };
      refreshWallet();
    }
  }, [walletRefresh]);

  // Listen for wallet update events from WalletDisplay
  useEffect(() => {
    const handleWalletUpdate = () => {
      setWalletRefresh(prev => prev + 1);
    };
    window.addEventListener('walletUpdated', handleWalletUpdate);
    return () => window.removeEventListener('walletUpdated', handleWalletUpdate);
  }, []);

  // Load events from filter endpoint when Browse Events tab is active (includes booths)
  useEffect(() => {
    if (activeTab === 'events') {
      const loadBrowsableEvents = async () => {
        try {
          const url = `${API_ROOT}/api/secure/events/filter?limit=100`;
          const response = await fetch(url, {
            headers: getAuthHeaders(),
            credentials: 'include'
          });
          
          if (response.ok) {
            const data = await response.json();
            if (data && data.events) {
              // Transform events to match local format
              const transformedEvents = data.events.map(event => ({
                ...event,
                _id: event._id || event.id,
                type: event.type || event.kind,
                kind: event.kind || event.type
              }));
              setEvents(transformedEvents);
            }
          }
        } catch (error) {
          console.error('Error loading browsable events:', error);
          // Fall back to existing events if filter fails
        }
      };
      loadBrowsableEvents();
    }
  }, [activeTab]);

  const loadData = async () => {
    try {
      setLoading(true);
      
      // Direct fetch for gym sessions first
      let gymSessionsRes;
      try {
        const gymResponse = await fetch(`${API_ROOT}/api/events/gym-sessions`, {
          headers: getAuthHeaders(),
          credentials: 'include'
        });
        if (gymResponse.ok) {
          gymSessionsRes = await gymResponse.json();
        } else {
          gymSessionsRes = { sessions: [] };
        }
      } catch (gymError) {
        console.error('Gym sessions fetch error:', gymError);
        gymSessionsRes = { sessions: [] };
      }
      
      // Load other events in parallel
      const [bazaarsRes, tripsRes, workshopsRes, conferencesRes] = await Promise.all([
        eventAPI.getBazaars().catch(e => { console.log('Bazaars error:', e); return { bazaars: [] }; }),
        eventAPI.getTrips().catch(e => { console.log('Trips error:', e); return { trips: [] }; }),
        eventAPI.getWorkshops().catch(e => { console.log('Workshops error:', e); return { workshops: [] }; }),
        eventAPI.getConferences ? eventAPI.getConferences().catch(e => { console.log('Conferences error:', e); return { conferences: [] }; }) : Promise.resolve({ conferences: [] })
      ]);
      
      // Extract arrays
      const bazaars = bazaarsRes?.bazaars || bazaarsRes || [];
      const trips = tripsRes?.trips || tripsRes || [];
      const workshops = workshopsRes?.workshops || workshopsRes || [];
      
      let gymSessions = [];
      if (gymSessionsRes && gymSessionsRes.sessions && Array.isArray(gymSessionsRes.sessions)) {
        gymSessions = gymSessionsRes.sessions;
      } else if (Array.isArray(gymSessionsRes)) {
        gymSessions = gymSessionsRes;
      }
      
      const conferences = conferencesRes?.conferences || conferencesRes || [];
      
      // Normalize gym sessions
      const normalizedGymSessions = gymSessions
        .filter(g => g && g._id)
        .map(e => ({ 
          ...e, 
          type: 'gym', 
          kind: 'gymSession',
          startDate: e.startDate || e.date || (e.date && e.startTime ? new Date(`${e.date}T${e.startTime}`) : new Date()),
          date: e.date || e.startDate,
          name: e.name || e.type || `Gym Session - ${e.instructor || 'Workout'}`,
          location: e.location || 'Gym',
          description: e.description || `Gym session with ${e.instructor || 'instructor'}`,
          startTime: e.startTime || e.time,
          endTime: e.endTime
        }));
      
      const allEvents = [
        ...(Array.isArray(bazaars) ? bazaars : []).map(e => ({ ...e, type: 'bazaar', kind: 'bazaar' })),
        ...(Array.isArray(trips) ? trips : []).map(e => ({ ...e, type: 'trip', kind: 'trip' })),
        ...(Array.isArray(workshops) ? workshops : []).filter(w => w.status === 'approved').map(e => ({ ...e, type: 'workshop', kind: 'workshop' })),
        ...normalizedGymSessions,
        ...(Array.isArray(conferences) ? conferences : []).map(e => ({ ...e, type: 'conference', kind: 'conference' }))
      ];
      
      setEvents(allEvents);

      // Load registrations
      try {
        const regsRes = await registrationAPI.mine();
        setRegistrations(regsRes?.registrations || []);
      } catch (e) {
        console.log('Registrations error:', e);
        setRegistrations([]);
      }

      // Load notifications
      try {
        const notifsRes = await notificationAPI.getNotifications({ limit: 50 });
        const notifs = notifsRes?.notifications || notifsRes || [];
        const notificationsArray = Array.isArray(notifs) ? notifs : [];
        setNotifications(notificationsArray);
        
        const unread = notifsRes?.unreadCount;
        if (unread !== undefined && unread !== null) {
          setUnreadCount(unread);
        } else {
          const unreadCount = notificationsArray.filter(n => !n.isRead).length;
          setUnreadCount(unreadCount);
        }
      } catch (e) {
        console.error('Notifications error:', e);
        setNotifications([]);
        setUnreadCount(0);
      }

      // Load wallet balance
      try {
        const walletRes = await fetch(`${API_ROOT}/api/secure/registrations/wallet`, {
          headers: getAuthHeaders(),
          credentials: 'include'
        });
        if (walletRes.ok) {
          const walletData = await walletRes.json();
          setWallet(walletData.balance || 0);
        }
      } catch (e) {
        console.error('Wallet error:', e);
      }

      // Load favorites
      try {
        const favRes = await fetch(`${API_ROOT}/api/secure/events/favorites`, {
          headers: getAuthHeaders(),
          credentials: 'include'
        });
        if (favRes.ok) {
          const favData = await favRes.json();
          const favIds = (favData.favorites || []).map(f => f._id || f.eventId);
          setFavorites(favIds);
          localStorage.setItem('favorites', JSON.stringify(favIds));
        }
      } catch (e) {
        const savedFavorites = localStorage.getItem('favorites');
        if (savedFavorites) setFavorites(JSON.parse(savedFavorites));
      }

      // Load polls
      try {
        const pollsRes = await fetch(`${API_ROOT}/api/polls/active`, {
          headers: getAuthHeaders(),
          credentials: 'include'
        });
        if (pollsRes.ok) {
          const pollsData = await pollsRes.json();
          setPolls(pollsData.polls || pollsData || []);
        }
      } catch (e) {
        console.log('Polls error:', e);
      }

    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  // Filter events
  const getFilteredEvents = () => {
    let filtered = [...events];
    
    if (searchTerm.trim()) {
      const search = searchTerm.toLowerCase();
      filtered = filtered.filter(e => 
        e.name?.toLowerCase().includes(search) ||
        e.description?.toLowerCase().includes(search) ||
        e.location?.toLowerCase().includes(search)
      );
    }
    
    if (filterType !== 'all') {
      filtered = filtered.filter(e => e.type === filterType);
    }
    
    const now = new Date();
    if (filterDate === 'today') {
      const today = now.toISOString().split('T')[0];
      filtered = filtered.filter(e => {
        const eventDate = new Date(e.startDate || e.date).toISOString().split('T')[0];
        return eventDate === today;
      });
    } else if (filterDate === 'week') {
      const weekLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      filtered = filtered.filter(e => {
        const eventDate = new Date(e.startDate || e.date);
        return eventDate >= now && eventDate <= weekLater;
      });
    } else if (filterDate === 'month') {
      const monthLater = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      filtered = filtered.filter(e => {
        const eventDate = new Date(e.startDate || e.date);
        return eventDate >= now && eventDate <= monthLater;
      });
    } else if (filterDate === 'upcoming') {
      filtered = filtered.filter(e => new Date(e.startDate || e.date) >= now);
    }
    
    return filtered.sort((a, b) => new Date(a.startDate || a.date) - new Date(b.startDate || b.date));
  };

  const isRegistered = (eventId) => {
    return registrations.some(reg => reg.eventId === eventId || reg.eventId?._id === eventId);
  };

  const isFavorited = (eventId) => favorites.includes(eventId);

  const toggleFavorite = async (eventId, eventType = 'bazaar') => {
    const event = events.find(e => e._id === eventId);
    const type = event?.kind || event?.type || eventType;
    
    try {
      const isCurrentlyFavorited = isFavorited(eventId);
      const method = isCurrentlyFavorited ? 'DELETE' : 'POST';
      
      const res = await fetch(`${API_ROOT}/api/secure/events/${type}/${eventId}/favorite`, {
        method,
        headers: getAuthHeaders(),
        credentials: 'include'
      });

      if (res.ok) {
        const data = await res.json();
        const favIds = (data.favorites || []).map(f => f.eventId || f._id);
        setFavorites(favIds);
        localStorage.setItem('favorites', JSON.stringify(favIds));
      } else {
        const newFavorites = isCurrentlyFavorited 
          ? favorites.filter(id => id !== eventId)
          : [...favorites, eventId];
        setFavorites(newFavorites);
        localStorage.setItem('favorites', JSON.stringify(newFavorites));
      }
    } catch (error) {
      console.error('Error toggling favorite:', error);
      const newFavorites = isFavorited(eventId) 
        ? favorites.filter(id => id !== eventId)
        : [...favorites, eventId];
      setFavorites(newFavorites);
      localStorage.setItem('favorites', JSON.stringify(newFavorites));
    }
  };

  const handleRegister = async (event) => {
    if (!userData) {
      setMessage({ type: 'error', text: 'Please log in to register' });
      return;
    }

    setRegistering(true);
    setMessage({ type: '', text: '' });

    try {
      let eventKind = event.kind || event.type || '';
      const normalized = (eventKind || '').toLowerCase().trim();
      if (normalized === 'gymsession' || normalized === 'gym-session' || normalized === 'gym_session' || normalized === 'gym') {
        eventKind = 'gymSession';
      }
      
      const regRes = await registrationAPI.register({
        kind: eventKind,
        eventId: event._id,
        fullName: `${userData.firstName} ${userData.lastName}`,
        email: userData.email,
        schoolId: userData.idNumber || userData.schoolId || '',
        eventName: event.name
      });

      if (event.price > 0) {
        setPendingRegistration(regRes.registration || regRes);
        setShowEventModal(false);
        setShowPaymentModal(true);
      } else {
        setMessage({ type: 'success', text: 'Successfully registered! 🎉' });
        const regsRes = await registrationAPI.mine().catch(() => ({ registrations: [] }));
        setRegistrations(regsRes?.registrations || []);
        setTimeout(() => {
          setShowEventModal(false);
          setMessage({ type: '', text: '' });
        }, 2000);
      }
    } catch (error) {
      console.error('Registration error:', error);
      setMessage({ type: 'error', text: error.message || 'Failed to register' });
    } finally {
      setRegistering(false);
    }
  };

  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const getEventIcon = (type) => {
    if (!type) return Icons.calendar;
    const normalized = type.toLowerCase().trim();
    const icons = {
      bazaar: Icons.bazaar,
      trip: Icons.trip,
      workshop: Icons.workshop,
      conference: Icons.conference,
      gymsession: Icons.gym,
      'gym-session': Icons.gym,
      gym_session: Icons.gym,
      gym: Icons.gym
    };
    return icons[normalized] || Icons.calendar;
  };

  const getEventTypeColor = (type) => {
    const colors = {
      bazaar: '#8B5CF6',
      trip: '#10B981',
      workshop: '#3B82F6',
      gym: '#EF4444',
      gymSession: '#EF4444',
      conference: '#F59E0B'
    };
    return colors[type] || '#6B7280';
  };

  // Load comments for an event
  const loadEventComments = async (event) => {
    if (!event) return;
    
    try {
      let eventType = event.type || event.kind || '';
      const normalized = eventType.toLowerCase();
      if (normalized === 'gymsession' || normalized === 'gym-session' || normalized === 'gym_session') {
        eventType = 'gymSession';
      }
      
      const reviewsRes = await eventAPI.getEventReviews(eventType, event._id);
      
      if (reviewsRes && reviewsRes.success !== false) {
        const ratings = reviewsRes.ratings || [];
        const comments = reviewsRes.comments || [];
        const allReviews = [...ratings, ...comments].sort((a, b) => {
          return new Date(b.createdAt) - new Date(a.createdAt);
        });
        setComments(allReviews);
      } else {
        setComments([]);
      }
    } catch (error) {
      console.error('Error loading comments:', error);
      setComments(event.ratings || event.comments || []);
    }
  };

  // Open comments modal
  const openCommentsModal = async (event) => {
    setSelectedEvent(event);
    setShowCommentsModal(true);
    setNewComment('');
    setNewRating(0);
    await loadEventComments(event);
  };

  // Submit comment/rating
  const submitComment = async () => {
    if (!newComment.trim() && newRating === 0) {
      setMessage({ type: 'error', text: 'Please provide a rating or comment' });
      return;
    }
    
    if (!selectedEvent) {
      setMessage({ type: 'error', text: 'No event selected' });
      return;
    }
    
    setSubmittingComment(true);
    setMessage({ type: '', text: '' });
    
    try {
      let eventType = selectedEvent.kind || selectedEvent.type || '';
      const normalized = eventType.toLowerCase();
      if (normalized === 'gymsession' || normalized === 'gym-session' || normalized === 'gym_session') {
        eventType = 'gymSession';
      }
      
      let response;
      if (newRating > 0) {
        response = await fetch(`${API_ROOT}/api/secure/events/${eventType}/${selectedEvent._id}/rate`, {
          method: 'POST',
          headers: getAuthHeaders(),
          credentials: 'include',
          body: JSON.stringify({ rating: newRating, comment: newComment.trim() || '' })
        });
      } else if (newComment.trim()) {
        response = await fetch(`${API_ROOT}/api/secure/events/${eventType}/${selectedEvent._id}/comment`, {
          method: 'POST',
          headers: getAuthHeaders(),
          credentials: 'include',
          body: JSON.stringify({ comment: newComment.trim() })
        });
      }

      if (!response || !response.ok) {
        const errorData = await response.json().catch(() => ({ message: 'Failed to submit review' }));
        const errorMessage = errorData.message || errorData.error || `Server error: ${response.status}`;
        
        if (errorMessage.toLowerCase().includes('attend') || 
            errorMessage.toLowerCase().includes('register') ||
            errorMessage.toLowerCase().includes('participation')) {
          throw new Error('You must register and attend this event before leaving a review.');
        }
        
        throw new Error(errorMessage);
      }

      const result = await response.json();
      await loadEventComments(selectedEvent);
      
      setNewComment('');
      setNewRating(0);
      setMessage({ type: 'success', text: 'Review submitted successfully! 🎉' });
    } catch (error) {
      console.error('Error submitting review:', error);
      setMessage({ type: 'error', text: error.message || 'Failed to submit review. Please try again.' });
    } finally {
      setSubmittingComment(false);
    }
  };

  // Gym sessions helpers
  const getDaysInMonth = (date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();
    
    const days = [];
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      days.push(new Date(year, month, day));
    }
    return days;
  };

  const getGymSessionsForDate = (date) => {
    if (!date) return [];
    const dateStr = date.toISOString().split('T')[0];
    return gymEvents.filter(session => {
      const sessionDate = session.date || session.startDate;
      if (!sessionDate) return false;
      const sessionDateStr = new Date(sessionDate).toISOString().split('T')[0];
      return sessionDateStr === dateStr;
    });
  };

  const navigateGymMonth = (direction) => {
    setGymCalendarDate(prev => {
      const newDate = new Date(prev);
      newDate.setMonth(prev.getMonth() + direction);
      return newDate;
    });
  };

  const goToGymToday = () => {
    setGymCalendarDate(new Date());
  };

  const isGymToday = (date) => {
    if (!date) return false;
    const today = new Date();
    return date.toDateString() === today.toDateString();
  };

  const getGymSessionTypeColor = (type) => {
    const colors = {
      yoga: '#4CAF50',
      pilates: '#2196F3',
      aerobics: '#FF9800',
      zumba: '#E91E63',
      cross_circuit: '#9C27B0',
      kick_boxing: '#F44336',
      default: '#EF4444'
    };
    return colors[type] || colors.default;
  };

  const getGymSessionTypeIcon = (type) => {
    const icons = {
      yoga: Icons.yoga,
      pilates: Icons.pilates,
      aerobics: Icons.aerobics,
      zumba: Icons.zumba,
      cross_circuit: Icons.crossCircuit,
      kick_boxing: Icons.kickBoxing,
      default: Icons.gym
    };
    const IconComponent = icons[type] || icons.default;
    return IconComponent;
  };

  const formatTime = (timeString) => {
    if (!timeString) return '';
    if (typeof timeString === 'string' && timeString.includes(':')) {
      const [hours, minutes] = timeString.split(':');
      const hour = parseInt(hours);
      const ampm = hour >= 12 ? 'PM' : 'AM';
      const displayHour = hour % 12 || 12;
      return `${displayHour}:${minutes} ${ampm}`;
    }
    return timeString;
  };

  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const gymCalendarDays = getDaysInMonth(gymCalendarDate);

  const gymEvents = events.filter(e => {
    const isGym = e.type === 'gym' || 
                  e.type === 'gymSession' || 
                  e.kind === 'gymSession' ||
                  e.kind === 'gym';
    return isGym;
  });

  const upcomingEvents = events
    .filter(e => new Date(e.startDate || e.date) >= new Date())
    .sort((a, b) => new Date(a.startDate || a.date) - new Date(b.startDate || b.date))
    .slice(0, 6);

  const favoritedEvents = events.filter(e => favorites.includes(e._id));

  const menuItems = [
    { id: 'home', label: 'Home', icon: Icons.home, onClick: () => setActiveTab('home') },
    { divider: true, label: 'Events' },
    { id: 'events', label: 'Browse Events', icon: Icons.calendar, onClick: () => setActiveTab('events') },
    { id: 'search', label: 'Search', icon: Icons.search, onClick: () => setActiveTab('search') },
    { id: 'registrations', label: 'My Registrations', icon: Icons.ticket, onClick: () => setActiveTab('registrations'), badge: registrations.length || null },
    { id: 'favorites', label: 'Favorites', icon: Icons.heart, onClick: () => setActiveTab('favorites'), badge: favorites.length || null },
    { divider: true, label: 'Sports' },
    { id: 'gym', label: 'Gym Sessions', icon: Icons.gym, onClick: () => setActiveTab('gym'), badge: gymEvents.length || null },
    { id: 'courts', label: 'Court Booking', icon: Icons.court, onClick: () => setActiveTab('courts') },
    { divider: true, label: 'More' },
    { id: 'wallet', label: 'Wallet', icon: Icons.wallet, onClick: () => setActiveTab('wallet') },
    { id: 'loyalty', label: 'Loyalty Rewards', icon: Icons.star, onClick: () => setActiveTab('loyalty') },
    { id: 'polls', label: 'Vendor Polls', icon: Icons.vote, onClick: () => setActiveTab('polls'), badge: polls.length || null },
    { id: 'notifications', label: 'Notifications', icon: Icons.bell, onClick: () => setActiveTab('notifications'), badge: unreadCount || null },
  ];

  // Render event card (same structure as StudentDashboard)
  const renderEventCard = (event, index) => (
    <div 
      key={event._id} 
      className="event-card-new"
      style={{ 
        animationDelay: `${index * 0.05}s`,
        borderTop: `4px solid ${getEventTypeColor(event.type)}`
      }}
    >
      <div className="event-card-header-new">
        <span className="event-icon">
          {(() => {
            const EventIcon = getEventIcon(event.type);
            return typeof EventIcon === 'function' ? <EventIcon size={20} /> : EventIcon;
          })()}
        </span>
        <span className="event-type-tag" style={{ background: getEventTypeColor(event.type) }}>
          {event.type}
        </span>
        <button 
          className="favorite-btn-new"
          onClick={() => toggleFavorite(event._id, event.type)}
        >
          {isFavorited(event._id) ? <Icon name="heart" size={18} /> : <Icon name="heartEmpty" size={18} />}
        </button>
      </div>
      
      <h3 className="event-title-new">{event.name}</h3>
      <p className="event-desc-new">{event.description?.slice(0, 100)}...</p>
      
      <div className="event-details-new">
        <div className="event-detail-item">
          <Icon name="date" size={16} />
          <span>{formatDate(event.startDate || event.date)}</span>
        </div>
        {event.location && (
          <div className="event-detail-item">
            <Icon name="location" size={16} />
            <span>{event.location}</span>
          </div>
        )}
        {event.price !== undefined && (
          <div className="event-detail-item">
            <Icon name="price" size={16} />
            <span>{event.price > 0 ? `EGP ${event.price}` : 'Free'}</span>
          </div>
        )}
        {(event.type === 'bazaar' || event.kind === 'bazaar') && (event.vendors || event.vendorCount > 0) && (
          <div className="event-detail-item">
            <Icon name="vendor" size={16} />
            <span>{event.vendorCount || event.vendors?.length || 0} Vendor{(event.vendorCount || event.vendors?.length || 0) !== 1 ? 's' : ''}</span>
          </div>
        )}
      </div>

      {/* Vendor List for Bazaars - Only Company Names */}
      {(event.type === 'bazaar' || event.kind === 'bazaar') && event.vendors && Array.isArray(event.vendors) && event.vendors.length > 0 && (
        <div style={{ marginTop: 8, padding: '8px 12px', background: '#F9FAFB', borderRadius: 6, fontSize: 12 }}>
          <div style={{ fontWeight: 600, marginBottom: 6, color: '#374151' }}>Participating Vendors:</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {event.vendors.map((vendor, idx) => {
              const companyName = vendor.companyName || vendor.name || 'Unknown Vendor';
              return (
                <span key={vendor._id || idx} style={{
                  padding: '6px 12px',
                  background: '#E5E7EB',
                  borderRadius: 6,
                  fontSize: 12,
                  color: '#374151',
                  fontWeight: 500
                }}>
                  {companyName}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {event.averageRating > 0 && (
        <div className="event-rating-new">
          <Icon name="star" size={16} style={{ marginRight: 4 }} />
          {event.averageRating.toFixed(1)} ({event.totalRatings || 0} reviews)
        </div>
      )}

      <div className="event-actions-new">
        <button 
          className="btn-comment"
          onClick={() => openCommentsModal(event)}
        >
          <Icon name="comment" size={16} style={{ marginRight: 4 }} />
          Reviews
        </button>
        
        {isRegistered(event._id) ? (
          <button className="btn-registered" disabled>
            ✓ Registered
          </button>
        ) : (
          <button 
            className="btn-register"
            onClick={() => { setSelectedEvent(event); setShowEventModal(true); }}
          >
            Register
          </button>
        )}
      </div>
    </div>
  );

  // Header actions
  const renderHeader = () => (
    <div className="dashboard-header-actions">
      <div className="wallet-compact" title={`Wallet Balance: EGP ${wallet.toFixed(2)}`}>
        <Icon name="wallet" size={16} style={{ marginRight: 6, verticalAlign: 'middle' }} />
        EGP {wallet.toFixed(2)}
      </div>
      <NotificationBell />
    </div>
  );

  return (
    <DashboardLayout 
      menuItems={menuItems}
      title={activeTab === 'home' ? `Welcome, ${userData?.firstName || 'Staff'}!` : undefined}
      subtitle={activeTab === 'home' ? "Your GUC staff portal" : undefined}
      headerActions={renderHeader()}
    >
      {loading ? (
        <div className="loading-container">
          <div className="loading-spinner-new"></div>
          <p>Loading your dashboard...</p>
        </div>
      ) : (
        <>
          {/* HOME */}
          {activeTab === 'home' && (
            <div className="home-page">
              <div className="stats-grid">
                <div className="stat-card-new" style={{ borderColor: '#3B82F6' }}>
                  <span className="stat-icon-new"><Icon name="calendar" size={24} /></span>
                  <div className="stat-info">
                    <span className="stat-number">{events.length}</span>
                    <span className="stat-label-new">Events</span>
                  </div>
                </div>
                <div className="stat-card-new" style={{ borderColor: '#10B981' }}>
                  <span className="stat-icon-new"><Icon name="ticket" size={24} /></span>
                  <div className="stat-info">
                    <span className="stat-number">{registrations.length}</span>
                    <span className="stat-label-new">Registrations</span>
                  </div>
                </div>
                <div className="stat-card-new" style={{ borderColor: '#F59E0B' }}>
                  <span className="stat-icon-new"><Icon name="wallet" size={24} /></span>
                  <div className="stat-info">
                    <span className="stat-number">EGP {wallet.toFixed(0)}</span>
                    <span className="stat-label-new">Wallet</span>
                  </div>
                </div>
                <div className="stat-card-new" style={{ borderColor: '#EF4444' }}>
                  <span className="stat-icon-new"><Icon name="heart" size={24} /></span>
                  <div className="stat-info">
                    <span className="stat-number">{favorites.length}</span>
                    <span className="stat-label-new">Favorites</span>
                  </div>
                </div>
              </div>

              <section className="section-new">
                <div className="section-header-new">
                  <h2><Icon name="calendar" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />Upcoming Events</h2>
                  <button className="btn-link" onClick={() => setActiveTab('events')}>View All →</button>
                </div>
                <div className="events-grid-new">
                  {upcomingEvents.length > 0 ? (
                    upcomingEvents.map((event, index) => renderEventCard(event, index))
                  ) : (
                    <div className="empty-state-new">
                      <Icon name="calendar" size={48} />
                      <p>No upcoming events</p>
                    </div>
                  )}
                </div>
              </section>

              {registrations.length > 0 && (
                <section className="section-new">
                  <div className="section-header-new">
                    <h2><Icon name="ticket" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />My Registrations</h2>
                    <button className="btn-link" onClick={() => setActiveTab('registrations')}>View All →</button>
                  </div>
                  <div className="registrations-preview">
                    {registrations.slice(0, 3).map(reg => (
                      <div key={reg._id} className="reg-preview-card">
                        <span className="reg-icon">{(() => {
                          const EventIcon = getEventIcon(reg.kind);
                          return typeof EventIcon === 'function' ? <EventIcon size={20} /> : EventIcon;
                        })()}</span>
                        <div className="reg-info">
                          <h4>{reg.eventName}</h4>
                          <span className="reg-type">{reg.kind}</span>
                        </div>
                        <span className={`reg-status ${reg.paymentStatus || 'pending'}`}>{reg.paymentStatus || 'pending'}</span>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* BROWSE EVENTS */}
          {activeTab === 'events' && (
            <div className="events-page">
              <h2 className="page-title-new"><Icon name="calendar" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />All Events</h2>
              <div className="events-grid-new">
                {events.map((event, index) => renderEventCard(event, index))}
              </div>
            </div>
          )}

          {/* SEARCH */}
          {activeTab === 'search' && <EventSearch />}

          {/* REGISTRATIONS */}
          {activeTab === 'registrations' && (
            <div className="registrations-page">
              <MyRegistrations />
            </div>
          )}

          {/* FAVORITES */}
          {activeTab === 'favorites' && (
            <div className="favorites-page">
              <h2 className="page-title-new"><Icon name="heart" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />My Favorites</h2>
              {favoritedEvents.length > 0 ? (
                <div className="events-grid-new">
                  {favoritedEvents.map((event, index) => renderEventCard(event, index))}
                </div>
              ) : (
                <div className="empty-state-new full">
                  <Icon name="heartEmpty" size={48} />
                  <h3>No favorites yet</h3>
                  <p>Click the heart on events to save them here!</p>
                  <button className="btn-primary" onClick={() => setActiveTab('events')}>
                    Browse Events
                  </button>
                </div>
              )}
            </div>
          )}

          {/* GYM */}
          {activeTab === 'gym' && (
            <div className="gym-page">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h2 className="page-title-new" style={{ margin: 0 }}><Icon name="gym" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />Gym Sessions</h2>
                <div className="view-toggle-new">
                  <button 
                    onClick={() => setGymView('calendar')}
                    className={gymView === 'calendar' ? 'btn-primary-new active' : 'btn-secondary-new'}
                  >
                    <Icon name="calendar" size={16} style={{ marginRight: 6 }} />
                    Calendar
                  </button>
                  <button 
                    onClick={() => setGymView('list')}
                    className={gymView === 'list' ? 'btn-primary-new active' : 'btn-secondary-new'}
                  >
                    <Icon name="search" size={16} style={{ marginRight: 6 }} />
                    List
                  </button>
                </div>
              </div>

              {gymView === 'calendar' ? (
                <>
                  <div className="calendar-view-new" style={{ marginTop: '1.5rem' }}>
                    <div className="calendar-header-new">
                      <button onClick={() => navigateGymMonth(-1)} className="nav-btn-new">←</button>
                      <h3 className="month-title-new">
                        {monthNames[gymCalendarDate.getMonth()]} {gymCalendarDate.getFullYear()}
                      </h3>
                      <button onClick={() => navigateGymMonth(1)} className="nav-btn-new">→</button>
                      <button onClick={goToGymToday} className="btn-secondary-new today-btn-new">Today</button>
                    </div>

                    <div className="calendar-grid-new">
                      {dayNames.map(day => (
                        <div key={day} className="calendar-day-header-new">
                          {day}
                        </div>
                      ))}
                      
                      {gymCalendarDays.map((date, index) => {
                        const daySessions = getGymSessionsForDate(date);
                        const isCurrentDay = isGymToday(date);
                        
                        return (
                          <div
                            key={index}
                            className={`calendar-day-cell-new ${!date ? 'empty' : ''} ${isCurrentDay ? 'today' : ''}`}
                          >
                            {date && (
                              <>
                                <div className="day-number-new">{date.getDate()}</div>
                                <div className="day-sessions-new">
                                  {daySessions.slice(0, 3).map(session => {
                                    const sessionType = session.type || session.kind || 'default';
                                    return (
                                      <div
                                        key={session._id}
                                        className="session-badge-new"
                                        style={{ 
                                          backgroundColor: getGymSessionTypeColor(sessionType),
                                          borderLeft: `3px solid ${getGymSessionTypeColor(sessionType)}`
                                        }}
                                        onClick={() => {
                                          setSelectedEvent(session);
                                          setShowEventModal(true);
                                        }}
                                        title={`${session.name} - ${formatTime(session.startTime || session.time)}`}
                                      >
                                        <span className="session-badge-icon-new">
                                          {(() => {
                                            const IconComponent = getGymSessionTypeIcon(sessionType);
                                            return typeof IconComponent === 'function' ? <IconComponent size={14} /> : IconComponent;
                                          })()}
                                        </span>
                                        <span className="session-badge-time-new">
                                          {formatTime(session.startTime || session.time)}
                                        </span>
                                      </div>
                                    );
                                  })}
                                  {daySessions.length > 3 && (
                                    <div className="more-sessions-new">
                                      +{daySessions.length - 3} more
                                    </div>
                                  )}
                                </div>
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <div>
                  {gymEvents.length > 0 ? (
                    <div className="events-grid-new">
                      {gymEvents.map((event, index) => renderEventCard(event, index))}
                    </div>
                  ) : (
                    <div className="empty-state-new full" style={{ marginTop: '2rem' }}>
                      <Icon name="gym" size={48} />
                      <h3>No gym sessions available</h3>
                      <p>Check back later for upcoming sessions!</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* COURTS */}
          {activeTab === 'courts' && <CourtReservation />}

          {/* WALLET */}
          {activeTab === 'wallet' && (
            <div className="wallet-page">
              <h2 className="page-title-new"><Icon name="wallet" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />My Wallet</h2>
              <WalletDisplay onRefresh={walletRefresh} />
            </div>
          )}

          {/* LOYALTY */}
          {activeTab === 'loyalty' && <LoyaltyPartners />}

          {/* POLLS */}
          {activeTab === 'polls' && (
            <div className="polls-page">
              <h2 className="page-title-new"><Icon name="vote" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />Vendor Polls</h2>
              {polls.length > 0 ? (
                <div className="polls-list">
                  {polls.map(poll => (
                    <VendorPollCard key={poll._id} poll={poll} onVoteSuccess={loadData} />
                  ))}
                </div>
              ) : (
                <div className="empty-state-new full">
                  <Icon name="vote" size={48} />
                  <h3>No active polls</h3>
                  <p>Check back later!</p>
                </div>
              )}
            </div>
          )}

          {/* NOTIFICATIONS */}
          {activeTab === 'notifications' && (
            <div className="notifications-page">
              <h2 className="page-title-new"><Icon name="bell" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />Notifications</h2>
              {notifications.length > 0 ? (
                <div className="notifications-list-new">
                  {notifications.map((notif, index) => {
                    const getNotifIcon = () => {
                      if (notif.type?.includes('workshop')) return Icons.workshop;
                      if (notif.type?.includes('event')) return Icons.conference;
                      if (notif.type?.includes('reminder')) return Icons.time;
                      if (notif.type?.includes('approved')) return Icons.success;
                      if (notif.type?.includes('rejected')) return Icons.error;
                      return Icons.bell;
                    };
                    const NotifIcon = getNotifIcon();
                    return (
                    <div 
                      key={notif._id} 
                      className={`notification-card ${notif.isRead ? '' : 'unread'}`}
                      style={{ animationDelay: `${index * 0.05}s` }}
                    >
                      <span className="notif-icon">
                        <NotifIcon size={20} />
                      </span>
                      <div className="notif-content">
                        <h4>{notif.title}</h4>
                        <p>{notif.message}</p>
                        <span className="notif-time">{formatDate(notif.createdAt)}</span>
                      </div>
                      {!notif.isRead && <span className="unread-dot"></span>}
                    </div>
                    );
                  })}
                </div>
              ) : (
                <div className="empty-state-new full">
                  <Icon name="bell" size={48} />
                  <h3>No notifications</h3>
                  <p>You're all caught up!</p>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* EVENT REGISTRATION MODAL */}
      <Modal
        isOpen={showEventModal}
        onClose={() => { setShowEventModal(false); setSelectedEvent(null); setMessage({ type: '', text: '' }); }}
        title={selectedEvent?.name}
        size="md"
      >
        {selectedEvent && (
          <div className="event-modal-content">
            <div className="event-modal-header" style={{ background: getEventTypeColor(selectedEvent.type || selectedEvent.kind) }}>
              <span className="event-modal-icon">
                {(() => {
                  const EventIcon = getEventIcon(selectedEvent.type || selectedEvent.kind);
                  return typeof EventIcon === 'function' ? <EventIcon size={24} /> : EventIcon;
                })()}
              </span>
              <span className="event-modal-type">{selectedEvent.type || selectedEvent.kind}</span>
            </div>
            
            <p className="event-modal-desc">{selectedEvent.description}</p>
            
            <div className="event-modal-details">
              <div className="detail-row-new">
                <span><Icon name="date" size={16} style={{ marginRight: 6 }} />Date</span>
                <span>{formatDate(selectedEvent.startDate || selectedEvent.date)}</span>
              </div>
              {selectedEvent.endDate && (
                <div className="detail-row-new">
                  <span><Icon name="date" size={16} style={{ marginRight: 6 }} />End Date</span>
                  <span>{formatDate(selectedEvent.endDate)}</span>
                </div>
              )}
              <div className="detail-row-new">
                <span><Icon name="location" size={16} style={{ marginRight: 6 }} />Location</span>
                <span>{selectedEvent.location || 'TBA'}</span>
              </div>
              <div className="detail-row-new">
                <span><Icon name="price" size={16} style={{ marginRight: 6 }} />Price</span>
                <span>{selectedEvent.price > 0 ? `EGP ${selectedEvent.price}` : 'Free'}</span>
              </div>
              {selectedEvent.capacity && (
                <div className="detail-row-new">
                  <span><Icon name="people" size={16} style={{ marginRight: 6 }} />Capacity</span>
                  <span>{selectedEvent.registeredUsers?.length || 0} / {selectedEvent.capacity}</span>
                </div>
              )}
            </div>

            {message.text && (
              <div className={`modal-message-new ${message.type}`}>
                {message.text}
              </div>
            )}

            <div className="modal-footer-new">
              <button className="btn-secondary" onClick={() => { setShowEventModal(false); setSelectedEvent(null); }}>
                Cancel
              </button>
              {!isRegistered(selectedEvent._id) && (
                <button 
                  className="btn-primary"
                  onClick={() => handleRegister(selectedEvent)}
                  disabled={registering}
                >
                  {registering ? 'Registering...' : selectedEvent.price > 0 ? `Register (EGP ${selectedEvent.price})` : 'Register Now'}
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* COMMENTS MODAL */}
      <Modal
        isOpen={showCommentsModal}
        onClose={() => { setShowCommentsModal(false); setSelectedEvent(null); }}
        title={`Reviews for ${selectedEvent?.name || ''}`}
        size="lg"
      >
        <div className="comments-modal-new">
          {/* Add Review */}
          <div className="add-review-new">
            <h4><Icon name="edit" size={20} style={{ marginRight: 8 }} />Leave a Review</h4>
            <div className="rating-stars">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  className={`star-btn-new ${newRating >= star ? 'active' : ''}`}
                  onClick={() => setNewRating(star)}
                >
                  {newRating >= star ? <Icon name="star" size={20} /> : <Icon name="starEmpty" size={20} />}
                </button>
              ))}
            </div>
            <textarea
              placeholder="Write your review..."
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              className="review-textarea"
            />
            <button 
              className="btn-primary"
              onClick={submitComment}
              disabled={submittingComment || (!newComment.trim() && newRating === 0)}
              style={{
                width: '100%',
                padding: '0.875rem 1.5rem',
                fontSize: '1rem',
                fontWeight: 600,
                borderRadius: '12px',
                border: 'none',
                cursor: (submittingComment || (!newComment.trim() && newRating === 0)) ? 'not-allowed' : 'pointer',
                transition: 'all 0.2s',
                opacity: (submittingComment || (!newComment.trim() && newRating === 0)) ? 0.6 : 1,
                background: (submittingComment || (!newComment.trim() && newRating === 0)) ? '#9ca3af' : 'linear-gradient(135deg, #0d9488 0%, #14b8a6 100%)',
                color: 'white',
                boxShadow: (submittingComment || (!newComment.trim() && newRating === 0)) ? 'none' : '0 4px 12px rgba(13, 148, 136, 0.3)'
              }}
            >
              {submittingComment ? 'Submitting...' : 'Submit Review'}
            </button>
            {message.text && (
              <div className={`modal-message-new ${message.type}`} style={{ marginTop: '1rem' }}>
                {message.text}
              </div>
            )}
          </div>

          {/* Reviews List */}
          <div className="reviews-list">
            <h4><Icon name="comment" size={20} style={{ marginRight: 8 }} />Reviews ({comments.length})</h4>
            {comments.length > 0 ? (
              comments.map((comment, index) => (
                <div key={comment._id || index} className="review-card">
                  <div className="review-header">
                    <span className="review-author">
                      {comment.userId?.firstName || comment.userName || 'Anonymous'}
                    </span>
                    {comment.rating > 0 && (
                      <span className="review-rating">
                        {Array(comment.rating).fill(0).map((_, i) => (
                          <Icon key={i} name="star" size={16} style={{ marginRight: 2 }} />
                        ))}
                      </span>
                    )}
                  </div>
                  <p className="review-text">{comment.comment || comment.text}</p>
                  <span className="review-date">{formatDate(comment.createdAt)}</span>
                </div>
              ))
            ) : (
              <div className="no-reviews">
                <Icon name="comment" size={48} style={{ marginBottom: '1rem', opacity: 0.5 }} />
                <p style={{ margin: 0, fontWeight: 600 }}>No reviews yet</p>
                <p style={{ margin: '0.5rem 0 0 0', fontSize: '0.875rem' }}>Be the first to leave a review!</p>
              </div>
            )}
          </div>
        </div>
      </Modal>

      {/* PAYMENT MODAL */}
      {showPaymentModal && pendingRegistration && (
        <PaymentModal
          registration={pendingRegistration}
          onClose={() => { setShowPaymentModal(false); setPendingRegistration(null); }}
          onSuccess={() => {
            setShowPaymentModal(false);
            setPendingRegistration(null);
            loadData();
            setMessage({ type: 'success', text: 'Payment successful! 🎉' });
            setTimeout(() => setMessage({ type: '', text: '' }), 3000);
          }}
        />
      )}
    </DashboardLayout>
  );
};

export default StaffDashboard;
