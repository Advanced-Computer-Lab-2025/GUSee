import React, { useState, useEffect } from 'react';
import DashboardLayout from '../components/layout/DashboardLayout';
import { Card, Button, Modal, Input } from '../components/ui';
import { eventAPI, registrationAPI, notificationAPI } from '../services/api';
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
import './ProfessorDashboard.css';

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

const ProfessorDashboard = () => {
  const [activeTab, setActiveTab] = useState('home');
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [myWorkshops, setMyWorkshops] = useState([]);
  const [events, setEvents] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [favorites, setFavorites] = useState([]);
  const [wallet, setWallet] = useState(0);
  const [polls, setPolls] = useState([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createMessage, setCreateMessage] = useState({ type: '', text: '' });
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingWorkshop, setEditingWorkshop] = useState(null);
  const [editing, setEditing] = useState(false);
  const [editMessage, setEditMessage] = useState({ type: '', text: '' });
  
  // Modals
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [showEventModal, setShowEventModal] = useState(false);
  const [showCommentsModal, setShowCommentsModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [pendingRegistration, setPendingRegistration] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState(0);
  const [paymentEventName, setPaymentEventName] = useState('');
  const [registering, setRegistering] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  
  // Registration form state
  const [showRegistrationForm, setShowRegistrationForm] = useState(false);
  const [regEvent, setRegEvent] = useState(null);
  const [regForm, setRegForm] = useState({
    fullName: '',
    email: '',
    schoolId: ''
  });
  const [regFormError, setRegFormError] = useState('');
  
  // Comments & Rating
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [newRating, setNewRating] = useState(0);
  const [submittingComment, setSubmittingComment] = useState(false);

  // Wallet refresh trigger
  const [walletRefresh, setWalletRefresh] = useState(0);

  // Create Workshop Form Data
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    location: '',
    startDate: '',
    endDate: '',
    capacity: '',
    price: '',
    registrationDeadline: '',
    faculty: '',
    agenda: '',
    requiredBudget: '',
    fundingSource: '',
    professors: '',
    extraResources: ''
  });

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
          }
        } catch (e) {
          console.error('Wallet refresh error:', e);
        }
      };
      refreshWallet();
    }
  }, [walletRefresh]);

  // Listen for wallet update events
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
          // Fetch all events by using a high limit and fetching all pages
          let allEvents = [];
          let currentPage = 1;
          let hasMorePages = true;
          const pageSize = 100; // Fetch 100 events per page
          
          while (hasMorePages) {
            const url = `${API_ROOT}/api/secure/events/filter?page=${currentPage}&limit=${pageSize}`;
            const response = await fetch(url, {
              headers: getAuthHeaders(),
              credentials: 'include'
            });
            
            if (response.ok) {
              const data = await response.json();
              if (data && data.events && data.events.length > 0) {
                // Transform events to match local format
                const transformedEvents = data.events.map(event => ({
                  ...event,
                  _id: event._id || event.id,
                  type: event.type || event.kind,
                  kind: event.kind || event.type
                }));
                allEvents.push(...transformedEvents);
                
                // Check if there are more pages
                if (currentPage < (data.totalPages || 1)) {
                  currentPage++;
                } else {
                  hasMorePages = false;
                }
              } else {
                hasMorePages = false;
              }
            } else {
              console.error('Error loading browsable events page:', currentPage, response.status);
              hasMorePages = false;
            }
          }
          
          console.log(`✅ Loaded ${allEvents.length} events across ${currentPage} page(s)`);
          setEvents(allEvents);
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
      
      // Get all workshops and filter for user's workshops
      const workshopsRes = await eventAPI.getWorkshops().catch(() => ({ workshops: [] }));
      const workshops = workshopsRes?.workshops || workshopsRes || [];
      const userEmail = JSON.parse(localStorage.getItem('userData') || '{}').email;
      const userId = JSON.parse(localStorage.getItem('userData') || '{}')._id;
      
      const mine = (Array.isArray(workshops) ? workshops : []).filter(w => 
        w.createdBy === userId || 
        w.professors?.some(p => {
          if (typeof p === 'string') return p === userEmail || p === userId;
          return p.email === userEmail || p._id === userId || p === userId;
        })
      );
      setMyWorkshops(mine);

      // Load other events
      const [bazaarsRes, tripsRes, gymSessionsRes, conferencesRes] = await Promise.all([
        eventAPI.getBazaars().catch(() => ({ bazaars: [] })),
        eventAPI.getTrips().catch(() => ({ trips: [] })),
        eventAPI.getGymSessions().catch(() => ({ sessions: [] })),
        eventAPI.getConferences ? eventAPI.getConferences().catch(() => ({ conferences: [] })) : Promise.resolve({ conferences: [] })
      ]);
      
      const bazaars = bazaarsRes?.bazaars || bazaarsRes || [];
      const trips = tripsRes?.trips || tripsRes || [];
      const gymSessions = gymSessionsRes?.sessions || gymSessionsRes || [];
      const conferences = conferencesRes?.conferences || conferencesRes || [];
      
      const allEvents = [
        ...(Array.isArray(bazaars) ? bazaars : []).map(e => ({ ...e, type: 'bazaar', kind: 'bazaar' })),
        ...(Array.isArray(trips) ? trips : []).map(e => ({ ...e, type: 'trip', kind: 'trip' })),
        ...(Array.isArray(workshops) ? workshops : []).filter(w => w.status === 'approved').map(e => ({ ...e, type: 'workshop', kind: 'workshop' })),
        ...(Array.isArray(gymSessions) ? gymSessions : []).map(e => ({ ...e, type: 'gym', kind: 'gymSession' })),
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

  const handleCreateWorkshop = async (e) => {
    e.preventDefault();
    setCreating(true);
    setCreateMessage({ type: '', text: '' });
    
    try {
      const userData = JSON.parse(localStorage.getItem('userData') || '{}');
      if (!userData._id) {
        throw new Error('User ID not found. Please log in again.');
      }

      // Format dates properly
      const startDate = new Date(formData.startDate);
      const endDate = new Date(formData.endDate);
      const registrationDeadline = new Date(formData.registrationDeadline);

      // Parse professors - split by comma and trim
      const professorsArray = formData.professors
        ? formData.professors.split(',').map(p => p.trim()).filter(p => p)
        : [];

      // Prepare payload exactly as backend expects
      const payload = {
        name: formData.name.trim(),
        description: formData.description.trim(),
        location: formData.location,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        capacity: parseInt(formData.capacity),
        price: parseFloat(formData.price) || 0,
        registrationDeadline: registrationDeadline.toISOString(),
        faculty: formData.faculty,
        agenda: formData.agenda.trim(),
        requiredBudget: parseFloat(formData.requiredBudget),
        fundingSource: formData.fundingSource.toLowerCase() === 'external' ? 'external' : 'GUC',
        professors: professorsArray.length > 0 ? professorsArray : [userData.email || userData.name],
        extraResources: formData.extraResources?.trim() || '',
        createdBy: userData._id,
        status: 'pending'
      };

      console.log('📤 Creating workshop with payload:', payload);

      // Use workshop endpoint with proper authentication
      const response = await fetch(`${API_ROOT}/api/workshops`, {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ message: 'Failed to create workshop' }));
        throw new Error(errorData.message || errorData.error || `Server error: ${response.status}`);
      }

      const result = await response.json();
      console.log('✅ Workshop created:', result);

      setCreateMessage({ type: 'success', text: 'Workshop created successfully! It has been submitted for Events Office approval.' });
      
      // Reset form
      setFormData({
        name: '',
        description: '',
        location: '',
        startDate: '',
        endDate: '',
        capacity: '',
        price: '',
        registrationDeadline: '',
        faculty: '',
        agenda: '',
        requiredBudget: '',
        fundingSource: '',
        professors: '',
        extraResources: ''
      });

      // Reload data after a short delay
      setTimeout(() => {
        loadData();
        setShowCreateModal(false);
        setCreateMessage({ type: '', text: '' });
      }, 2000);

    } catch (error) {
      console.error('❌ Error creating workshop:', error);
      setCreateMessage({ type: 'error', text: error.message || 'Failed to create workshop. Please try again.' });
    } finally {
      setCreating(false);
    }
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

  // Open registration form modal
  const handleRegister = (event) => {
    console.log('🔵 [ProfessorDashboard] handleRegister called with event:', event);
    
    if (!userData) {
      setMessage({ type: 'error', text: 'Please log in to register' });
      return;
    }

    // Check registration deadline
    const registrationDeadline = event.registrationDeadline;
    if (registrationDeadline && new Date(registrationDeadline) < new Date()) {
      alert("❌ Registration deadline has passed. You cannot register for this event.");
      return;
    }

    // Only show form for workshops and trips
    const eventKind = (event.kind || event.type || '').toLowerCase();
    console.log('🔵 [ProfessorDashboard] Event kind detected:', eventKind);
    
    if (!['workshop', 'trip'].includes(eventKind)) {
      console.log('🔵 [ProfessorDashboard] Not workshop/trip, registering directly');
      // For other event types (gym sessions, etc.), register directly
      handleDirectRegister(event);
      return;
    }

    console.log('🔵 [ProfessorDashboard] Opening registration form for:', eventKind);
    console.log('🔵 [ProfessorDashboard] Full event object:', event);

    // Close the event modal first
    setShowEventModal(false);

    // Set the event for registration
    const registrationEvent = {
      ...event,
      kind: eventKind,
      eventId: event._id || event.id,
      name: event.name || event.title || 'Event',
      price: event.price || 0
    };
    
    console.log('🔵 [ProfessorDashboard] Setting regEvent to:', registrationEvent);
    setRegEvent(registrationEvent);

    // Pre-fill form with user data
    const formData = {
      fullName: `${userData.firstName || ''} ${userData.lastName || ''}`.trim(),
      email: userData.email || '',
      schoolId: userData.idNumber || userData.schoolId || ''
    };
    console.log('🔵 [ProfessorDashboard] Pre-filling form with:', formData);
    setRegForm(formData);

    setRegFormError('');
    
    // Use setTimeout to ensure state updates complete before showing modal
    setTimeout(() => {
      console.log('🔵 [ProfessorDashboard] Setting showRegistrationForm to true');
      setShowRegistrationForm(true);
    }, 100);
  };

  // Direct registration (for non-workshop/trip events)
  const handleDirectRegister = async (event) => {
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

  // Submit registration form
  const submitRegistration = async (e) => {
    e?.preventDefault?.();
    if (!regEvent) return;

    // Validate form
    if (!regForm.fullName.trim()) {
      setRegFormError('Full name is required');
      return;
    }
    if (!regForm.email.trim()) {
      setRegFormError('Email is required');
      return;
    }
    if (!regForm.schoolId.trim()) {
      setRegFormError('Student/Staff ID is required');
      return;
    }

    setRegistering(true);
    setRegFormError('');

    try {
      let eventKind = regEvent.kind || regEvent.type || '';
      const normalized = (eventKind || '').toLowerCase().trim();
      if (normalized === 'gymsession' || normalized === 'gym-session' || normalized === 'gym_session' || normalized === 'gym') {
        eventKind = 'gymSession';
      }
      
      const eventId = regEvent.eventId || regEvent._id;
      console.log('🔵 [ProfessorDashboard] Submitting registration with eventId:', eventId);
      
      const regRes = await registrationAPI.register({
        kind: eventKind,
        eventId: eventId,
        fullName: regForm.fullName.trim(),
        email: regForm.email.trim(),
        schoolId: regForm.schoolId.trim(),
        eventName: regEvent.name
      });

      // Extract registration from response - handle different response structures
      let registrationData = null;
      if (regRes?.registration) {
        registrationData = regRes.registration;
      } else if (regRes?._id) {
        registrationData = regRes;
      } else if (regRes?.data) {
        registrationData = regRes.data;
      } else {
        registrationData = regRes;
      }

      // Get event price - try multiple sources with better parsing
      let eventPrice = 0;
      
      // Try regEvent.price first (from original event)
      if (regEvent.price !== undefined && regEvent.price !== null && regEvent.price !== '') {
        const parsed = parseFloat(String(regEvent.price));
        if (!isNaN(parsed) && parsed >= 0) {
          eventPrice = parsed;
        }
      }
      
      // Fallback to registrationData.amount (from backend response)
      if (registrationData?.amount !== undefined && registrationData?.amount !== null) {
        const parsed = parseFloat(String(registrationData.amount));
        if (!isNaN(parsed) && parsed >= 0) {
          eventPrice = parsed; // Use backend amount if available (more reliable)
        }
      }
      
      // Final fallback: try to get from saved event
      if (eventPrice === 0 && regEvent && regEvent.price) {
        const parsed = parseFloat(String(regEvent.price));
        if (!isNaN(parsed) && parsed >= 0) {
          eventPrice = parsed;
        }
      }
      
      const eventName = regEvent.name || registrationData?.eventName || 'Event';

      console.log('🔵 [ProfessorDashboard] ===== REGISTRATION COMPLETE =====');
      console.log('🔵 [ProfessorDashboard] regEvent.price:', regEvent.price, 'Type:', typeof regEvent.price);
      console.log('🔵 [ProfessorDashboard] registrationData.amount:', registrationData?.amount, 'Type:', typeof registrationData?.amount);
      console.log('🔵 [ProfessorDashboard] Final eventPrice:', eventPrice, 'Is > 0?', eventPrice > 0);
      console.log('🔵 [ProfessorDashboard] Full registration response:', JSON.stringify(regRes, null, 2));
      console.log('🔵 [ProfessorDashboard] Extracted registration data:', JSON.stringify(registrationData, null, 2));
      console.log('🔵 [ProfessorDashboard] Registration has _id?', !!registrationData?._id, 'ID:', registrationData?._id);
      console.log('🔵 [ProfessorDashboard] Payment condition check:', {
        priceGreaterThanZero: eventPrice > 0,
        hasRegistrationId: !!registrationData?._id,
        shouldShowPayment: eventPrice > 0 && !!registrationData?._id
      });

      // Close registration form
      setShowRegistrationForm(false);
      
      // Store event data before clearing
      const savedEvent = { ...regEvent };

      // Check if payment is needed (price > 0 and registration has _id)
      // Also check paymentStatus to see if backend marked it as pending payment
      const needsPayment = (eventPrice > 0 && registrationData?._id) || 
                          (registrationData?.paymentStatus === 'pending' && registrationData?._id);
      
      if (needsPayment) {
        console.log('✅ [ProfessorDashboard] PAYMENT REQUIRED - Opening payment modal');
        console.log('✅ [ProfessorDashboard] Amount:', eventPrice, 'Registration ID:', registrationData._id);
        console.log('✅ [ProfessorDashboard] Payment Status:', registrationData?.paymentStatus);
        
        // Ensure we have a valid price
        if (eventPrice === 0 && registrationData?.amount) {
          eventPrice = parseFloat(String(registrationData.amount)) || 0;
          console.log('✅ [ProfessorDashboard] Using amount from registration:', eventPrice);
        }
        
        // Set payment details in dedicated state variables
        setPaymentAmount(eventPrice);
        setPaymentEventName(eventName);
        
        // Set selected event with price (for other uses)
        setSelectedEvent({
          ...savedEvent,
          name: eventName,
          price: eventPrice
        });
        
        // Set pending registration (must have _id for PaymentModal)
        setPendingRegistration(registrationData);
        
        // Close event modal and registration form
        setShowEventModal(false);
        setShowRegistrationForm(false);
        
        // Clear regEvent
        setRegEvent(null);
        
        // Use setTimeout to ensure all state updates complete before opening modal
        // React batches state updates, so we need to wait for them to complete
        setTimeout(() => {
          console.log('✅ [ProfessorDashboard] Setting showPaymentModal to TRUE');
          console.log('✅ [ProfessorDashboard] About to open payment modal with amount:', eventPrice);
          console.log('✅ [ProfessorDashboard] Registration data:', registrationData);
          setShowPaymentModal(true);
        }, 500);
      } else {
        console.log('ℹ️ [ProfessorDashboard] FREE EVENT OR MISSING DATA - Showing success message');
        console.log('ℹ️ [ProfessorDashboard] Price:', eventPrice, 'Has ID:', !!registrationData?._id);
        
        setRegEvent(null);
        setMessage({ type: 'success', text: 'Successfully registered! 🎉' });
        const regsRes = await registrationAPI.mine().catch(() => ({ registrations: [] }));
        setRegistrations(regsRes?.registrations || []);
        setShowEventModal(false);
        setTimeout(() => {
          setSelectedEvent(null);
        }, 2000);
      }
    } catch (error) {
      console.error('❌ Registration error:', error);
      setRegFormError(error.message || 'Failed to register. Please try again.');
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

  const getStatusColor = (status) => {
    const colors = {
      draft: '#6B7280',
      pending: '#F59E0B',
      approved: '#10B981',
      rejected: '#EF4444',
      needs_revision: '#F97316',
      archived: '#9CA3AF'
    };
    return colors[status] || '#6B7280';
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
        throw new Error(errorData.message || errorData.error || `Server error: ${response.status}`);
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

  const upcomingEvents = events
    .filter(e => new Date(e.startDate || e.date) >= new Date())
    .sort((a, b) => new Date(a.startDate || a.date) - new Date(b.startDate || b.date))
    .slice(0, 6);

  const favoritedEvents = events.filter(e => favorites.includes(e._id));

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

  // Open edit modal
  const openEditModal = (workshop) => {
    setEditingWorkshop(workshop);
    setFormData({
      name: workshop.name || '',
      description: workshop.description || '',
      location: workshop.location || '',
      startDate: workshop.startDate ? new Date(workshop.startDate).toISOString().slice(0, 16) : '',
      endDate: workshop.endDate ? new Date(workshop.endDate).toISOString().slice(0, 16) : '',
      capacity: workshop.capacity?.toString() || '',
      price: workshop.price?.toString() || '',
      registrationDeadline: workshop.registrationDeadline ? new Date(workshop.registrationDeadline).toISOString().slice(0, 16) : '',
      faculty: workshop.faculty || '',
      agenda: workshop.agenda || '',
      requiredBudget: workshop.requiredBudget?.toString() || '',
      fundingSource: workshop.fundingSource || '',
      professors: Array.isArray(workshop.professors) ? workshop.professors.join(', ') : (workshop.professors || ''),
      extraResources: workshop.extraResources || ''
    });
    setEditMessage({ type: '', text: '' });
    setShowEditModal(true);
  };

  // Handle edit workshop
  const handleEditWorkshop = async (e) => {
    e.preventDefault();
    if (!editingWorkshop) return;
    
    setEditing(true);
    setEditMessage({ type: '', text: '' });
    
    try {
      const userData = JSON.parse(localStorage.getItem('userData') || '{}');
      if (!userData._id) {
        throw new Error('User ID not found. Please log in again.');
      }

      // Format dates properly
      const startDate = new Date(formData.startDate);
      const endDate = new Date(formData.endDate);
      const registrationDeadline = new Date(formData.registrationDeadline);

      // Parse professors - split by comma and trim
      const professorsArray = formData.professors
        ? formData.professors.split(',').map(p => p.trim()).filter(p => p)
        : [];

      // Prepare payload
      const payload = {
        name: formData.name.trim(),
        description: formData.description.trim(),
        location: formData.location,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        capacity: parseInt(formData.capacity),
        price: parseFloat(formData.price) || 0,
        registrationDeadline: registrationDeadline.toISOString(),
        faculty: formData.faculty,
        agenda: formData.agenda.trim(),
        requiredBudget: parseFloat(formData.requiredBudget),
        fundingSource: formData.fundingSource.toLowerCase() === 'external' ? 'external' : 'GUC',
        professors: professorsArray.length > 0 ? professorsArray : [userData.email || userData.name],
        extraResources: formData.extraResources?.trim() || '',
      };

      // Handle status changes based on current status
      // Always preserve the current status unless it's 'needs_revision'
      if (editingWorkshop.status === 'needs_revision') {
        // If workshop needs revision, change it back to pending after edit
        payload.status = 'pending';
        payload.revisionNotes = undefined; // Clear revision notes
      } else {
        // Preserve the existing status (approved, pending, rejected, etc.)
        payload.status = editingWorkshop.status;
      }

      console.log('📤 Updating workshop with payload:', payload);

      const response = await eventAPI.updateWorkshop(editingWorkshop._id, payload);

      console.log('✅ Workshop updated:', response);

      // Show appropriate message based on status
      if (editingWorkshop.status === 'needs_revision') {
        setEditMessage({ type: 'success', text: 'Workshop updated successfully! It has been resubmitted for Events Office approval.' });
      } else if (editingWorkshop.status === 'approved') {
        setEditMessage({ type: 'success', text: 'Workshop updated successfully! Changes have been saved.' });
      } else {
        setEditMessage({ type: 'success', text: 'Workshop updated successfully!' });
      }
      
      // Reload data after a short delay
      setTimeout(() => {
        loadData();
        setShowEditModal(false);
        setEditingWorkshop(null);
        setEditMessage({ type: '', text: '' });
      }, 2000);

    } catch (error) {
      console.error('❌ Error updating workshop:', error);
      setEditMessage({ type: 'error', text: error.message || 'Failed to update workshop. Please try again.' });
    } finally {
      setEditing(false);
    }
  };

  // Render workshop card
  const renderWorkshopCard = (workshop, index) => (
    <div 
      key={workshop._id} 
      className="event-card-new"
      style={{ 
        animationDelay: `${index * 0.05}s`,
        borderTop: `4px solid ${getStatusColor(workshop.status)}`
      }}
    >
      <div className="event-card-header-new">
        <span className="event-icon">
          <Icons.workshop size={20} />
        </span>
        <span className="event-type-tag" style={{ background: getStatusColor(workshop.status) }}>
          {workshop.status}
        </span>
      </div>
      
      {/* Show revision notes alert if status is needs_revision */}
      {workshop.status === 'needs_revision' && workshop.revisionNotes && (
        <div className="revision-alert" style={{
          background: '#FEF3C7',
          border: '1px solid #F59E0B',
          borderRadius: '8px',
          padding: '12px',
          marginBottom: '12px',
          marginTop: '8px'
        }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
            <Icon name="warning" size={20} style={{ color: '#F59E0B', flexShrink: 0, marginTop: '2px' }} />
            <div style={{ flex: 1 }}>
              <strong style={{ color: '#92400E', display: 'block', marginBottom: '4px' }}>
                Revision Required
              </strong>
              <p style={{ color: '#78350F', margin: 0, fontSize: '0.875rem' }}>
                {workshop.revisionNotes}
              </p>
            </div>
          </div>
        </div>
      )}
      
      <h3 className="event-title-new">{workshop.name}</h3>
      <p className="event-desc-new">{workshop.description?.slice(0, 100)}...</p>
      
      <div className="event-details-new">
        <div className="event-detail-item">
          <Icon name="date" size={16} />
          <span>{formatDate(workshop.startDate)}</span>
        </div>
        {workshop.location && (
          <div className="event-detail-item">
            <Icon name="location" size={16} />
            <span>{workshop.location}</span>
          </div>
        )}
        <div className="event-detail-item">
          <Icon name="people" size={16} />
          <span>{workshop.registeredUsers?.length || 0}/{workshop.capacity} enrolled</span>
        </div>
        {workshop.faculty && (
          <div className="event-detail-item">
            <Icon name="school" size={16} />
            <span>{workshop.faculty}</span>
          </div>
        )}
      </div>

      {/* Edit button - always show, editable at any time */}
      <div className="event-actions-new" style={{ marginTop: '12px' }}>
        <button 
          className="btn-primary"
          onClick={() => openEditModal(workshop)}
          style={{ width: '100%' }}
        >
          <Icon name="edit" size={16} style={{ marginRight: 6 }} />
          {workshop.status === 'needs_revision' ? 'Edit & Resubmit' : 'Edit Workshop'}
        </button>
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

  const menuItems = [
    { id: 'home', label: 'Home', icon: Icons.home, onClick: () => setActiveTab('home') },
    { divider: true, label: 'Workshops' },
    { id: 'my-workshops', label: 'My Workshops', icon: Icons.workshop, onClick: () => setActiveTab('my-workshops'), badge: myWorkshops.length || null },
    { id: 'create', label: 'Create Workshop', icon: Icons.plus, onClick: () => setShowCreateModal(true) },
    { divider: true, label: 'Events' },
    { id: 'events', label: 'Browse Events', icon: Icons.calendar, onClick: () => setActiveTab('events') },
    { id: 'search', label: 'Search', icon: Icons.search, onClick: () => setActiveTab('search') },
    { id: 'registrations', label: 'My Registrations', icon: Icons.ticket, onClick: () => setActiveTab('registrations'), badge: registrations.length || null },
    { id: 'favorites', label: 'Favorites', icon: Icons.heart, onClick: () => setActiveTab('favorites'), badge: favorites.length || null },
    { divider: true, label: 'Sports' },
    { id: 'courts', label: 'Court Booking', icon: Icons.court, onClick: () => setActiveTab('courts') },
    { divider: true, label: 'More' },
    { id: 'wallet', label: 'Wallet', icon: Icons.wallet, onClick: () => setActiveTab('wallet') },
    { id: 'loyalty', label: 'Loyalty Rewards', icon: Icons.star, onClick: () => setActiveTab('loyalty') },
    { id: 'polls', label: 'Vendor Polls', icon: Icons.vote, onClick: () => setActiveTab('polls'), badge: polls.length || null },
    { id: 'notifications', label: 'Notifications', icon: Icons.bell, onClick: () => setActiveTab('notifications'), badge: unreadCount || null },
  ];

  return (
    <DashboardLayout 
      menuItems={menuItems}
      title={activeTab === 'home' ? `Welcome, Prof. ${userData?.lastName || userData?.firstName || 'Professor'}!` : undefined}
      subtitle={activeTab === 'home' ? "Manage your workshops and events" : undefined}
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
                  <span className="stat-icon-new"><Icon name="workshop" size={24} /></span>
                  <div className="stat-info">
                    <span className="stat-number">{myWorkshops.length}</span>
                    <span className="stat-label-new">My Workshops</span>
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
                  <span className="stat-icon-new"><Icon name="bell" size={24} /></span>
                  <div className="stat-info">
                    <span className="stat-number">{unreadCount}</span>
                    <span className="stat-label-new">Notifications</span>
                  </div>
                </div>
              </div>

              <section className="section-new">
                <div className="section-header-new">
                  <h2><Icon name="workshop" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />My Workshops</h2>
                  <button className="btn-link" onClick={() => setShowCreateModal(true)}>Create New →</button>
                </div>
                {myWorkshops.length > 0 ? (
                  <div className="events-grid-new">
                    {myWorkshops.slice(0, 6).map((workshop, index) => renderWorkshopCard(workshop, index))}
                  </div>
                ) : (
                  <div className="empty-state-new">
                    <Icon name="workshop" size={48} />
                    <p>No workshops yet. Create your first one!</p>
                    <button className="btn-primary" onClick={() => setShowCreateModal(true)}>
                      Create Workshop
                    </button>
                  </div>
                )}
              </section>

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
            </div>
          )}

          {/* MY WORKSHOPS */}
          {activeTab === 'my-workshops' && (
            <div className="workshops-page">
              <div className="section-header-new">
                <h2 className="page-title-new"><Icon name="workshop" size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />My Workshops</h2>
                <button className="btn-primary" onClick={() => setShowCreateModal(true)}>
                  <Icon name="plus" size={16} style={{ marginRight: 6 }} />
                  Create New
                </button>
              </div>
              {myWorkshops.length > 0 ? (
                <div className="events-grid-new">
                  {myWorkshops.map((workshop, index) => renderWorkshopCard(workshop, index))}
                </div>
              ) : (
                <div className="empty-state-new full">
                  <Icon name="workshop" size={48} />
                  <h3>No Workshops Yet</h3>
                  <p>Create your first workshop to get started!</p>
                  <button className="btn-primary" onClick={() => setShowCreateModal(true)}>
                    Create Workshop
                  </button>
                </div>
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

      {/* EDIT WORKSHOP MODAL */}
      <Modal
        isOpen={showEditModal}
        onClose={() => {
          setShowEditModal(false);
          setEditingWorkshop(null);
          setEditMessage({ type: '', text: '' });
        }}
        title={editingWorkshop?.status === 'needs_revision' ? 'Edit Workshop - Revision Required' : 'Edit Workshop'}
        size="md"
        className="create-workshop-modal"
      >
        {editingWorkshop?.status === 'needs_revision' && editingWorkshop?.revisionNotes && (
          <div className="revision-alert" style={{
            background: '#FEF3C7',
            border: '1px solid #F59E0B',
            borderRadius: '8px',
            padding: '12px',
            marginBottom: '1rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
              <Icon name="warning" size={20} style={{ color: '#F59E0B', flexShrink: 0, marginTop: '2px' }} />
              <div style={{ flex: 1 }}>
                <strong style={{ color: '#92400E', display: 'block', marginBottom: '4px' }}>
                  Events Office Feedback:
                </strong>
                <p style={{ color: '#78350F', margin: 0, fontSize: '0.875rem' }}>
                  {editingWorkshop.revisionNotes}
                </p>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleEditWorkshop} className="create-workshop-form">
          {editMessage.text && (
            <div className={`modal-message-new ${editMessage.type}`} style={{ marginBottom: '1rem' }}>
              {editMessage.text}
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Workshop Name *</label>
            <input
              type="text"
              className="form-input"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Enter workshop name"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Description *</label>
            <textarea
              className="form-textarea"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Describe your workshop..."
              rows={4}
              required
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Start Date & Time *</label>
              <input
                type="datetime-local"
                className="form-input"
                value={formData.startDate}
                onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">End Date & Time *</label>
              <input
                type="datetime-local"
                className="form-input"
                value={formData.endDate}
                onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Registration Deadline *</label>
            <input
              type="datetime-local"
              className="form-input"
              value={formData.registrationDeadline}
              onChange={(e) => setFormData({ ...formData, registrationDeadline: e.target.value })}
              required
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Location *</label>
              <select 
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                className="form-input"
                required
              >
                <option value="">Select Location</option>
                <option value="GUC Cairo">GUC Cairo</option>
                <option value="GUC Berlin">GUC Berlin</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Faculty *</label>
              <select 
                value={formData.faculty}
                onChange={(e) => setFormData({ ...formData, faculty: e.target.value })}
                className="form-input"
                required
              >
                <option value="">Select Faculty</option>
                <option value="Engineering">Engineering</option>
                <option value="Business">Business</option>
                <option value="Arts">Arts</option>
                <option value="Science">Science</option>
                <option value="Pharmacy">Pharmacy</option>
                <option value="Law">Law</option>
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Capacity *</label>
              <input
                type="number"
                className="form-input"
                value={formData.capacity}
                onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
                placeholder="Max participants"
                min="1"
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Price (EGP)</label>
              <input
                type="number"
                className="form-input"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                placeholder="0 for free"
                min="0"
                step="0.01"
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Agenda *</label>
            <textarea
              className="form-textarea"
              value={formData.agenda}
              onChange={(e) => setFormData({ ...formData, agenda: e.target.value })}
              placeholder="Workshop agenda and topics (one per line or comma-separated)"
              rows={4}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Professors (comma-separated emails)</label>
            <input
              type="text"
              className="form-input"
              value={formData.professors}
              onChange={(e) => setFormData({ ...formData, professors: e.target.value })}
              placeholder="email1@example.com, email2@example.com (leave empty to use your email)"
            />
            <small className="form-hint">If empty, your email will be used automatically</small>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Required Budget (EGP) *</label>
              <input
                type="number"
                className="form-input"
                value={formData.requiredBudget}
                onChange={(e) => setFormData({ ...formData, requiredBudget: e.target.value })}
                placeholder="Budget amount"
                min="0"
                step="0.01"
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Funding Source *</label>
              <select 
                value={formData.fundingSource}
                onChange={(e) => setFormData({ ...formData, fundingSource: e.target.value })}
                className="form-input"
                required
              >
                <option value="">Select Funding Source</option>
                <option value="GUC">GUC</option>
                <option value="external">External</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Extra Resources (optional)</label>
            <textarea
              className="form-textarea"
              value={formData.extraResources}
              onChange={(e) => setFormData({ ...formData, extraResources: e.target.value })}
              placeholder="Any additional resources or requirements..."
              rows={3}
            />
          </div>

          <div className="modal-footer-new">
            <button 
              type="button"
              className="btn-secondary" 
              onClick={() => {
                setShowEditModal(false);
                setEditingWorkshop(null);
                setEditMessage({ type: '', text: '' });
              }}
            >
              Cancel
            </button>
            <button 
              type="submit" 
              className="btn-primary"
              disabled={editing}
            >
              {editing ? 'Updating...' : (editingWorkshop?.status === 'needs_revision' ? 'Save & Resubmit' : 'Update Workshop')}
            </button>
          </div>
        </form>
      </Modal>

      {/* CREATE WORKSHOP MODAL */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => {
          setShowCreateModal(false);
          setCreateMessage({ type: '', text: '' });
          setFormData({
            name: '',
            description: '',
            location: '',
            startDate: '',
            endDate: '',
            capacity: '',
            price: '',
            registrationDeadline: '',
            faculty: '',
            agenda: '',
            requiredBudget: '',
            fundingSource: '',
            professors: '',
            extraResources: ''
          });
        }}
        title="Create New Workshop"
        size="md"
        className="create-workshop-modal"
      >
        <form onSubmit={handleCreateWorkshop} className="create-workshop-form">
          {createMessage.text && (
            <div className={`modal-message-new ${createMessage.type}`} style={{ marginBottom: '1rem' }}>
              {createMessage.text}
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Workshop Name *</label>
            <input
              type="text"
              className="form-input"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Enter workshop name"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Description *</label>
            <textarea
              className="form-textarea"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Describe your workshop..."
              rows={4}
              required
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Start Date & Time *</label>
              <input
                type="datetime-local"
                className="form-input"
                value={formData.startDate}
                onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">End Date & Time *</label>
              <input
                type="datetime-local"
                className="form-input"
                value={formData.endDate}
                onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Registration Deadline *</label>
            <input
              type="datetime-local"
              className="form-input"
              value={formData.registrationDeadline}
              onChange={(e) => setFormData({ ...formData, registrationDeadline: e.target.value })}
              required
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Location *</label>
              <select 
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                className="form-input"
                required
              >
                <option value="">Select Location</option>
                <option value="GUC Cairo">GUC Cairo</option>
                <option value="GUC Berlin">GUC Berlin</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Faculty *</label>
              <select 
                value={formData.faculty}
                onChange={(e) => setFormData({ ...formData, faculty: e.target.value })}
                className="form-input"
                required
              >
                <option value="">Select Faculty</option>
                <option value="Engineering">Engineering</option>
                <option value="Business">Business</option>
                <option value="Arts">Arts</option>
                <option value="Science">Science</option>
                <option value="Pharmacy">Pharmacy</option>
                <option value="Law">Law</option>
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Capacity *</label>
              <input
                type="number"
                className="form-input"
                value={formData.capacity}
                onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
                placeholder="Max participants"
                min="1"
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Price (EGP)</label>
              <input
                type="number"
                className="form-input"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                placeholder="0 for free"
                min="0"
                step="0.01"
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Agenda *</label>
            <textarea
              className="form-textarea"
              value={formData.agenda}
              onChange={(e) => setFormData({ ...formData, agenda: e.target.value })}
              placeholder="Workshop agenda and topics (one per line or comma-separated)"
              rows={4}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Professors (comma-separated emails)</label>
            <input
              type="text"
              className="form-input"
              value={formData.professors}
              onChange={(e) => setFormData({ ...formData, professors: e.target.value })}
              placeholder="email1@example.com, email2@example.com (leave empty to use your email)"
            />
            <small className="form-hint">If empty, your email will be used automatically</small>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Required Budget (EGP) *</label>
              <input
                type="number"
                className="form-input"
                value={formData.requiredBudget}
                onChange={(e) => setFormData({ ...formData, requiredBudget: e.target.value })}
                placeholder="Budget amount"
                min="0"
                step="0.01"
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Funding Source *</label>
              <select 
                value={formData.fundingSource}
                onChange={(e) => setFormData({ ...formData, fundingSource: e.target.value })}
                className="form-input"
                required
              >
                <option value="">Select Funding Source</option>
                <option value="GUC">GUC</option>
                <option value="external">External</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Extra Resources (optional)</label>
            <textarea
              className="form-textarea"
              value={formData.extraResources}
              onChange={(e) => setFormData({ ...formData, extraResources: e.target.value })}
              placeholder="Any additional resources or requirements..."
              rows={3}
            />
          </div>

          <div className="modal-footer-new">
            <button 
              type="button"
              className="btn-secondary" 
              onClick={() => {
                setShowCreateModal(false);
                setCreateMessage({ type: '', text: '' });
              }}
            >
              Cancel
            </button>
            <button 
              type="submit" 
              className="btn-primary"
              disabled={creating}
            >
              {creating ? 'Creating...' : 'Create Workshop'}
            </button>
          </div>
        </form>
      </Modal>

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

      {/* Registration Form Modal */}
      <Modal 
        isOpen={showRegistrationForm} 
        onClose={() => { setShowRegistrationForm(false); setRegEvent(null); setRegFormError(''); }} 
        title={`Register for ${regEvent?.name || 'Event'}`}
        description="Please fill in your details to complete the registration"
      >
        <form onSubmit={submitRegistration} style={{ display: "grid", gap: 16 }}>
          <div style={{ display: "grid", gap: 8 }}>
            <label style={{ fontSize: 14, fontWeight: "600", color: "#374151" }}>Full name</label>
            <input
              value={regForm.fullName}
              onChange={(e) => setRegForm(f => ({ ...f, fullName: e.target.value }))}
              required
              placeholder="Enter your full name"
              style={{ 
                padding: "12px 16px", 
                borderRadius: 10, 
                border: "1px solid #D1D5DB",
                background: "#fff",
                fontSize: "14px",
                transition: "all 0.2s"
              }}
              onFocus={(e) => e.target.style.borderColor = "#667eea"}
              onBlur={(e) => e.target.style.borderColor = "#D1D5DB"}
            />
          </div>
          <div style={{ display: "grid", gap: 8 }}>
            <label style={{ fontSize: 14, fontWeight: "600", color: "#374151" }}>Email</label>
            <input
              type="email"
              value={regForm.email}
              onChange={(e) => setRegForm(f => ({ ...f, email: e.target.value }))}
              required
              placeholder="Enter your email"
              style={{ 
                padding: "12px 16px", 
                borderRadius: 10, 
                border: "1px solid #D1D5DB",
                background: "#fff",
                fontSize: "14px"
              }}
              onFocus={(e) => e.target.style.borderColor = "#667eea"}
              onBlur={(e) => e.target.style.borderColor = "#D1D5DB"}
            />
          </div>
          <div style={{ display: "grid", gap: 8 }}>
            <label style={{ fontSize: 14, fontWeight: "600", color: "#374151" }}>Student/Staff ID</label>
            <input
              value={regForm.schoolId}
              onChange={(e) => setRegForm(f => ({ ...f, schoolId: e.target.value }))}
              required
              placeholder="Enter your student/staff ID"
              style={{ 
                padding: "12px 16px", 
                borderRadius: 10, 
                border: "1px solid #D1D5DB",
                background: "#fff",
                fontSize: "14px"
              }}
              onFocus={(e) => e.target.style.borderColor = "#667eea"}
              onBlur={(e) => e.target.style.borderColor = "#D1D5DB"}
            />
          </div>

          {regFormError && (
            <div style={{ 
              background: "#FEF2F2",
              border: "1px solid #FECACA",
              color: "#DC2626", 
              padding: 12, 
              borderRadius: 8,
              fontSize: 14
            }}>
              {regFormError}
            </div>
          )}

          <div style={{ display: "flex", gap: 12, justifyContent: "flex-end", marginTop: 8 }}>
            <button
              type="button"
              onClick={() => { setShowRegistrationForm(false); setRegEvent(null); setRegFormError(''); }}
              disabled={registering}
              style={{ 
                padding: "12px 20px", 
                borderRadius: 10, 
                border: "1px solid #D1D5DB",
                background: "#fff",
                color: "#374151",
                fontWeight: "600",
                fontSize: "14px",
                cursor: registering ? "not-allowed" : "pointer",
                transition: "all 0.2s"
              }}
              onMouseEnter={(e) => !registering && (e.target.style.background = "#F9FAFB")}
              onMouseLeave={(e) => !registering && (e.target.style.background = "#fff")}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={registering}
              style={{ 
                padding: "12px 20px", 
                borderRadius: 10, 
                border: "none",
                background: registering ? "#9ca3af" : "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                color: "#fff",
                fontWeight: "600",
                fontSize: "14px",
                cursor: registering ? "not-allowed" : "pointer",
                transition: "all 0.2s"
              }}
            >
              {registering ? 'Registering...' : regEvent?.price > 0 ? `Confirm & Pay (EGP ${regEvent.price})` : 'Confirm Registration'}
            </button>
          </div>
        </form>
      </Modal>

      {/* PAYMENT MODAL */}
      <PaymentModal
        open={showPaymentModal}
        onClose={() => { 
          setShowPaymentModal(false); 
          setPendingRegistration(null);
          setPaymentAmount(0);
          setPaymentEventName('');
        }}
        registration={pendingRegistration}
        amount={paymentAmount || selectedEvent?.price || 0}
        eventName={paymentEventName || selectedEvent?.name || ''}
        onPaymentSuccess={async () => {
          setShowPaymentModal(false);
          setPendingRegistration(null);
          setPaymentAmount(0);
          setPaymentEventName('');
          const regsRes = await registrationAPI.mine().catch(() => ({ registrations: [] }));
          setRegistrations(regsRes?.registrations || []);
          setWalletRefresh(prev => prev + 1);
          setMessage({ type: 'success', text: 'Payment successful! 🎉' });
          setTimeout(() => setMessage({ type: '', text: '' }), 3000);
        }}
      />
    </DashboardLayout>
  );
};

export default ProfessorDashboard;
