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
import RatingsCommentsModal from '../components/RatingsCommentsModal';
import MyRegistrations from '../components/MyRegistrations';
import EventSearch from '../components/EventSearch';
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

// Better icons using emoji for reliability
const ICONS = {
  home: '🏠',
  calendar: '📅',
  search: '🔍',
  ticket: '🎫',
  heart: '❤️',
  heartEmpty: '🤍',
  gym: '💪',
  court: '🏟️',
  wallet: '💰',
  star: '⭐',
  vote: '🗳️',
  bell: '🔔',
  comment: '💬',
  bazaar: '🛍️',
  trip: '🚌',
  workshop: '🔧',
  conference: '🎪',
  sports: '⚽',
};

const StudentDashboard = () => {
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
  const [showRatingsModal, setShowRatingsModal] = useState(false);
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

  const loadData = async () => {
    try {
      setLoading(true);
      
      // Load events
      const [bazaarsRes, tripsRes, workshopsRes, gymSessionsRes, conferencesRes] = await Promise.all([
        eventAPI.getBazaars().catch(e => { console.log('Bazaars error:', e); return { bazaars: [] }; }),
        eventAPI.getTrips().catch(e => { console.log('Trips error:', e); return { trips: [] }; }),
        eventAPI.getWorkshops().catch(e => { console.log('Workshops error:', e); return { workshops: [] }; }),
        eventAPI.getGymSessions().catch(e => { console.log('Gym error:', e); return { sessions: [] }; }),
        eventAPI.getConferences ? eventAPI.getConferences().catch(e => { console.log('Conferences error:', e); return { conferences: [] }; }) : Promise.resolve({ conferences: [] })
      ]);
      
      // Extract arrays
      const bazaars = bazaarsRes?.bazaars || bazaarsRes || [];
      const trips = tripsRes?.trips || tripsRes || [];
      const workshops = workshopsRes?.workshops || workshopsRes || [];
      // Handle gym sessions - check multiple possible response formats
      let gymSessions = [];
      if (gymSessionsRes) {
        if (Array.isArray(gymSessionsRes)) {
          gymSessions = gymSessionsRes;
        } else if (gymSessionsRes.sessions) {
          gymSessions = Array.isArray(gymSessionsRes.sessions) ? gymSessionsRes.sessions : [];
        } else if (gymSessionsRes.gymSessions) {
          gymSessions = Array.isArray(gymSessionsRes.gymSessions) ? gymSessionsRes.gymSessions : [];
        } else if (gymSessionsRes.data) {
          gymSessions = Array.isArray(gymSessionsRes.data) ? gymSessionsRes.data : [];
        }
      }
      
      const conferences = conferencesRes?.conferences || conferencesRes || [];
      
      console.log('✅ Loaded gym sessions:', gymSessions.length, gymSessions);
      
      const allEvents = [
        ...(Array.isArray(bazaars) ? bazaars : []).map(e => ({ ...e, type: 'bazaar', kind: 'bazaar' })),
        ...(Array.isArray(trips) ? trips : []).map(e => ({ ...e, type: 'trip', kind: 'trip' })),
        ...(Array.isArray(workshops) ? workshops : []).filter(w => w.status === 'approved').map(e => ({ ...e, type: 'workshop', kind: 'workshop' })),
        ...gymSessions
          .filter(g => g && g.status !== 'cancelled' && g.status !== 'archived') // Filter out cancelled/archived
          .map(e => ({ 
            ...e, 
            type: 'gym', 
            kind: 'gymSession',
            // Normalize date fields for gym sessions (they use 'date' instead of 'startDate')
            startDate: e.startDate || e.date || (e.date && e.startTime ? new Date(`${e.date}T${e.startTime}`) : new Date()),
            name: e.name || e.type || `Gym Session - ${e.instructor || 'Workout'}`,
            location: e.location || 'Gym',
            description: e.description || `Gym session with ${e.instructor || 'instructor'}`
          })),
        ...(Array.isArray(conferences) ? conferences : []).map(e => ({ ...e, type: 'conference', kind: 'conference' }))
      ];
      
      console.log('All events:', allEvents);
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
        
        // Get unread count
        const unread = notifsRes?.unreadCount;
        if (unread !== undefined && unread !== null) {
          setUnreadCount(unread);
        } else {
          const unreadCount = notificationsArray.filter(n => !n.isRead).length;
          setUnreadCount(unreadCount);
        }
        console.log('🔔 Loaded', notificationsArray.length, 'notifications,', unreadCount, 'unread');
      } catch (e) {
        console.error('❌ Notifications error:', e);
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
          const balance = walletData.balance || 0;
          setWallet(balance);
          console.log('💰 Wallet balance loaded:', balance);
        } else {
          console.error('Wallet API error:', walletRes.status);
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

  // Filter events based on search and filters
  const getFilteredEvents = () => {
    let filtered = [...events];
    
    // Search filter
    if (searchTerm.trim()) {
      const search = searchTerm.toLowerCase();
      filtered = filtered.filter(e => 
        e.name?.toLowerCase().includes(search) ||
        e.description?.toLowerCase().includes(search) ||
        e.location?.toLowerCase().includes(search)
      );
    }
    
    // Type filter
    if (filterType !== 'all') {
      filtered = filtered.filter(e => e.type === filterType);
    }
    
    // Date filter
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

  // Check if user is already registered for an event
  const isRegistered = (eventId) => {
    return registrations.some(reg => reg.eventId === eventId || reg.eventId?._id === eventId);
  };

  // Check if event is favorited
  const isFavorited = (eventId) => favorites.includes(eventId);

  // Toggle favorite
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
        // Fallback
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

  // Handle registration
  const handleRegister = async (event) => {
    if (!userData) {
      setMessage({ type: 'error', text: 'Please log in to register' });
      return;
    }

    setRegistering(true);
    setMessage({ type: '', text: '' });

    try {
      console.log('📝 [StudentDashboard] Starting registration for:', event.name);
      console.log('📝 [StudentDashboard] User data:', {
        email: userData.email,
        firstName: userData.firstName,
        lastName: userData.lastName,
        schoolId: userData.idNumber || userData.schoolId || ''
      });
      
      // Ensure schoolId is always a string (even if empty)
      const schoolIdValue = userData.idNumber || userData.schoolId || '';
      
      console.log('📝 [StudentDashboard] Registration payload:', {
        kind: event.kind || event.type,
        eventId: event._id,
        fullName: `${userData.firstName} ${userData.lastName}`,
        email: userData.email,
        schoolId: schoolIdValue,
        eventName: event.name
      });
      
      const regRes = await registrationAPI.register({
        kind: event.kind || event.type,
        eventId: event._id,
        fullName: `${userData.firstName} ${userData.lastName}`,
        email: userData.email,
        schoolId: schoolIdValue, // Always send as string, even if empty
        eventName: event.name
      });

      console.log('✅ [StudentDashboard] Registration successful:', regRes);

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
          setSelectedEvent(null);
        }, 2000);
      }
    } catch (error) {
      console.error('❌ [StudentDashboard] Registration error:', error);
      console.error('❌ Error details:', {
        message: error.message,
        stack: error.stack,
        name: error.name,
        toString: error.toString()
      });
      
      // Provide more detailed error message
      let errorMessage = 'Failed to register. Please try again.';
      if (error.message) {
        errorMessage = error.message;
      } else if (error.toString && error.toString() !== '[object Object]') {
        errorMessage = error.toString();
      } else if (typeof error === 'string') {
        errorMessage = error;
      }
      
      setMessage({ type: 'error', text: errorMessage });
    } finally {
      setRegistering(false);
    }
  };

  // Handle payment success
  const handlePaymentSuccess = async () => {
    setShowPaymentModal(false);
    setPendingRegistration(null);
    const regsRes = await registrationAPI.mine().catch(() => ({ registrations: [] }));
    setRegistrations(regsRes?.registrations || []);
    setWalletRefresh(prev => prev + 1);
    
    // Refresh wallet balance
    try {
      const walletRes = await fetch(`${API_ROOT}/api/secure/registrations/wallet`, {
        headers: getAuthHeaders(),
        credentials: 'include'
      });
      if (walletRes.ok) {
        const walletData = await walletRes.json();
        setWallet(walletData.balance || 0);
        console.log('💰 Wallet balance refreshed after payment:', walletData.balance);
      }
    } catch (e) {
      console.error('Wallet refresh error:', e);
    }
    
    setMessage({ type: 'success', text: 'Payment successful! 🎉' });
  };

  // Load comments for an event
  const loadEventComments = async (event) => {
    if (!event) return;
    
    try {
      // Normalize event type (backend expects 'gymSession' not 'gymsession')
      let eventType = event.type || event.kind || '';
      // Convert to lowercase for matching, but keep original for API
      const normalized = eventType.toLowerCase();
      if (normalized === 'gymsession' || normalized === 'gym-session' || normalized === 'gym_session') {
        eventType = 'gymSession';
      }
      
      console.log('📊 Loading reviews for:', eventType, event._id);
      const reviewsRes = await eventAPI.getEventReviews(eventType, event._id);
      
      if (reviewsRes && reviewsRes.success !== false) {
        // Backend returns { ratings: [...], comments: [...] }
        // Combine both arrays, with ratings first (they have both rating and comment)
        const ratings = reviewsRes.ratings || [];
        const comments = reviewsRes.comments || [];
        
        // Combine: ratings (which may have comments) + standalone comments
        const allReviews = [...ratings, ...comments].sort((a, b) => {
          // Sort by date, newest first
          return new Date(b.createdAt) - new Date(a.createdAt);
        });
        
        setComments(allReviews);
        console.log('✅ Loaded', allReviews.length, 'reviews (', ratings.length, 'ratings,', comments.length, 'comments)');
      } else {
        console.log('⚠️ No reviews found or error response');
        setComments([]);
      }
    } catch (error) {
      console.error('❌ Error loading comments:', error);
      // Fallback to event's embedded comments if available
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
      // Normalize event type (backend expects camelCase: 'gymSession', not 'gymsession')
      let eventType = selectedEvent.kind || selectedEvent.type || '';
      const normalized = eventType.toLowerCase();
      if (normalized === 'gymsession' || normalized === 'gym-session' || normalized === 'gym_session') {
        eventType = 'gymSession';
      }
      // Keep other types as-is (bazaar, trip, workshop, conference)
      
      console.log('💬 Submitting review for:', eventType, selectedEvent._id);
      
      let response;
      if (newRating > 0) {
        // Submit rating (with optional comment)
        response = await fetch(`${API_ROOT}/api/secure/events/${eventType}/${selectedEvent._id}/rate`, {
          method: 'POST',
          headers: getAuthHeaders(),
          credentials: 'include',
          body: JSON.stringify({ rating: newRating, comment: newComment.trim() || '' })
        });
      } else if (newComment.trim()) {
        // Submit comment only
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
        
        // Check if error is about attendance/registration
        if (errorMessage.toLowerCase().includes('attend') || 
            errorMessage.toLowerCase().includes('register') ||
            errorMessage.toLowerCase().includes('participation')) {
          throw new Error('You must register and attend this event before leaving a review.');
        }
        
        throw new Error(errorMessage);
      }

      const result = await response.json();
      console.log('✅ Review submitted successfully:', result);

      // Reload comments from backend
      await loadEventComments(selectedEvent);
      
      setNewComment('');
      setNewRating(0);
      setMessage({ type: 'success', text: 'Review submitted successfully! 🎉' });
    } catch (error) {
      console.error('❌ Error submitting review:', error);
      setMessage({ type: 'error', text: error.message || 'Failed to submit review. Please try again.' });
    } finally {
      setSubmittingComment(false);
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
    const icons = {
      bazaar: ICONS.bazaar,
      trip: ICONS.trip,
      workshop: ICONS.workshop,
      gym: ICONS.gym,
      gymSession: ICONS.gym,
      conference: ICONS.conference
    };
    return icons[type] || ICONS.calendar;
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

  const upcomingEvents = events
    .filter(e => new Date(e.startDate || e.date) >= new Date())
    .sort((a, b) => new Date(a.startDate || a.date) - new Date(b.startDate || b.date))
    .slice(0, 6);

  const favoritedEvents = events.filter(e => favorites.includes(e._id));
  const gymEvents = events.filter(e => e.type === 'gym' || e.type === 'gymSession');

  // Render event card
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
        <span className="event-icon">{getEventIcon(event.type)}</span>
        <span className="event-type-tag" style={{ background: getEventTypeColor(event.type) }}>
          {event.type}
        </span>
        <button 
          className="favorite-btn-new"
          onClick={() => toggleFavorite(event._id, event.type)}
        >
          {isFavorited(event._id) ? '❤️' : '🤍'}
        </button>
      </div>
      
      <h3 className="event-title-new">{event.name}</h3>
      <p className="event-desc-new">{event.description?.slice(0, 100)}...</p>
      
      <div className="event-details-new">
        <div className="event-detail-item">
          <span>📅</span>
          <span>{formatDate(event.startDate || event.date)}</span>
        </div>
        {event.location && (
          <div className="event-detail-item">
            <span>📍</span>
            <span>{event.location}</span>
          </div>
        )}
        {event.price !== undefined && (
          <div className="event-detail-item">
            <span>💵</span>
            <span>{event.price > 0 ? `EGP ${event.price}` : 'Free'}</span>
          </div>
        )}
      </div>

      {event.averageRating > 0 && (
        <div className="event-rating-new">
          ⭐ {event.averageRating.toFixed(1)} ({event.totalRatings || 0} reviews)
        </div>
      )}

      <div className="event-actions-new">
        <button 
          className="btn-comment"
          onClick={() => openCommentsModal(event)}
        >
          💬 Reviews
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

  // Menu items
  const menuItems = [
    { id: 'home', label: 'Home', icon: ICONS.home, onClick: () => setActiveTab('home') },
    { divider: true, label: 'Events' },
    { id: 'events', label: 'Browse Events', icon: ICONS.calendar, onClick: () => setActiveTab('events') },
    { id: 'search', label: 'Search', icon: ICONS.search, onClick: () => setActiveTab('search') },
    { id: 'registrations', label: 'My Registrations', icon: ICONS.ticket, onClick: () => setActiveTab('registrations'), badge: registrations.length || null },
    { id: 'favorites', label: 'Favorites', icon: ICONS.heart, onClick: () => setActiveTab('favorites'), badge: favorites.length || null },
    { divider: true, label: 'Sports' },
    { id: 'gym', label: 'Gym Sessions', icon: ICONS.gym, onClick: () => setActiveTab('gym'), badge: gymEvents.length || null },
    { id: 'courts', label: 'Court Booking', icon: ICONS.court, onClick: () => setActiveTab('courts') },
    { divider: true, label: 'More' },
    { id: 'wallet', label: 'Wallet', icon: ICONS.wallet, onClick: () => setActiveTab('wallet') },
    { id: 'loyalty', label: 'Loyalty Rewards', icon: ICONS.star, onClick: () => setActiveTab('loyalty') },
    { id: 'polls', label: 'Vendor Polls', icon: ICONS.vote, onClick: () => setActiveTab('polls'), badge: polls.length || null },
    { id: 'notifications', label: 'Notifications', icon: ICONS.bell, onClick: () => setActiveTab('notifications'), badge: unreadCount || null },
  ];

  // Header actions
  const renderHeader = () => (
    <div className="dashboard-header-actions">
      <div className="wallet-compact" title={`Wallet Balance: EGP ${wallet.toFixed(2)}`}>
        💰 EGP {wallet.toFixed(2)}
      </div>
      <NotificationBell />
    </div>
  );

  return (
    <DashboardLayout 
      menuItems={menuItems}
      title={activeTab === 'home' ? `Welcome, ${userData?.firstName || 'Student'}!` : undefined}
      subtitle={activeTab === 'home' ? "Discover events at GUC" : undefined}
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
                  <span className="stat-icon-new">📅</span>
                  <div className="stat-info">
                    <span className="stat-number">{events.length}</span>
                    <span className="stat-label-new">Events</span>
                  </div>
                </div>
                <div className="stat-card-new" style={{ borderColor: '#10B981' }}>
                  <span className="stat-icon-new">🎫</span>
                  <div className="stat-info">
                    <span className="stat-number">{registrations.length}</span>
                    <span className="stat-label-new">Registrations</span>
                  </div>
                </div>
                <div className="stat-card-new" style={{ borderColor: '#F59E0B' }}>
                  <span className="stat-icon-new">💰</span>
                  <div className="stat-info">
                    <span className="stat-number">EGP {wallet.toFixed(0)}</span>
                    <span className="stat-label-new">Wallet</span>
                  </div>
                </div>
                <div className="stat-card-new" style={{ borderColor: '#EF4444' }}>
                  <span className="stat-icon-new">❤️</span>
                  <div className="stat-info">
                    <span className="stat-number">{favorites.length}</span>
                    <span className="stat-label-new">Favorites</span>
                  </div>
                </div>
              </div>

              <section className="section-new">
                <div className="section-header-new">
                  <h2>📅 Upcoming Events</h2>
                  <button className="btn-link" onClick={() => setActiveTab('events')}>View All →</button>
                </div>
                <div className="events-grid-new">
                  {upcomingEvents.length > 0 ? (
                    upcomingEvents.map((event, index) => renderEventCard(event, index))
                  ) : (
                    <div className="empty-state-new">
                      <span>📅</span>
                      <p>No upcoming events</p>
                    </div>
                  )}
                </div>
              </section>

              {registrations.length > 0 && (
                <section className="section-new">
                  <div className="section-header-new">
                    <h2>🎫 My Registrations</h2>
                    <button className="btn-link" onClick={() => setActiveTab('registrations')}>View All →</button>
                  </div>
                  <div className="registrations-preview">
                    {registrations.slice(0, 3).map(reg => (
                      <div key={reg._id} className="reg-preview-card">
                        <span className="reg-icon">{getEventIcon(reg.kind)}</span>
                        <div className="reg-info">
                          <h4>{reg.eventName}</h4>
                          <span className="reg-type">{reg.kind}</span>
                        </div>
                        <span className={`reg-status ${reg.paymentStatus}`}>{reg.paymentStatus}</span>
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
              <h2 className="page-title-new">📅 All Events</h2>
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
              <h2 className="page-title-new">❤️ My Favorites</h2>
              {favoritedEvents.length > 0 ? (
                <div className="events-grid-new">
                  {favoritedEvents.map((event, index) => renderEventCard(event, index))}
                </div>
              ) : (
                <div className="empty-state-new full">
                  <span>🤍</span>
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
              <h2 className="page-title-new">💪 Gym Sessions</h2>
              {gymEvents.length > 0 ? (
                <div className="events-grid-new">
                  {gymEvents.map((event, index) => renderEventCard(event, index))}
                </div>
              ) : (
                <div className="empty-state-new full">
                  <span>💪</span>
                  <h3>No gym sessions available</h3>
                  <p>Check back later for upcoming sessions!</p>
                </div>
              )}
            </div>
          )}

          {/* COURTS */}
          {activeTab === 'courts' && <CourtReservation />}

          {/* WALLET */}
          {activeTab === 'wallet' && (
            <div className="wallet-page">
              <h2 className="page-title-new">💰 My Wallet</h2>
              <WalletDisplay onRefresh={walletRefresh} />
            </div>
          )}

          {/* LOYALTY */}
          {activeTab === 'loyalty' && <LoyaltyPartners />}

          {/* POLLS */}
          {activeTab === 'polls' && (
            <div className="polls-page">
              <h2 className="page-title-new">🗳️ Vendor Polls</h2>
              {polls.length > 0 ? (
                <div className="polls-list">
                  {polls.map(poll => (
                    <VendorPollCard key={poll._id} poll={poll} onVoteSuccess={loadData} />
                  ))}
                </div>
              ) : (
                <div className="empty-state-new full">
                  <span>🗳️</span>
                  <h3>No active polls</h3>
                  <p>Check back later!</p>
                </div>
              )}
            </div>
          )}

          {/* NOTIFICATIONS */}
          {activeTab === 'notifications' && (
            <div className="notifications-page">
              <h2 className="page-title-new">🔔 Notifications</h2>
              {notifications.length > 0 ? (
                <div className="notifications-list-new">
                  {notifications.map((notif, index) => (
                    <div 
                      key={notif._id} 
                      className={`notification-card ${notif.isRead ? '' : 'unread'}`}
                      style={{ animationDelay: `${index * 0.05}s` }}
                    >
                      <span className="notif-icon">
                        {notif.type?.includes('workshop') ? '📚' :
                         notif.type?.includes('event') ? '🎪' :
                         notif.type?.includes('reminder') ? '⏰' :
                         notif.type?.includes('approved') ? '✅' :
                         notif.type?.includes('rejected') ? '❌' : '🔔'}
                      </span>
                      <div className="notif-content">
                        <h4>{notif.title}</h4>
                        <p>{notif.message}</p>
                        <span className="notif-time">{formatDate(notif.createdAt)}</span>
                      </div>
                      {!notif.isRead && <span className="unread-dot"></span>}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-state-new full">
                  <span>🔔</span>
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
            <div className="event-modal-header" style={{ background: getEventTypeColor(selectedEvent.type) }}>
              <span className="event-modal-icon">{getEventIcon(selectedEvent.type)}</span>
              <span className="event-modal-type">{selectedEvent.type}</span>
            </div>
            
            <p className="event-modal-desc">{selectedEvent.description}</p>
            
            <div className="event-modal-details">
              <div className="detail-row-new">
                <span>📅 Date</span>
                <span>{formatDate(selectedEvent.startDate || selectedEvent.date)}</span>
              </div>
              {selectedEvent.endDate && (
                <div className="detail-row-new">
                  <span>📅 End Date</span>
                  <span>{formatDate(selectedEvent.endDate)}</span>
                </div>
              )}
              <div className="detail-row-new">
                <span>📍 Location</span>
                <span>{selectedEvent.location || 'TBA'}</span>
              </div>
              <div className="detail-row-new">
                <span>💵 Price</span>
                <span>{selectedEvent.price > 0 ? `EGP ${selectedEvent.price}` : 'Free'}</span>
              </div>
              {selectedEvent.capacity && (
                <div className="detail-row-new">
                  <span>👥 Capacity</span>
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
            <h4>Leave a Review</h4>
            <div className="rating-stars">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  className={`star-btn-new ${newRating >= star ? 'active' : ''}`}
                  onClick={() => setNewRating(star)}
                >
                  {newRating >= star ? '⭐' : '☆'}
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
            >
              {submittingComment ? 'Submitting...' : 'Submit Review'}
            </button>
          </div>

          {/* Reviews List */}
          <div className="reviews-list">
            <h4>Reviews ({comments.length})</h4>
            {comments.length > 0 ? (
              comments.map((comment, index) => (
                <div key={comment._id || index} className="review-card">
                  <div className="review-header">
                    <span className="review-author">
                      {comment.userId?.firstName || comment.userName || 'Anonymous'}
                    </span>
                    {comment.rating > 0 && (
                      <span className="review-rating">
                        {'⭐'.repeat(comment.rating)}
                      </span>
                    )}
                  </div>
                  <p className="review-text">{comment.comment || comment.text}</p>
                  <span className="review-date">{formatDate(comment.createdAt)}</span>
                </div>
              ))
            ) : (
              <p className="no-reviews">No reviews yet. Be the first!</p>
            )}
          </div>
        </div>
      </Modal>

      {/* RATINGS MODAL */}
      <RatingsCommentsModal
        eventType={selectedEvent?.type || selectedEvent?.kind || 'bazaar'}
        eventId={selectedEvent?._id || ''}
        isOpen={showRatingsModal}
        onClose={() => { setShowRatingsModal(false); setSelectedEvent(null); }}
      />

      {/* PAYMENT MODAL */}
      <PaymentModal
        open={showPaymentModal}
        onClose={() => { setShowPaymentModal(false); setPendingRegistration(null); }}
        registration={pendingRegistration}
        amount={selectedEvent?.price || 0}
        eventName={selectedEvent?.name || ''}
        onPaymentSuccess={handlePaymentSuccess}
      />
    </DashboardLayout>
  );
};

export default StudentDashboard;
