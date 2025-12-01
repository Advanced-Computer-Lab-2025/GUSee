const API_BASE = 'http://localhost:4000/api';


// Enhanced helper function to handle responses
const handleResponse = async (response) => {
  console.log('🔧 Response status:', response.status, response.statusText);
  
  // Read response as text first (we can only read once)
  const text = await response.text();
  const contentType = response.headers.get('content-type') || '';
  const isJSON = contentType.includes('application/json');
  
  if (!isJSON) {
    console.error('❌ Non-JSON response received:');
    console.error('   Content-Type:', contentType);
    console.error('   Status:', response.status, response.statusText);
    console.error('   Body preview:', text.substring(0, 500));
    
    // Try to extract error message from HTML if possible
    // Look for error messages in <pre> tags or <title> tags
    const preMatch = text.match(/<pre>([^<]+)<\/pre>/i);
    const titleMatch = text.match(/<title>(.*?)<\/title>/i);
    const h1Match = text.match(/<h1>(.*?)<\/h1>/i);
    
    let errorMsg = `Server returned non-JSON response: ${response.status} ${response.statusText}`;
    
    if (preMatch) {
      // Extract the actual error message from the <pre> tag
      const preContent = preMatch[1];
      // Look for "Error: ..." pattern
      const errorMatch = preContent.match(/Error:\s*(.+?)(?:\n|$)/i);
      if (errorMatch) {
        errorMsg = errorMatch[1].trim();
      } else {
        errorMsg = preContent.trim();
      }
    } else if (titleMatch) {
      errorMsg = titleMatch[1];
    } else if (h1Match) {
      errorMsg = h1Match[1];
    }
    
    console.error('❌ Extracted error message from HTML:', errorMsg);
    throw new Error(errorMsg);
  }
  
  // Parse JSON
  let data;
  try {
    data = JSON.parse(text);
  } catch (parseError) {
    console.error('❌ Failed to parse JSON response:', parseError);
    console.error('   Response text:', text.substring(0, 500));
    throw new Error(`Invalid JSON response: ${response.status} ${response.statusText}`);
  }
  
  if (!response.ok) {
    console.error('❌ API Error Response:', data);
    console.error('❌ Response status:', response.status, response.statusText);
    
    // Extract error message from various possible formats
    let errorMessage = `HTTP error! status: ${response.status}`;
    if (data) {
      if (data.message) {
        errorMessage = data.message;
      } else if (data.error) {
        errorMessage = typeof data.error === 'string' ? data.error : JSON.stringify(data.error);
      } else if (data.error?.message) {
        errorMessage = data.error.message;
      } else if (typeof data === 'string') {
        errorMessage = data;
      } else if (data.toString && data.toString() !== '[object Object]') {
        errorMessage = data.toString();
      }
    }
    
    const error = new Error(errorMessage);
    error.status = response.status;
    error.data = data;
    throw error;
  }
  
  console.log('✅ API Success:', data);
  return data;
};

// Get session ID - with fallback for testing
const getSessionId = () => {
  const sessionId = localStorage.getItem('sessionId');
  console.log('🔑 Session ID:', sessionId || 'No session ID found');
  return sessionId;
};

export const authAPI = {
  login: async (credentials) => {
    const response = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
      credentials: 'include',
    });
    
    return handleResponse(response);
  },
  
  signup: async (userData) => {
    const response = await fetch(`${API_BASE}/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData),
      credentials: 'include',
    });
    
    return handleResponse(response);
  },

  verifyEmail: async (token) => {
    const response = await fetch(`${API_BASE}/verification/verify-email?token=${encodeURIComponent(token)}`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    });
    
    return handleResponse(response);
  },

  getCurrentUser: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/auth/me`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },
};

export const adminAPI = {
  createAdminAccount: async (accountData) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/auth/create-admin-account`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify(accountData),
    });
    
    return handleResponse(response);
  },

  getPendingRegistrationRequests: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/auth/registration-requests`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },

  approveRegistrationRequest: async (requestId, assignedRole) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/auth/registration-requests/${requestId}/approve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify({ assignedRole }),
    });
    
    return handleResponse(response);
  },

  rejectRegistrationRequest: async (requestId, rejectionReason) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/auth/registration-requests/${requestId}/reject`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify({ rejectionReason }),
    });
    
    return handleResponse(response);
  },

  getAllUsers: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/auth/users`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },

  updateUserStatus: async (userId, status) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/auth/users/${userId}/status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify({ status }),
    });
    
    return handleResponse(response);
  },

  deleteAdminAccount: async (userId) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/auth/users/${userId}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },
};

export const bazaarAPI = {
  createBazaar: async (bazaarData) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/events/bazaars/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify(bazaarData),
    });
    
    return handleResponse(response);
  },

  createTrip: async (tripData) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/events/trips/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify(tripData),
    });
    
    return handleResponse(response);
  },

  createConference: async (conferenceData) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/events/conferences/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify(conferenceData),
    });
    
    return handleResponse(response);
  },

  getUpcomingBazaars: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/events/bazaars/upcoming`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },

  updateBazaar: async (bazaarId, bazaarData) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/events/bazaars/${bazaarId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify(bazaarData),
    });
    
    return handleResponse(response);
  },

  deleteBazaar: async (bazaarId) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/events/bazaars/${bazaarId}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },

  updateTrip: async (tripId, tripData) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/events/trips/${tripId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify(tripData),
    });
    
    return handleResponse(response);
  },

  updateConference: async (conferenceId, conferenceData) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/events/conferences/${conferenceId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify(conferenceData),
    });
    
    return handleResponse(response);
  },

  deleteTrip: async (tripId) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/events/trips/${tripId}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },

  deleteConference: async (conferenceId) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/events/conferences/${conferenceId}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },
};

export const gymSessionAPI = {
  createGymSession: async (gymSessionData) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/gym-sessions/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify(gymSessionData),
    });
    
    return handleResponse(response);
  },

  getAllGymSessions: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/gym-sessions/all`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },

  updateGymSession: async (gymSessionId, gymSessionData) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/gym-sessions/${gymSessionId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify(gymSessionData),
    });
    
    return handleResponse(response);
  },

  deleteGymSession: async (gymSessionId) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/gym-sessions/${gymSessionId}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },

  getGymSchedule: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/gym-sessions/schedule`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },
};

export const courtAPI = {
  getAllCourts: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/courts/all`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },

  bookCourt: async (bookingData) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/courts/book`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify(bookingData),
    });
    
    return handleResponse(response);
  },
};

export const bazaarApplicationAPI = {
  applyToBazaar: async (bazaarId, applicationData) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/applications/bazaars/${bazaarId}/apply`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify(applicationData),
    });
    
    return handleResponse(response);
  },

  getMyApplications: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/applications/my-applications`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },

  getPendingApplications: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/applications/pending`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },

  approveApplication: async (applicationId) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/applications/${applicationId}/approve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },

  rejectApplication: async (applicationId, rejectionReason) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/applications/${applicationId}/reject`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify({ rejectionReason }),
    });
    
    return handleResponse(response);
  },
  getAllApplications: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/applications/all`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },

  cancelApplication: async (applicationId) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/applications/${applicationId}/cancel`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },
};

export const boothApplicationAPI = {
  applyForBooth: async (applicationData) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/booth-applications/apply`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify(applicationData),
    });
    
    return handleResponse(response);
  },

  getMyBoothApplications: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/booth-applications/my-applications`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },
  getAllApplications: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/booth-applications/all`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },
  approveApplication: async (applicationId) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/booth-applications/${applicationId}/approve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },
  rejectApplication: async (applicationId, rejectionReason) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/booth-applications/${applicationId}/reject`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify({ rejectionReason }),
    });
    
    return handleResponse(response);
  },
};

export const vendorParticipationAPI = {
  getMyUpcomingParticipations: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/vendor-participations/upcoming`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },

  getMyRequests: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/vendor-participations/requests`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },

  getAllMyApplications: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/vendor-participations/all-applications`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },

  cancelApplication: async (applicationId, applicationType) => {
    const sessionId = getSessionId();
    // Use the appropriate API based on application type
    const endpoint = applicationType === 'booth' 
      ? `${API_BASE}/booth-applications/cancel/${applicationId}`
      : `${API_BASE}/applications/cancel/${applicationId}`;
    
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },
};

export const workshopAPI = {
  createWorkshop: async (workshopData) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/workshops/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify(workshopData),
    });
    
    return handleResponse(response);
  },

  getPendingWorkshops: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/workshops/pending`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },

  approveWorkshop: async (workshopId) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/workshops/${workshopId}/approve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },

  rejectWorkshop: async (workshopId, rejectionReason = '') => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/workshops/${workshopId}/reject`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify({ rejectionReason }),
    });
    
    return handleResponse(response);
  },

  requestEdits: async (workshopId, editRequestReason = '') => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/workshops/${workshopId}/request-edits`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify({ editRequestReason }),
    });
    
    return handleResponse(response);
  },


  deleteWorkshop: async (workshopId) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/workshops/${workshopId}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },

  getMyWorkshops: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/workshops/my-workshops`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },

  updateWorkshop: async (workshopId, workshopData) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/workshops/${workshopId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify(workshopData),
    });
    
    return handleResponse(response);
  },
};

export const eventAPI = {
  getAllEvents: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/events/all`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },
};

export const registrationAPI = {
  getEventDetails: async (eventType, eventId) => {
    const sessionId = getSessionId();
    // Fetch from the events/all endpoint and find the specific event
    const response = await fetch(`${API_BASE}/events/all`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    const data = await handleResponse(response);
    const event = data.events.find(e => e.id === eventId && e.type === eventType);
    
    if (!event) {
      throw new Error('Event not found');
    }
    
    return { event };
  },

  registerForEvent: async (eventType, eventId, registrationData) => {
    const sessionId = getSessionId();
    let endpoint;
    if (eventType === 'workshop') {
      endpoint = `${API_BASE}/registrations/workshops/${eventId}/register`;
    } else if (eventType === 'trip') {
      endpoint = `${API_BASE}/registrations/trips/${eventId}/register`;
    } else if (eventType === 'gymSession') {
      endpoint = `${API_BASE}/registrations/gym-sessions/${eventId}/register`;
    } else {
      throw new Error(`Unsupported event type: ${eventType}`);
    }
    
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify(registrationData),
    });
    
    return handleResponse(response);
  },

  getMyRegistrations: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/registrations/my-registrations`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },

  cancelRegistration: async (registrationId) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/registrations/cancel/${registrationId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },
};

export const ratingAPI = {
  getEventRatings: async (eventType, eventId) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/ratings/events/${eventType}/${eventId}/ratings`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },

  getUserRating: async (eventType, eventId) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/ratings/events/${eventType}/${eventId}/my-rating`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },

  checkRatingEligibility: async (eventType, eventId) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/ratings/events/${eventType}/${eventId}/can-rate`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },

  submitRating: async (eventType, eventId, ratingData) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/ratings/events/${eventType}/${eventId}/rate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify(ratingData),
    });
    
    return handleResponse(response);
  },
};

export const favoriteAPI = {
  addToFavorites: async (eventId, eventType) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/favorites/add`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify({ eventId, eventType }),
    });
    
    return handleResponse(response);
  },

  removeFromFavorites: async (eventId, eventType) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/favorites/remove`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify({ eventId, eventType }),
    });
    
    return handleResponse(response);
  },

  getFavorites: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/favorites/list`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },

  checkFavorite: async (eventId, eventType) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/favorites/check/${eventType}/${eventId}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },
};

export const paymentAPI = {
  createStripePaymentIntent: async (registrationId) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/payments/stripe/create-intent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify({ registrationId }),
    });
    
    return handleResponse(response);
  },

  confirmStripePayment: async (paymentId, paymentIntentId) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/payments/stripe/confirm`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify({ paymentId, paymentIntentId }),
    });
    
    return handleResponse(response);
  },

  payWithWallet: async (registrationId) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/payments/wallet`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify({ registrationId }),
    });
    
    return handleResponse(response);
  },

  getPaymentStatus: async (registrationId) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/payments/status/${registrationId}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },

  getWalletInfo: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/payments/wallet/info`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },

  createWalletTopUpIntent: async (amount) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/payments/wallet/topup/create-intent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify({ amount }),
    });
    
    return handleResponse(response);
  },

  confirmWalletTopUp: async (paymentId, paymentIntentId) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/payments/wallet/topup/confirm`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify({ paymentId, paymentIntentId }),
    });
    
    return handleResponse(response);
  },
};

export const vendorPaymentAPI = {
  createStripePaymentIntent: async (applicationId, applicationType = 'bazaar') => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/vendor-payments/stripe/create-payment-intent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify({ applicationId, applicationType }),
    });
    
    return handleResponse(response);
  },

  confirmStripePayment: async (paymentId, paymentIntentId) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/vendor-payments/stripe/confirm-payment/${paymentId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify({ paymentIntentId }),
    });
    
    return handleResponse(response);
  },

  payWithWallet: async (applicationId, applicationType = 'bazaar') => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/vendor-payments/wallet/pay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify({ applicationId, applicationType }),
    });
    
    return handleResponse(response);
  },

  getWalletInfo: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/vendor-payments/wallet/info`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },

  createWalletTopUpIntent: async (amount) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/vendor-payments/wallet/topup/create-intent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify({ amount }),
    });
    
    return handleResponse(response);
  },

  confirmWalletTopUp: async (paymentId, paymentIntentId) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/vendor-payments/wallet/topup/confirm`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
      body: JSON.stringify({ paymentId, paymentIntentId }),
    });
    
    return handleResponse(response);
  },

  getPaymentStatus: async (applicationId, applicationType = 'bazaar') => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/vendor-payments/status/${applicationId}?applicationType=${applicationType}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || ''
      },
      credentials: 'include',
    });
    
    return handleResponse(response);
  },
};