const API_BASE = 'http://localhost:4000/api';

// Helper function to handle responses
const handleResponse = async (response) => {
  const contentType = response.headers.get('content-type');
  
  if (!contentType || !contentType.includes('application/json')) {
    const text = await response.text();
    console.error('Non-JSON response:', text.substring(0, 200));
    throw new Error(`Server returned non-JSON response: ${response.status} ${response.statusText}`);
  }
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || `HTTP error! status: ${response.status}`);
  }
  
  return response.json();
};

export const authAPI = {
  login: async (credentials) => {
    const response = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(credentials),
    });
    
    return handleResponse(response);
  },

  signup: async (userData) => {
    const response = await fetch(`${API_BASE}/auth/signup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(userData),
    });
    
    return handleResponse(response);
  },

  logout: async (sessionId) => {
    const response = await fetch(`${API_BASE}/auth/logout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ sessionId }),
    });
    
    return handleResponse(response);
  }
};

// Event-related API functions (TEMPORARY - using placeholder routes)
export const eventAPI = {
  // Bazaar operations
  createBazaar: async (bazaarData) => {
    const sessionId = localStorage.getItem('sessionId');
    console.log('Creating bazaar with:', { ...bazaarData, sessionId: '***' });
    
    const response = await fetch(`${API_BASE}/events/bazaars/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ...bazaarData, sessionId }),
    });
    
    return handleResponse(response);
  },

  editBazaar: async (bazaarData) => {
    const sessionId = localStorage.getItem('sessionId');
    const response = await fetch(`${API_BASE}/events/bazaars/edit`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ...bazaarData, sessionId }),
    });
    
    return handleResponse(response);
  },

  getBazaars: async () => {
    const sessionId = localStorage.getItem('sessionId');
    const response = await fetch(`${API_BASE}/events/bazaars`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Session-ID': sessionId,
      },
    });
    
    return handleResponse(response);
  },

  // Trip operations
  createTrip: async (tripData) => {
    const sessionId = localStorage.getItem('sessionId');
    const response = await fetch(`${API_BASE}/events/trips/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ...tripData, sessionId }),
    });
    
    return handleResponse(response);
  },

  editTrip: async (tripData) => {
    const sessionId = localStorage.getItem('sessionId');
    const response = await fetch(`${API_BASE}/events/trips/edit`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ...tripData, sessionId }),
    });
    
    return handleResponse(response);
  },

  getTrips: async () => {
    const sessionId = localStorage.getItem('sessionId');
    const response = await fetch(`${API_BASE}/events/trips`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Session-ID': sessionId,
      },
    });
    
    return handleResponse(response);
  },
};