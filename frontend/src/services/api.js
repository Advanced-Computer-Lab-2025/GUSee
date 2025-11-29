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

// Event-related API functions WITH session-id
export const eventAPI = {
  // Bazaar operations
  // Unified event filtering with advanced options
// Unified event filtering with advanced options
filterEvents: async (filters = {}) => {
  console.log('🔄 Filtering events with:', filters);
  
  const sessionId = getSessionId();
  
  try {
    // Build query parameters
    const params = new URLSearchParams();
    
    if (filters.search) params.append('search', filters.search);
    if (filters.type && filters.type !== 'all') params.append('type', filters.type);
    if (filters.location) params.append('location', filters.location);
    if (filters.professor) params.append('professor', filters.professor);
    if (filters.dateFrom) params.append('dateFrom', filters.dateFrom);
    if (filters.dateTo) params.append('dateTo', filters.dateTo);
    if (filters.sortBy) params.append('sortBy', filters.sortBy);
    if (filters.sortOrder) params.append('sortOrder', filters.sortOrder);

    const url = `${API_BASE}/events/filter?${params.toString()}`;
    console.log('📡 Making request to:', url);
    
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session'
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ Filter request failed:', errorText);
      throw new Error(`Failed to filter events: ${response.status}`);
    }

    const result = await response.json();
    console.log('✅ Filter response received:', { 
      success: result.success, 
      eventCount: result.events?.length,
      total: result.total 
    });
    return result;
  } catch (error) {
    console.error('❌ Network error filtering events:', error);
    throw error;
  }
},

// In your eventAPI object, add this function:
getEventReviews: async (eventType, eventId) => {
  console.log('🔄 Fetching event reviews:', eventType, eventId);
  
  const sessionId = getSessionId();
  
  try {
    // Use secure endpoint for authenticated users
    const response = await fetch(`${API_BASE}/secure/events/${eventType}/${eventId}/reviews`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || '',
        'Authorization': `Session ${sessionId || ''}`
      },
      credentials: 'include'
    });

    return handleResponse(response);
  } catch (error) {
    console.error('❌ Network error fetching event reviews:', error);
    throw error;
  }
},
  attendanceReport: async (options = {}) => {
    console.log('🔄 Fetching attendance report...', options);

    const sessionId = getSessionId();
    const params = new URLSearchParams();

    if (options.kind && options.kind !== 'all') {
      params.append('kind', options.kind);
    }
    if (options.includeDeleted) {
      params.append('includeDeleted', 'true');
    }
    if (options.search && options.search.trim() !== '') {
      params.append('search', options.search.trim());
    }
    if (options.dateFrom) {
      params.append('dateFrom', options.dateFrom);
    }
    if (options.dateTo) {
      params.append('dateTo', options.dateTo);
    }

    const query = params.toString();
    const url = `${API_BASE}/events/reports/attendance${query ? `?${query}` : ''}`;

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session'
        }
      });

      return handleResponse(response);
    } catch (error) {
      console.error('❌ Network error fetching attendance report:', error);
      throw error;
    }
  },
  salesReport: async (options = {}) => {
    console.log('💰 [API] Fetching sales report with options:', options);

    const sessionId = getSessionId();
    const params = new URLSearchParams();

    // ALWAYS include these parameters if they exist
    if (options.kind && options.kind !== 'all') {
      params.append('kind', options.kind);
    }
    if (options.search && options.search.trim() !== '') {
      params.append('search', options.search.trim());
    }
    if (options.dateFrom) {
      params.append('dateFrom', options.dateFrom);
    }
    if (options.dateTo) {
      params.append('dateTo', options.dateTo);
    }
    // CRITICAL FIX: Always include sortByRevenue if provided
    if (options.sortByRevenue) {
      params.append('sortByRevenue', options.sortByRevenue);
    }

    const query = params.toString();
    const url = `${API_BASE}/events/reports/sales${query ? `?${query}` : ''}`; // For eventAPI
    // OR for adminAPI: const url = `${API_BASE}/admin/reports/sales${query ? `?${query}` : ''}`;
    
    console.log('🔍 [API] Final URL:', url);

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session'
        },
      });

      const result = await handleResponse(response);
      console.log('✅ [API] Sales report fetched successfully');
      return result;
    } catch (error) {
      console.error('❌ [API] Network error fetching sales report:', error);
      throw error;
    }
  },
  createBazaar: async (bazaarData) => {
    console.log('🔄 Creating bazaar:', bazaarData);
    
    const sessionId = getSessionId();
    
    try {
      const response = await fetch(`${API_BASE}/events/bazaars/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session' // Fallback for testing
        },
        body: JSON.stringify(bazaarData),
      });

      console.log('🔧 Bazaar creation response status:', response.status);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ Bazaar creation failed:', errorText);
        throw new Error(`Failed to create bazaar: ${response.status} ${response.statusText}`);
      }

      const result = await response.json();
      console.log('✅ Bazaar created successfully:', result);
      return result;
    } catch (error) {
      console.error('❌ Network error creating bazaar:', error);
      throw error;
    }
  },

  editBazaar: async (bazaarId, bazaarData) => {
    console.log('🔄 Editing bazaar:', bazaarId, bazaarData);
    
    const sessionId = getSessionId();
    
    try {
      const response = await fetch(`${API_BASE}/events/bazaars/${bazaarId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session'
        },
        body: JSON.stringify(bazaarData),
      });

      console.log('🔧 Bazaar edit response status:', response.status);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ Bazaar edit failed:', errorText);
        throw new Error(`Failed to edit bazaar: ${response.status}`);
      }

      const result = await response.json();
      console.log('✅ Bazaar edited successfully:', result);
      return result;
    } catch (error) {
      console.error('❌ Network error editing bazaar:', error);
      throw error;
    }
  },

  getBazaars: async () => {
    console.log('🔄 Fetching bazaars...');
    
    const sessionId = getSessionId();
    
    try {
      const response = await fetch(`${API_BASE}/events/bazaars`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session'
        },
      });

      console.log('🔧 Bazaar fetch response status:', response.status);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch bazaars: ${response.status}`);
      }

      const result = await response.json();
      console.log('✅ Bazaars fetched successfully. Count:', result.bazaars?.length);
      return result;
    } catch (error) {
      console.error('❌ Network error fetching bazaars:', error);
      throw error;
    }
  },

  deleteBazaar: async (bazaarId) => {
    console.log('🔄 Deleting bazaar:', bazaarId);
    
    const sessionId = getSessionId();
    
    try {
      const response = await fetch(`${API_BASE}/events/bazaars/${bazaarId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session'
        },
      });

      console.log('🔧 Bazaar deletion response status:', response.status);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ Bazaar deletion failed:', errorText);
        throw new Error(`Failed to delete bazaar: ${response.status} ${response.statusText}`);
      }

      const result = await response.json();
      console.log('✅ Bazaar deleted successfully:', result);
      return result;
    } catch (error) {
      console.error('❌ Network error deleting bazaar:', error);
      throw error;
    }
  },

  // Trip operations
  createTrip: async (tripData) => {
    console.log('🔄 Creating trip:', tripData);
    
    const sessionId = getSessionId();
    
    try {
      const response = await fetch(`${API_BASE}/events/trips/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session'
        },
        body: JSON.stringify(tripData),
      });

      console.log('🔧 Trip creation response status:', response.status);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ Trip creation failed:', errorText);
        throw new Error(`Failed to create trip: ${response.status} ${response.statusText}`);
      }

      const result = await response.json();
      console.log('✅ Trip created successfully:', result);
      return result;
    } catch (error) {
      console.error('❌ Network error creating trip:', error);
      throw error;
    }
  },

  editTrip: async (tripId, tripData) => {
    console.log('🔄 Editing trip:', tripId, tripData);
    
    const sessionId = getSessionId();
    
    try {
      const response = await fetch(`${API_BASE}/events/trips/${tripId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session'
        },
        body: JSON.stringify(tripData),
      });

      console.log('🔧 Trip edit response status:', response.status);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ Trip edit failed:', errorText);
        throw new Error(`Failed to edit trip: ${response.status}`);
      }

      const result = await response.json();
      console.log('✅ Trip edited successfully:', result);
      return result;
    } catch (error) {
      console.error('❌ Network error editing trip:', error);
      throw error;
    }
  },

  getTrips: async () => {
    console.log('🔄 Fetching trips...');
    
    const sessionId = getSessionId();
    
    try {
      const response = await fetch(`${API_BASE}/events/trips`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session'
        },
      });

      console.log('🔧 Trip fetch response status:', response.status);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch trips: ${response.status}`);
      }

      const result = await response.json();
      console.log('✅ Trips fetched successfully. Count:', result.trips?.length);
      return result;
    } catch (error) {
      console.error('❌ Network error fetching trips:', error);
      throw error;
    }
  },

  deleteTrip: async (tripId) => {
    console.log('🔄 Deleting trip:', tripId);
    
    const sessionId = getSessionId();
    
    try {
      const response = await fetch(`${API_BASE}/events/trips/${tripId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session'
        },
      });

      console.log('🔧 Trip deletion response status:', response.status);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ Trip deletion failed:', errorText);
        throw new Error(`Failed to delete trip: ${response.status} ${response.statusText}`);
      }

      const result = await response.json();
      console.log('✅ Trip deleted successfully:', result);
      return result;
    } catch (error) {
      console.error('❌ Network error deleting trip:', error);
      throw error;
    }
  },

  // Workshop operations - COMPLETE SECTION
getWorkshops: async () => {
  console.log('🔄 Fetching workshops...');
  
  const sessionId = getSessionId();
  
  try {
    const response = await fetch(`${API_BASE}/workshops`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session'
      },
    });

    return handleResponse(response);
  } catch (error) {
    console.error('❌ Network error fetching workshops:', error);
    throw error;
  }
},

getAllWorkshops: async () => {
  console.log('🔄 Fetching all workshops...');
  
  const sessionId = getSessionId();
  
  try {
    const response = await fetch(`${API_BASE}/workshops`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session'
      },
    });

    return handleResponse(response);
  } catch (error) {
    console.error('❌ Network error fetching all workshops:', error);
    throw error;
  }
},

getPendingWorkshops: async () => {
  console.log('🔄 Fetching pending workshops...');
  
  const sessionId = getSessionId();
  
  try {
    const response = await fetch(`${API_BASE}/workshops/admin/pending`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session'
      },
    });

    return handleResponse(response);
  } catch (error) {
    console.error('❌ Network error fetching pending workshops:', error);
    throw error;
  }
},

getApprovedWorkshops: async () => {
  console.log('🔄 Fetching approved workshops...');
  
  const sessionId = getSessionId();
  
  try {
    const response = await fetch(`${API_BASE}/workshops/admin/approved`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session'
      },
    });

    return handleResponse(response);
  } catch (error) {
    console.error('❌ Network error fetching approved workshops:', error);
    throw error;
  }
},

acceptWorkshop: async (workshopId) => {
  console.log('🔄 Accepting workshop:', workshopId);
  
  const sessionId = getSessionId();
  
  try {
    const response = await fetch(`${API_BASE}/workshops/${workshopId}/approve`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session'
      },
    });

    return handleResponse(response);
  } catch (error) {
    console.error('❌ Network error accepting workshop:', error);
    throw error;
  }
},

rejectWorkshop: async (workshopId, rejectionReason) => {
  console.log('🔄 Rejecting workshop:', workshopId, rejectionReason);
  
  const sessionId = getSessionId();
  
  try {
    const response = await fetch(`${API_BASE}/workshops/${workshopId}/reject`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session'
      },
      body: JSON.stringify({ rejectionReason }),
    });

    return handleResponse(response);
  } catch (error) {
    console.error('❌ Network error rejecting workshop:', error);
    throw error;
  }
},

requestWorkshopEdits: async (workshopId, revisionNotes) => {
  console.log('🔄 Requesting workshop edits:', workshopId, revisionNotes);
  
  const sessionId = getSessionId();
  
  try {
    const response = await fetch(`${API_BASE}/workshops/${workshopId}/request-edits`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session'
      },
      body: JSON.stringify({ revisionNotes }),
    });

    return handleResponse(response);
  } catch (error) {
    console.error('❌ Network error requesting workshop edits:', error);
    throw error;
  }
},

createWorkshop: async (workshopData) => {
  console.log('🔄 Creating workshop:', workshopData);

  const sessionId = getSessionId();

  try {
    const response = await fetch(`${API_BASE}/workshops`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session'
      },
      body: JSON.stringify(workshopData),
    });

    return handleResponse(response);
  } catch (error) {
    console.error('❌ Network error creating workshop:', error);
    throw error;
  }
},

updateWorkshop: async (workshopId, workshopData) => {
  console.log('🔄 Updating workshop:', workshopId, workshopData);

  const sessionId = getSessionId();

  try {
    const response = await fetch(`${API_BASE}/workshops/${workshopId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`,
        'x-session-id': sessionId || 'test-session'
      },
      credentials: 'include',
      body: JSON.stringify(workshopData),
    });

    return handleResponse(response);
  } catch (error) {
    console.error('❌ Network error updating workshop:', error);
    throw error;
  }
},

getWorkshopsByProfessor: async (profId) => {
  console.log('🔄 Fetching workshops by professor:', profId);

  const sessionId = getSessionId();

  try {
    const response = await fetch(`${API_BASE}/workshops/professor/${profId}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session'
      },
    });

    return handleResponse(response);
  } catch (error) {
    console.error('❌ Network error fetching workshops by professor:', error);
    throw error;
  }
},

archiveWorkshop: async (workshopId) => {
  console.log('🔄 Archiving workshop:', workshopId);

  const sessionId = getSessionId();

  try {
    const response = await fetch(`${API_BASE}/workshops/${workshopId}/archive`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session'
      },
    });

    return handleResponse(response);
  } catch (error) {
    console.error('❌ Network error archiving workshop:', error);
    throw error;
  }
},

deleteWorkshop: async (workshopId) => {
  console.log('🔄 Deleting workshop:', workshopId);
  
  const sessionId = getSessionId();
  
  try {
    const response = await fetch(`${API_BASE}/workshops/${workshopId}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session'
      },
    });

    console.log('🔧 Workshop deletion response status:', response.status);
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ Workshop deletion failed:', errorText);
      throw new Error(`Failed to delete workshop: ${response.status} ${response.statusText}`);
    }

    const result = await response.json();
    console.log('✅ Workshop deleted successfully:', result);
    return result;
  } catch (error) {
    console.error('❌ Network error deleting workshop:', error);
    throw error;
  }
},

updateWorkshopRoles: async (workshopId, data) => {
  console.log('🔄 Updating workshop roles:', workshopId, data);
  
  const sessionId = getSessionId();
  
  try {
    const response = await fetch(`${API_BASE}/workshops/${workshopId}/roles`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session'
      },
      body: JSON.stringify(data),
    });

    return handleResponse(response);
  } catch (error) {
    console.error('❌ Network error updating workshop roles:', error);
    throw error;
  }
},

getWorkshopsByStatus: async (status) => {
  console.log('🔄 Fetching workshops by status:', status);
  
  const sessionId = getSessionId();
  
  try {
    const response = await fetch(`${API_BASE}/workshops/status/${status}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session'
      },
    });

    return handleResponse(response);
  } catch (error) {
    console.error('❌ Network error fetching workshops by status:', error);
    throw error;
  }
},

  // Conference operations
  getConferences: async () => {
    console.log('🔄 Fetching conferences...');
    
    const sessionId = getSessionId();
    
    try {
      const response = await fetch(`${API_BASE}/events/conferences`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session'
        },
      });

      return handleResponse(response);
    } catch (error) {
      console.error('❌ Network error fetching conferences:', error);
      throw error;
    }
  },

  createConference: async (conferenceData) => {
    console.log('🔄 Creating conference:', conferenceData);
    
    const sessionId = getSessionId();
    
    try {
      const response = await fetch(`${API_BASE}/events/conferences/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session'
        },
        body: JSON.stringify(conferenceData),
      });

      console.log('🔧 Conference creation response status:', response.status);

      if (!response.ok) {
        let errorText;
        try {
          const errorData = await response.json();
          errorText = JSON.stringify(errorData);
        } catch {
          errorText = await response.text();
        }
        
        console.error('❌ Conference creation failed:', {
          status: response.status,
          statusText: response.statusText,
          error: errorText
        });
        
        throw new Error(`Conference creation failed: ${response.status} ${response.statusText}. Details: ${errorText}`);
      }

      const result = await response.json();
      console.log('✅ Conference created successfully:', result);
      return result;
    } catch (error) {
      console.error('❌ Network error creating conference:', error);
      throw error;
    }
  },

  testConference: async () => {
    console.log('🧪 Testing conference creation...');
    
    const sessionId = getSessionId();
    
    try {
      const response = await fetch(`${API_BASE}/events/conferences/test`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session'
        },
        body: JSON.stringify({ test: true }),
      });

      return handleResponse(response);
    } catch (error) {
      console.error('❌ Network error testing conference:', error);
      throw error;
    }
  },

  editConference: async (conferenceId, conferenceData) => {
    console.log('🔄 Editing conference:', conferenceId, conferenceData);
    
    const sessionId = getSessionId();
    
    try {
      const response = await fetch(`${API_BASE}/events/conferences/${conferenceId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session'
        },
        body: JSON.stringify(conferenceData),
      });

      return handleResponse(response);
    } catch (error) {
      console.error('❌ Network error editing conference:', error);
      throw error;
    }
  },

deleteConference: async (conferenceId) => {
  console.log('🔄 Deleting conference:', conferenceId);
  
  const sessionId = getSessionId();
  
  try {
    const response = await fetch(`${API_BASE}/events/conferences/${conferenceId}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session'
      },
    });

    console.log('🔧 Conference deletion response status:', response.status);
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ Conference deletion failed:', errorText);
      throw new Error(`Failed to delete conference: ${response.status} ${response.statusText}`);
    }

    const result = await response.json();
    console.log('✅ Conference deleted successfully:', result);
    return result;
  } catch (error) {
    console.error('❌ Network error deleting conference:', error);
    throw error;
  }
},
// Gym Session operations
// Gym Session operations - FIXED ENDPOINTS
  createGymSession: async (sessionData) => {
    console.log('🔄 Creating gym session:', sessionData);
    
    const sessionId = getSessionId();
    
    try {
      const response = await fetch(`${API_BASE}/events/gym-sessions`, { // CHANGED: removed /create
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session'
        },
        body: JSON.stringify(sessionData),
      });

      return handleResponse(response);
    } catch (error) {
      console.error('❌ Network error creating gym session:', error);
      throw error;
    }
  },

  getGymSessions: async () => {
    console.log('🔄 Fetching gym sessions...');

    const sessionId = getSessionId();

    try {
      const response = await fetch(`${API_BASE}/events/gym-sessions`, { // This should work if backend route exists
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session'
        },
      });

      return handleResponse(response);
    } catch (error) {
      console.error('❌ Network error fetching gym sessions:', error);
      throw error;
    }
  },

  // Archive operations
  archiveBazaar: async (bazaarId) => {
    console.log('🔄 Archiving bazaar:', bazaarId);

    const sessionId = getSessionId();

    try {
      const response = await fetch(`${API_BASE}/events/bazaars/${bazaarId}/archive`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session'
        },
      });

      return handleResponse(response);
    } catch (error) {
      console.error('❌ Network error archiving bazaar:', error);
      throw error;
    }
  },

  archiveTrip: async (tripId) => {
    console.log('🔄 Archiving trip:', tripId);

    const sessionId = getSessionId();

    try {
      const response = await fetch(`${API_BASE}/events/trips/${tripId}/archive`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session'
        },
      });

      return handleResponse(response);
    } catch (error) {
      console.error('❌ Network error archiving trip:', error);
      throw error;
    }
  },

  archiveWorkshop: async (workshopId) => {
    console.log('🔄 Archiving workshop:', workshopId);

    const sessionId = getSessionId();

    try {
      const response = await fetch(`${API_BASE}/events/workshops/${workshopId}/archive`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session'
        },
      });

      return handleResponse(response);
    } catch (error) {
      console.error('❌ Network error archiving workshop:', error);
      throw error;
    }
  },

  archiveConference: async (conferenceId) => {
    console.log('🔄 Archiving conference:', conferenceId);

    const sessionId = getSessionId();

    try {
      const response = await fetch(`${API_BASE}/events/conferences/${conferenceId}/archive`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session'
        },
      });

      return handleResponse(response);
    } catch (error) {
      console.error('❌ Network error archiving conference:', error);
      throw error;
    }
  },

  archiveGymSession: async (gymSessionId) => {
    console.log('🔄 Archiving gym session:', gymSessionId);

    const sessionId = getSessionId();

    try {
      const response = await fetch(`${API_BASE}/events/gym-sessions/${gymSessionId}/archive`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session'
        },
      });

      return handleResponse(response);
    } catch (error) {
      console.error('❌ Network error archiving gym session:', error);
      throw error;
    }
  },

    // Role Management operations
  updateBazaarRoles: async (bazaarId, data) => {
    console.log('🔄 Updating bazaar roles:', bazaarId, data);
    
    const sessionId = getSessionId();
    
    try {
      const response = await fetch(`${API_BASE}/events/bazaars/${bazaarId}/roles`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session'
        },
        body: JSON.stringify(data),
      });

      return handleResponse(response);
    } catch (error) {
      console.error('❌ Network error updating bazaar roles:', error);
      throw error;
    }
  },

  updateTripRoles: async (tripId, data) => {
    console.log('🔄 Updating trip roles:', tripId, data);
    
    const sessionId = getSessionId();
    
    try {
      const response = await fetch(`${API_BASE}/events/trips/${tripId}/roles`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session'
        },
        body: JSON.stringify(data),
      });

      return handleResponse(response);
    } catch (error) {
      console.error('❌ Network error updating trip roles:', error);
      throw error;
    }
  },

  updateWorkshopRoles: async (workshopId, data) => {
    console.log('🔄 Updating workshop roles:', workshopId, data);
    
    const sessionId = getSessionId();
    
    try {
      const response = await fetch(`${API_BASE}/events/workshops/${workshopId}/roles`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session'
        },
        body: JSON.stringify(data),
      });

      return handleResponse(response);
    } catch (error) {
      console.error('❌ Network error updating workshop roles:', error);
      throw error;
    }
  },

  updateConferenceRoles: async (conferenceId, data) => {
    console.log('🔄 Updating conference roles:', conferenceId, data);
    
    const sessionId = getSessionId();
    
    try {
      const response = await fetch(`${API_BASE}/events/conferences/${conferenceId}/roles`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session'
        },
        body: JSON.stringify(data),
      });

      return handleResponse(response);
    } catch (error) {
      console.error('❌ Network error updating conference roles:', error);
      throw error;
    }
  },

  updateGymSessionRoles: async (sessionId, data) => {
    console.log('🔄 Updating gym session roles:', sessionId, data);
    
    const sessionIdHeader = getSessionId();
    
    try {
      const response = await fetch(`${API_BASE}/events/gym-sessions/${sessionId}/roles`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionIdHeader || 'test-session'
        },
        body: JSON.stringify(data),
      });

      return handleResponse(response);
    } catch (error) {
      console.error('❌ Network error updating gym session roles:', error);
      throw error;
    }
  },

  // Export registrations to XLSX
  exportRegistrations: async (eventId, eventName) => {
    console.log('🔄 Exporting registrations for event:', eventId);

    const sessionId = getSessionId();

    try {
      // Build URL with optional eventId query parameter
      const url = eventId
        ? `${API_BASE}/events/export-registrations?eventId=${eventId}`
        : `${API_BASE}/events/export-registrations`;

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'session-id': sessionId || 'test-session'
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to export registrations: ${response.status}`);
      }

      // Return the blob for download
      const blob = await response.blob();
      const urlObj = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = urlObj;
      a.download = eventId ? `${eventName}_registrations.xlsx` : `all_event_registrations.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(urlObj);
      document.body.removeChild(a);

      console.log('✅ Registrations exported successfully');
      return { message: 'Export completed successfully' };
    } catch (error) {
      console.error('❌ Network error exporting registrations:', error);
      throw error;
    }
  },

  // QR Code generation
generateBazaarQRCode: async (bazaarId) => {
  console.log('🔄 Generating QR code for bazaar:', bazaarId);

  const sessionId = getSessionId();

  try {
    const response = await fetch(`${API_BASE}/events/bazaars/${bazaarId}/generate-qr`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session'
      },
    });

    const result = await handleResponse(response);
    console.log('📦 QR Code API response:', result);

    // Extract QR code from the nested bazaar object
    const qrCodeData = result.bazaar?.qrCode || result.qrCode || result.data;
    
    if (!qrCodeData) {
      throw new Error('No QR code data found in response');
    }

    return { qrCode: qrCodeData };

  } catch (error) {
    console.error('❌ Network error generating QR code:', error);
    throw error;
  }
},

  generateConferenceQRCode: async (conferenceId) => {
    console.log('🔄 Generating QR code for conference:', conferenceId);

    const sessionId = getSessionId();

    try {
      const response = await fetch(`${API_BASE}/events/conferences/${conferenceId}/generate-qr`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session'
        },
      });

      const result = await handleResponse(response);
      console.log('📦 Conference QR Code API response:', result);

      // Extract QR code from the nested conference object (same pattern as bazaar)
      const qrCodeData = result.conference?.qrCode || result.qrCode || result.data;
      
      if (!qrCodeData) {
        throw new Error('No QR code data found in response');
      }

      return { qrCode: qrCodeData };

    } catch (error) {
      console.error('❌ Network error generating conference QR code:', error);
      throw error;
    }
  },
  // ====== GYM SESSIONS ======
// ====== GYM SESSIONS (ADMIN MANAGEMENT) ======
getGymSessions: async () => {
  console.log('🔄 Admin loading gym sessions');

  const sessionId = getSessionId();

  const response = await fetch(`${API_BASE}/admin/gym/sessions`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'session-id': sessionId || 'test-session',
      'Authorization': `Session ${sessionId || 'test-session'}`,
    },
  });

  return handleResponse(response);
},

updateGymSession: async (sessionIdToUpdate, payload) => {
  console.log('🔄 Admin updating gym session:', sessionIdToUpdate, payload);

  const sessionId = getSessionId();

  const response = await fetch(
    `${API_BASE}/admin/gym/sessions/${sessionIdToUpdate}`,
    {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`,
      },
      body: JSON.stringify(payload),
    }
  );

  return handleResponse(response); // { success, message, session }
},

cancelGymSession: async (sessionIdToCancel) => {
  console.log('🔄 Admin cancelling gym session:', sessionIdToCancel);

  const sessionId = getSessionId();

  const response = await fetch(
    `${API_BASE}/admin/gym/sessions/${sessionIdToCancel}/cancel`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`,
      },
    }
  );

  return handleResponse(response); // { success, message, session }
},
// ====== COURT RESERVATIONS (STUDENT) ======
getCourtAvailability: async (date) => {
  // date format: "YYYY-MM-DD"
  const response = await fetch(`${API_BASE}/courts/availability?date=${encodeURIComponent(date)}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    }
  });

  return handleResponse(response);  // expects { courts, date }
},

reserveCourt: async ({ courtId, date, timeSlot, studentEmail }) => {
  const response = await fetch(`${API_BASE}/courts/reservations`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ courtId, date, timeSlot, studentEmail }),
  });

  return handleResponse(response);  // expects { message, reservation }
},

getMyCourtReservations: async (studentEmail) => {
  const response = await fetch(`${API_BASE}/courts/reservations?studentEmail=${encodeURIComponent(studentEmail)}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    }
  });

  return handleResponse(response);  // expects { reservations }
},

cancelCourtReservation: async (reservationId, studentEmail) => {
  const response = await fetch(`${API_BASE}/courts/reservations/${reservationId}/cancel`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ studentEmail }),
  });

  return handleResponse(response);  // expects { message }
},

// Loyalty Partners
getLoyaltyPartners: async () => {
  const sessionId = getSessionId();
  const response = await fetch(`${API_BASE}/loyalty/partners`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'session-id': sessionId || 'test-session'
    }
  });
  return handleResponse(response);
},
};

// Vendor-specific API
export const vendorAPI = {
  getUpcomingBazaars: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/vendor/bazaars/upcoming`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'x-session-id': sessionId || 'test-session'
      },
    });
    const primary = await handleResponse(response);
    // Fallback: if no bazaars in DB, fetch public upcoming (which has dummy data)
    if (!primary || !Array.isArray(primary.results) || primary.results.length === 0) {
      try {
        const pub = await fetch(`${API_BASE}/events/upcoming?type=bazaar`);
        const pubData = await handleResponse(pub);
        // Mark as fallback to let UI disable actions like Apply
        const mapped = Array.isArray(pubData.results) ? pubData.results.map(r => ({ ...r, _source: 'dummy' })) : [];
        return { count: mapped.length, results: mapped };
      } catch {
        // If public also fails, return the original
        return primary;
      }
    }
    return primary;
  },
  applyToBazaar: async (bazaarId, payload) => {
    const sessionId = getSessionId();
    console.log('📤 [vendorAPI.applyToBazaar] Calling:', `${API_BASE}/vendor/bazaars/${bazaarId}/apply`);
    console.log('📤 [vendorAPI.applyToBazaar] Payload:', { ...payload, attendees: payload.attendees?.map(a => ({ ...a, idImage: a.idImage ? '[IMAGE_DATA]' : null })) });
    
    const response = await fetch(`${API_BASE}/vendor/bazaars/${bazaarId}/apply`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-session-id': sessionId || 'test-session',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      },
      body: JSON.stringify(payload)
    });
    
    console.log('📥 [vendorAPI.applyToBazaar] Response status:', response.status);
    return handleResponse(response);
  }
};

// Booth application API
export const boothAPI = {
  applyForBooth: async (payload) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/vendor/booth/apply`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-session-id': sessionId || 'test-session'
      },
      body: JSON.stringify(payload)
    });
    return handleResponse(response);
  }
};

// Vendor applications API
export const vendorApplicationsAPI = {
  getMyAcceptedApplications: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/vendor/applications/accepted`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'x-session-id': sessionId || 'test-session'
      }
    });
    return handleResponse(response);
  },
  getAllMyApplications: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/vendor/applications/all`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'x-session-id': sessionId || 'test-session'
      }
    });
    return handleResponse(response);
  },
  cancelBazaarApplication: async (applicationId) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/vendor/applications/bazaar/${applicationId}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'x-session-id': sessionId || 'test-session'
      }
    });
    return handleResponse(response);
  },
  cancelBoothApplication: async (applicationId) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/vendor/applications/booth/${applicationId}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'x-session-id': sessionId || 'test-session'
      }
    });
    return handleResponse(response);
  },
  applyToLoyaltyProgram: async (formData) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/vendor/loyalty/apply`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-session-id': sessionId || 'test-session',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      },
      body: JSON.stringify(formData)
    });
    return handleResponse(response);
  },
  getMyLoyaltyApplication: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/vendor/loyalty/application`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'x-session-id': sessionId || 'test-session'
      }
    });
    return handleResponse(response);
  },
  cancelLoyaltyParticipation: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/vendor/loyalty/cancel`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'x-session-id': sessionId || 'test-session'
      }
    });
    return handleResponse(response);
  }
};

export const registrationAPI = {
  register: async ({ kind, eventId, fullName, email, schoolId, eventName }) => {
    const sessionId = getSessionId();
    
    // Ensure kind is properly normalized (backend expects camelCase)
    let normalizedKind = kind;
    if (kind) {
      // If already correct, keep it
      if (kind === 'gymSession') {
        normalizedKind = 'gymSession';
      } else {
        // Otherwise normalize
        const lowerKind = String(kind).toLowerCase().trim();
        if (lowerKind === 'gymsession' || lowerKind === 'gym-session' || lowerKind === 'gym_session' || lowerKind === 'gym') {
          normalizedKind = 'gymSession';
        }
        // Other types (bazaar, trip, workshop, conference) are already correct
      }
    }
    
    console.log('📝 [REGISTER API] Calling registration with:', {
      originalKind: kind,
      normalizedKind: normalizedKind,
      eventId,
      fullName,
      email,
      schoolId: schoolId || '(empty)',
      eventName,
      sessionId: sessionId ? 'present' : 'missing'
    });
    
    try {
      const res = await fetch(`${API_BASE}/secure/registrations`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'session-id': sessionId || '',
          'x-session-id': sessionId || '',
          'Authorization': `Session ${sessionId || ''}`
        },
        credentials: 'include',
        body: JSON.stringify({ kind: normalizedKind, eventId, fullName, email, schoolId: schoolId || '', eventName }),
      });
      
      console.log('📝 [REGISTER API] Response status:', res.status, res.statusText);
      console.log('📝 [REGISTER API] Response headers:', Object.fromEntries(res.headers.entries()));
      
      return handleResponse(res);
    } catch (error) {
      console.error('❌ [REGISTER API] Network error:', error);
      throw error;
    }
  },

  mine: async () => {
    const sessionId = getSessionId();
    const res = await fetch(`${API_BASE}/secure/registrations/mine`, {
      method: 'GET',
      headers: { 
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || '',
        'Authorization': `Session ${sessionId || ''}`
      },
      credentials: 'include',
    });
    return handleResponse(res);
  },

  unregisterById: async (registrationId) => {
    const sessionId = getSessionId();
    const res = await fetch(`${API_BASE}/secure/registrations/${registrationId}`, {
      method: 'DELETE',
      headers: { 
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || '',
        'Authorization': `Session ${sessionId || ''}`
      },
      credentials: 'include',
    });
    return handleResponse(res);
  },
};

// Admin API for user/system management
export const adminAPI = {
  // Get all users
  getUsers: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/admin/users`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      }
    });
    return handleResponse(response);
  },

  // Get registration requests
  getRegistrationRequests: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/admin/registration-requests`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      }
    });
    return handleResponse(response);
  },

  // Approve registration request
  approveRequest: async (id, role) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/admin/registration-requests/${id}/approve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      },
      body: JSON.stringify({ role })
    });
    return handleResponse(response);
  },

  // Reject registration request
  rejectRequest: async (id) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/admin/registration-requests/${id}/reject`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      }
    });
    return handleResponse(response);
  },

  // Block user
  blockUser: async (id) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/admin/users/${id}/block`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      }
    });
    return handleResponse(response);
  },

  // Unblock user
  unblockUser: async (id) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/admin/users/${id}/unblock`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      }
    });
    return handleResponse(response);
  },

  // Delete user
  deleteUser: async (id) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/admin/users/${id}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      }
    });
    return handleResponse(response);
  },

  // Create admin/event_office account
  createAccount: async (userData) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/admin/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      },
      body: JSON.stringify(userData)
    });
    return handleResponse(response);
  },

  // Get vendor applications (bazaar)
  getVendorApplications: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/admin/bazaar-applications`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      }
    });
    return handleResponse(response);
  },

  getBoothApplications: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/admin/booth-applications`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      }
    });
    return handleResponse(response);
  },

  getLoyaltyApplications: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/admin/loyalty-applications`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      }
    });
    return handleResponse(response);
  },

  // Approve bazaar application
  approveBazaarApplication: async (id, participationFee) => {
    const sessionId = getSessionId();
    // Always send a number (same as events office)
    const response = await fetch(`${API_BASE}/admin/bazaar-applications/${id}/approve`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      },
      body: JSON.stringify({ participationFee: Number(participationFee) })
    });
    return handleResponse(response);
  },

  // Reject bazaar application
  rejectBazaarApplication: async (id, rejectionReason) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/admin/bazaar-applications/${id}/reject`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      },
      body: JSON.stringify({ rejectionReason })
    });
    return handleResponse(response);
  },

  // Approve booth application
  approveBoothApplication: async (id, participationFee) => {
    const sessionId = getSessionId();
    // Always send a number (same as events office)
    const response = await fetch(`${API_BASE}/admin/booth-applications/${id}/approve`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      },
      body: JSON.stringify({ participationFee: Number(participationFee) })
    });
    return handleResponse(response);
  },

  // Reject booth application
  rejectBoothApplication: async (id, rejectionReason) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/admin/booth-applications/${id}/reject`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      },
      body: JSON.stringify({ rejectionReason })
    });
    return handleResponse(response);
  },

  approveLoyaltyApplication: async (id) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/admin/loyalty-applications/${id}/approve`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      }
    });
    return handleResponse(response);
  },

  rejectLoyaltyApplication: async (id, rejectionReason) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/admin/loyalty-applications/${id}/reject`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      },
      body: JSON.stringify({ rejectionReason })
    });
    return handleResponse(response);
  },

  getAttendanceReport: async (filters = {}) => {
    const sessionId = getSessionId();
    if (!sessionId) {
      throw new Error('No session ID found. Please log in again.');
    }
    const params = new URLSearchParams();
    if (filters.kind) params.append('kind', filters.kind);
    if (filters.search) params.append('search', filters.search);
    if (filters.dateFrom) params.append('dateFrom', filters.dateFrom);
    if (filters.dateTo) params.append('dateTo', filters.dateTo);
    
    const url = `${API_BASE}/admin/reports/attendance${params.toString() ? `?${params.toString()}` : ''}`;
    console.log('📊 Fetching attendance report:', url);
    console.log('🔑 Using session ID:', sessionId);
    
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId,
        'Authorization': `Session ${sessionId}`
      }
    });
    return handleResponse(response);
  },

  getSalesReport: async (filters = {}) => {
    const sessionId = getSessionId();
    if (!sessionId) {
      throw new Error('No session ID found. Please log in again.');
    }
    const params = new URLSearchParams();
    if (filters.kind) params.append('kind', filters.kind);
    if (filters.search) params.append('search', filters.search);
    if (filters.dateFrom) params.append('dateFrom', filters.dateFrom);
    if (filters.dateTo) params.append('dateTo', filters.dateTo);
    if (filters.sortByRevenue) params.append('sortByRevenue', filters.sortByRevenue);
    
    const url = `${API_BASE}/admin/reports/sales${params.toString() ? `?${params.toString()}` : ''}`;
    console.log('📊 Fetching sales report:', url);
    console.log('🔑 Using session ID:', sessionId);
    
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId,
        'Authorization': `Session ${sessionId}`
      }
    });
    return handleResponse(response);
  },

  getEngagementReport: async (filters = {}) => {
    const sessionId = getSessionId();
    if (!sessionId) {
      throw new Error('No session ID found. Please log in again.');
    }
    const params = new URLSearchParams();
    if (filters.role) params.append('role', filters.role);
    if (filters.dateFrom) params.append('dateFrom', filters.dateFrom);
    if (filters.dateTo) params.append('dateTo', filters.dateTo);
    if (filters.sortBy) params.append('sortBy', filters.sortBy);
    
    const url = `${API_BASE}/admin/reports/engagement${params.toString() ? `?${params.toString()}` : ''}`;
    console.log('📊 Fetching engagement report:', url);
    console.log('🔑 Using session ID:', sessionId);
    
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId,
        'Authorization': `Session ${sessionId}`
      }
    });
    return handleResponse(response);
  },

  // Delete a standalone comment from an event (Admin only)
  deleteComment: async (eventType, eventId, commentId) => {
    console.log('🔄 Admin deleting comment:', commentId, 'from', eventType, eventId);
    
    const sessionId = getSessionId();
    
    try {
      const response = await fetch(`${API_BASE}/admin/events/${eventType}/${eventId}/comments/${commentId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session',
          'Authorization': `Session ${sessionId || 'test-session'}`
        },
      });

      return handleResponse(response);
    } catch (error) {
      console.error('❌ Network error deleting comment:', error);
      throw error;
    }
  },

  // Delete comment from a rating (keeps the rating) - Admin only
  deleteRatingComment: async (eventType, eventId, ratingId) => {
    console.log('🔄 Admin deleting comment from rating:', ratingId, 'on', eventType, eventId);
    
    const sessionId = getSessionId();
    
    try {
      const response = await fetch(`${API_BASE}/admin/events/${eventType}/${eventId}/ratings/${ratingId}/comment`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session',
          'Authorization': `Session ${sessionId || 'test-session'}`
        },
      });

      return handleResponse(response);
    } catch (error) {
      console.error('❌ Network error deleting rating comment:', error);
      throw error;
    }
  },
};

// Events Office API
export const eventOfficeAPI = {
  // Get all vendors (for polls)
  getAllVendors: async () => {
    const sessionId = getSessionId();
  
    // Always send Content-Type
    const headers = {
      'Content-Type': 'application/json',
    };
  
    // Only send auth headers if there is a REAL session
    if (sessionId) {
      headers['session-id'] = sessionId;
      headers['Authorization'] = `Session ${sessionId}`;
    }
  
    const response = await fetch(`${API_BASE}/vendor`, {
      method: 'GET',
      headers,
      credentials: 'include',
    });
  
    return handleResponse(response);
  },
  

  // Vendor Applications
  getVendorApplications: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/events/vendor-applications`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      }
    });
    return handleResponse(response);
  },

  approveBazaarApplication: async (id) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/events/bazaar-applications/${id}/approve`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      }
    });
    return handleResponse(response);
  },

  rejectBazaarApplication: async (id, rejectionReason) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/events/bazaar-applications/${id}/reject`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      },
      body: JSON.stringify({ rejectionReason })
    });
    return handleResponse(response);
  },

  approveBoothApplication: async (id) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/events/booth-applications/${id}/approve`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      }
    });
    return handleResponse(response);
  },

  rejectBoothApplication: async (id, rejectionReason) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/events/booth-applications/${id}/reject`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      },
      body: JSON.stringify({ rejectionReason })
    });
    return handleResponse(response);
  },

  // Workshop Management
  getPendingWorkshops: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/events/workshops/pending`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      }
    });
    return handleResponse(response);
  },

  getWorkshopsNeedingRevision: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/events/workshops/needing-revision`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      }
    });
    return handleResponse(response);
  },

  approveWorkshop: async (id) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/events/workshops/${id}/accept`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      }
    });
    return handleResponse(response);
  },

  rejectWorkshop: async (id, rejectionReason) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/events/workshops/${id}/reject`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      },
      body: JSON.stringify({ rejectionReason })
    });
    return handleResponse(response);
  },

  requestWorkshopEdits: async (id, revisionNotes) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/events/workshops/${id}/request-edits`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      },
      body: JSON.stringify({ revisionNotes })
    });
    return handleResponse(response);
  },

  // Reports
  getAttendanceReport: async (filters = {}) => {
    const sessionId = getSessionId();
    if (!sessionId) {
      throw new Error('No session ID found. Please log in again.');
    }
    const params = new URLSearchParams();
    if (filters.kind) params.append('kind', filters.kind);
    if (filters.search) params.append('search', filters.search);
    if (filters.dateFrom) params.append('dateFrom', filters.dateFrom);
    if (filters.dateTo) params.append('dateTo', filters.dateTo);
    
    const url = `${API_BASE}/events/reports/attendance${params.toString() ? `?${params.toString()}` : ''}`;
    console.log('📊 Fetching attendance report:', url);
    console.log('🔑 Using session ID:', sessionId);
    
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId,
        'Authorization': `Session ${sessionId}`
      }
    });
    return handleResponse(response);
  },

  getSalesReport: async (filters = {}) => {
    const sessionId = getSessionId();
    if (!sessionId) {
      throw new Error('No session ID found. Please log in again.');
    }
    const params = new URLSearchParams();
    if (filters.kind) params.append('kind', filters.kind);
    if (filters.search) params.append('search', filters.search);
    if (filters.dateFrom) params.append('dateFrom', filters.dateFrom);
    if (filters.dateTo) params.append('dateTo', filters.dateTo);
    if (filters.sortByRevenue) params.append('sortByRevenue', filters.sortByRevenue);
    
    const url = `${API_BASE}/events/reports/sales${params.toString() ? `?${params.toString()}` : ''}`;
    console.log('📊 Fetching sales report:', url);
    console.log('🔑 Using session ID:', sessionId);
    
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId,
        'Authorization': `Session ${sessionId}`
      }
    });
    return handleResponse(response);
  },

  // Gym Sessions
  getGymSessions: async () => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/events/gym-sessions`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      }
    });
    return handleResponse(response);
  },

  // Vendor Polls
// Vendor Polls

// Vendor Polls
createVendorPoll: async (pollData) => {
  const sessionId = getSessionId();

  const headers = {
    'Content-Type': 'application/json',
  };

  // Only send auth headers if we actually have a session
  if (sessionId) {
    headers['session-id'] = sessionId;
    headers['Authorization'] = `Session ${sessionId}`;
  }

  const response = await fetch(`${API_BASE}/polls`, {
    method: 'POST',
    headers,
    credentials: 'include',
    body: JSON.stringify(pollData),
  });

  return handleResponse(response);
},





  createGymSession: async (sessionData) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/events/gym-sessions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      },
      body: JSON.stringify(sessionData)
    });
    return handleResponse(response);
  },

  // Approve vendor application
  approveVendor: async (id, body = {}) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/admin/bazaar-applications/${id}/approve`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      },
      body: JSON.stringify(body)
    });
    return handleResponse(response);
  },

  // Reject vendor application
  rejectVendor: async (id) => {
    const sessionId = getSessionId();
    const response = await fetch(`${API_BASE}/admin/bazaar-applications/${id}/reject`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || 'test-session',
        'Authorization': `Session ${sessionId || 'test-session'}`
      }
    });
    return handleResponse(response);
  },

  attendanceReport: async (options = {}) => {
    console.log('🔄 Admin fetching attendance report...', options);

    const sessionId = getSessionId();
    const params = new URLSearchParams();

    if (options.kind && options.kind !== 'all') {
      params.append('kind', options.kind);
    }
    if (options.includeDeleted) {
      params.append('includeDeleted', 'true');
    }
    if (options.search && options.search.trim() !== '') {
      params.append('search', options.search.trim());
    }
    if (options.dateFrom) {
      params.append('dateFrom', options.dateFrom);
    }
    if (options.dateTo) {
      params.append('dateTo', options.dateTo);
    }

    const query = params.toString();
    try {
      const response = await fetch(`${API_BASE}/admin/reports/attendance${query ? `?${query}` : ''}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session',
          Authorization: `Session ${sessionId || 'test-session'}`
        }
      });

      return handleResponse(response);
    } catch (error) {
      console.error('❌ Network error fetching admin attendance report:', error);
      throw error;
    }
  },
  salesReport: async (options = {}) => {
    console.log('💰 [API] Fetching sales report with options:', options);

    const sessionId = getSessionId();
    const params = new URLSearchParams();

    // ALWAYS include these parameters if they exist
    if (options.kind && options.kind !== 'all') {
      params.append('kind', options.kind);
    }
    if (options.search && options.search.trim() !== '') {
      params.append('search', options.search.trim());
    }
    if (options.dateFrom) {
      params.append('dateFrom', options.dateFrom);
    }
    if (options.dateTo) {
      params.append('dateTo', options.dateTo);
    }
    // CRITICAL FIX: Always include sortByRevenue if provided
    if (options.sortByRevenue) {
      params.append('sortByRevenue', options.sortByRevenue);
    }

    const query = params.toString();
    const url = `${API_BASE}/events/reports/sales${query ? `?${query}` : ''}`; // For eventAPI
    // OR for adminAPI: const url = `${API_BASE}/admin/reports/sales${query ? `?${query}` : ''}`;
    
    console.log('🔍 [API] Final URL:', url);

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session'
        },
      });

      const result = await handleResponse(response);
      console.log('✅ [API] Sales report fetched successfully');
      return result;
    } catch (error) {
      console.error('❌ [API] Network error fetching sales report:', error);
      throw error;
    }
  },
  // Delete a standalone comment from an event
  deleteComment: async (eventType, eventId, commentId) => {
    console.log('🔄 Admin deleting comment:', commentId, 'from', eventType, eventId);
    
    const sessionId = getSessionId();
    
    try {
      const response = await fetch(`${API_BASE}/admin/events/${eventType}/${eventId}/comments/${commentId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session',
          'Authorization': `Session ${sessionId || 'test-session'}`
        },
      });

      return handleResponse(response);
    } catch (error) {
      console.error('❌ Network error deleting comment:', error);
      throw error;
    }
  },

  // Delete comment from a rating (keeps the rating)
  deleteRatingComment: async (eventType, eventId, ratingId) => {
    console.log('🔄 Admin deleting comment from rating:', ratingId, 'on', eventType, eventId);
    
    const sessionId = getSessionId();
    
    try {
      const response = await fetch(`${API_BASE}/admin/events/${eventType}/${eventId}/ratings/${ratingId}/comment`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'session-id': sessionId || 'test-session',
          'Authorization': `Session ${sessionId || 'test-session'}`
        },
      });

      return handleResponse(response);
    } catch (error) {
      console.error('❌ Network error deleting rating comment:', error);
      throw error;
    }
  },

};

// Notification API
export const notificationAPI = {
  // Get user notifications
  getNotifications: async (options = {}) => {
    const sessionId = getSessionId();
    const { limit = 50, skip = 0, unreadOnly = false } = options;
    
    const params = new URLSearchParams();
    if (limit) params.append('limit', limit);
    if (skip) params.append('skip', skip);
    if (unreadOnly) params.append('unreadOnly', 'true');
    
    const response = await fetch(`${API_BASE}/notifications?${params.toString()}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || '',
        'Authorization': `Session ${sessionId || ''}`
      },
      credentials: 'include'
    });
    
    return handleResponse(response);
  },

  // Get unread notification count
  getUnreadCount: async () => {
    const sessionId = getSessionId();
    
    const response = await fetch(`${API_BASE}/notifications/unread-count`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || '',
        'Authorization': `Session ${sessionId || ''}`
      },
      credentials: 'include'
    });
    
    return handleResponse(response);
  },

  // Mark notification as read
  markAsRead: async (notificationId) => {
    const sessionId = getSessionId();
    
    const response = await fetch(`${API_BASE}/notifications/${notificationId}/read`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || '',
        'Authorization': `Session ${sessionId || ''}`
      },
      credentials: 'include'
    });
    
    return handleResponse(response);
  },

  // Mark all notifications as read
  markAllAsRead: async () => {
    const sessionId = getSessionId();
    
    const response = await fetch(`${API_BASE}/notifications/read-all`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || '',
        'x-session-id': sessionId || '',
        'Authorization': `Session ${sessionId || ''}`
      },
      credentials: 'include'
    });
    
    return handleResponse(response);
  },

  // Delete notification
  deleteNotification: async (notificationId) => {
    const sessionId = getSessionId();
    
    const response = await fetch(`${API_BASE}/notifications/${notificationId}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'session-id': sessionId || ''
      },
      credentials: 'include'
    });
    
    return handleResponse(response);
  }
};