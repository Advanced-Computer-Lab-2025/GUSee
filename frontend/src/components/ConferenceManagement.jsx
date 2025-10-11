import React, { useState, useEffect } from 'react';

const CourtReservation = () => {
  const [courts, setCourts] = useState([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [myReservations, setMyReservations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  // Get current student email from localStorage
  const getStudentEmail = () => {
    const userData = JSON.parse(localStorage.getItem('userData') || '{}');
    console.log('📧 Student email:', userData.email);
    return userData.email;
  };

  useEffect(() => {
    console.log('🎯 CourtReservation component mounted');
    const today = new Date().toISOString().split('T')[0];
    setSelectedDate(today);
    loadCourtsAvailability(today);
    loadMyReservations();
  }, []);

  const loadCourtsAvailability = async (date) => {
    try {
      setLoading(true);
      setMessage('');
      
      console.log('🔄 Loading courts for date:', date);
      const apiUrl = `http://localhost:4000/api/courts/availability?date=${date}`;
      console.log('🌐 API URL:', apiUrl);
      
      const response = await fetch(apiUrl);
      
      console.log('📊 Response status:', response.status);
      console.log('📊 Response ok:', response.ok);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ API Error:', errorText);
        throw new Error(`HTTP ${response.status}: ${errorText}`);
      }
      
      const data = await response.json();
      console.log('✅ API Response data:', data);
      console.log('✅ Courts loaded:', data.courts?.length || 0);
      
      setCourts(data.courts || []);
      
    } catch (error) {
      console.error('❌ Error loading courts:', error);
      setMessage('❌ Failed to load courts: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const loadMyReservations = async () => {
    try {
      const studentEmail = getStudentEmail();
      if (!studentEmail) {
        console.log('⚠️ No student email found');
        setMessage('❌ Please log in to view reservations');
        return;
      }

      console.log('📋 Loading reservations for:', studentEmail);
      const response = await fetch(`http://localhost:4000/api/courts/reservations/my?studentEmail=${studentEmail}`);
      
      console.log('📊 Reservations response status:', response.status);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ Reservations error:', errorText);
        throw new Error('Failed to load reservations');
      }
      
      const data = await response.json();
      console.log('✅ Reservations loaded:', data.reservations?.length || 0);
      setMyReservations(data.reservations || []);
    } catch (error) {
      console.error('Failed to load reservations:', error);
    }
  };

  const handleDateChange = (date) => {
    console.log('📅 Date changed to:', date);
    setSelectedDate(date);
    loadCourtsAvailability(date);
  };

  const makeReservation = async (courtId, timeSlot) => {
    try {
      setLoading(true);
      setMessage('');
      
      const studentEmail = getStudentEmail();
      if (!studentEmail) {
        setMessage('❌ Please log in to make reservations');
        return;
      }
      
      console.log('🎯 Making reservation:', { courtId, timeSlot, studentEmail });
      
      const response = await fetch('http://localhost:4000/api/courts/reservations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          courtId,
          date: selectedDate,
          timeSlot,
          studentEmail
        })
      });

      console.log('📊 Reservation response status:', response.status);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to make reservation');
      }

      setMessage('✅ Reservation created successfully!');
      
      // Reload data
      setTimeout(() => {
        loadCourtsAvailability(selectedDate);
        loadMyReservations();
      }, 1000);
      
    } catch (error) {
      console.error('❌ Reservation error:', error);
      setMessage('❌ ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const cancelReservation = async (reservationId) => {
    try {
      setLoading(true);
      
      const studentEmail = getStudentEmail();
      if (!studentEmail) {
        setMessage('❌ Please log in to cancel reservations');
        return;
      }

      const response = await fetch(`http://localhost:4000/api/courts/reservations/${reservationId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          studentEmail
        })
      });

      if (!response.ok) {
        throw new Error('Failed to cancel reservation');
      }

      setMessage('✅ Reservation cancelled successfully!');
      
      // Reload data
      setTimeout(() => {
        loadCourtsAvailability(selectedDate);
        loadMyReservations();
      }, 1000);
      
    } catch (error) {
      console.error('❌ Cancel error:', error);
      setMessage('❌ ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const getCourtIcon = (type) => {
    switch (type) {
      case 'basketball': return '🏀';
      case 'tennis': return '🎾';
      case 'football': return '⚽';
      default: return '🏟️';
    }
  };

  const todaysReservations = myReservations.filter(res => 
    new Date(res.date).toISOString().split('T')[0] === selectedDate
  );

  // Check if user is logged in
  const isLoggedIn = () => {
    const userData = JSON.parse(localStorage.getItem('userData') || '{}');
    const loggedIn = !!(userData.email && userData.role === 'student');
    console.log('🔐 User logged in:', loggedIn, userData);
    return loggedIn;
  };

  if (!isLoggedIn()) {
    return (
      <div style={{ 
        textAlign: 'center', 
        padding: '40px',
        background: '#fff3cd',
        border: '1px solid #ffeaa7',
        borderRadius: '8px',
        margin: '20px',
        maxWidth: '500px',
        marginLeft: 'auto',
        marginRight: 'auto'
      }}>
        <h2>🔐 Please Log In</h2>
        <p>You need to be logged in as a student to access court reservations.</p>
        <p><strong>Default password: "temp123"</strong></p>
        <button 
          onClick={() => window.location.href = '/login'}
          style={{
            padding: '10px 20px',
            background: '#007bff',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            marginTop: '10px'
          }}
        >
          Go to Login
        </button>
      </div>
    );
  }

  console.log('🎨 Rendering component with:', {
    courts: courts.length,
    reservations: todaysReservations.length,
    loading,
    message
  });

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '20px' }}>
      <div style={{ textAlign: 'center', marginBottom: '30px' }}>
        <h1 style={{ marginBottom: '10px' }}>🏟️ Court Reservations</h1>
        <p style={{ color: '#666', marginBottom: '20px' }}>
          Reserve courts from 11:00 AM to 4:00 PM
        </p>
        
        <div style={{ marginBottom: '20px' }}>
          <label style={{ marginRight: '10px', fontWeight: 'bold' }}>
            Select Date:
          </label>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => handleDateChange(e.target.value)}
            style={{
              padding: '8px 12px',
              borderRadius: '6px',
              border: '1px solid #ccc',
              fontSize: '16px'
            }}
            min={new Date().toISOString().split('T')[0]}
          />
        </div>
      </div>

      {message && (
        <div style={{
          padding: '12px',
          marginBottom: '20px',
          borderRadius: '6px',
          background: message.includes('❌') ? '#ffebee' : '#e8f5e8',
          color: message.includes('❌') ? '#c62828' : '#2e7d32',
          textAlign: 'center',
          fontWeight: 'bold'
        }}>
          {message}
        </div>
      )}

      {/* Debug Info */}
      <div style={{ 
        background: '#f0f8ff', 
        padding: '15px', 
        borderRadius: '8px', 
        marginBottom: '20px',
        border: '1px solid #d1ecf1',
        fontSize: '14px'
      }}>
        <h4 style={{ margin: '0 0 10px 0' }}>🔧 Debug Information</h4>
        <p style={{ margin: '5px 0' }}><strong>Backend:</strong> http://localhost:4000</p>
        <p style={{ margin: '5px 0' }}><strong>Selected Date:</strong> {selectedDate}</p>
        <p style={{ margin: '5px 0' }}><strong>Courts Loaded:</strong> {courts.length}</p>
        <p style={{ margin: '5px 0' }}><strong>My Reservations:</strong> {todaysReservations.length}</p>
        <p style={{ margin: '5px 0' }}><strong>Loading:</strong> {loading ? 'Yes' : 'No'}</p>
      </div>

      {/* My Reservations */}
      <div style={{ marginBottom: '40px' }}>
        <h2 style={{ borderBottom: '2px solid #333', paddingBottom: '10px' }}>
          My Reservations for {selectedDate}
        </h2>
        {todaysReservations.length > 0 ? (
          <div style={{ display: 'grid', gap: '10px' }}>
            {todaysReservations.map((reservation) => (
              <div key={reservation._id} style={{
                padding: '15px',
                border: '1px solid #4caf50',
                borderRadius: '8px',
                background: '#e8f5e8',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                <div>
                  <strong>{reservation.courtId?.name || 'Unknown Court'}</strong> - {reservation.timeSlot}
                </div>
                <button
                  onClick={() => cancelReservation(reservation._id)}
                  disabled={loading}
                  style={{
                    padding: '6px 12px',
                    background: '#f44336',
                    color: 'white',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: loading ? 'not-allowed' : 'pointer'
                  }}
                >
                  Cancel
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p style={{ color: '#666', textAlign: 'center', padding: '20px' }}>
            No reservations for this date.
          </p>
        )}
      </div>

      {/* Available Courts */}
      <div>
        <h2 style={{ borderBottom: '2px solid #333', paddingBottom: '10px', marginBottom: '20px' }}>
          Available Courts ({courts.length})
        </h2>
        {loading ? (
          <p style={{ textAlign: 'center', padding: '40px' }}>Loading courts...</p>
        ) : courts.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px', color: '#666' }}>
            <p>No courts available.</p>
            <p>Check that the backend is running and court routes are working.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px' }}>
            {courts.map((court) => (
              <div key={court._id} style={{
                border: '1px solid #ddd',
                borderRadius: '12px',
                padding: '20px',
                background: 'white',
                boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', marginBottom: '15px' }}>
                  <span style={{ fontSize: '2em', marginRight: '10px' }}>{getCourtIcon(court.type)}</span>
                  <div>
                    <h3 style={{ margin: 0 }}>{court.name}</h3>
                    <p style={{ margin: 0, color: '#666', fontSize: '14px' }}>{court.location}</p>
                  </div>
                </div>

                <div style={{ marginTop: '15px' }}>
                  <h4 style={{ marginBottom: '10px' }}>Available Time Slots:</h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {court.availableSlots.map((slotInfo) => (
                      <button
                        key={slotInfo.slot}
                        onClick={() => makeReservation(court._id, slotInfo.slot)}
                        disabled={!slotInfo.available || loading}
                        style={{
                          padding: '10px',
                          border: `1px solid ${slotInfo.available ? '#4caf50' : '#ccc'}`,
                          background: slotInfo.available ? '#e8f5e8' : '#f5f5f5',
                          color: slotInfo.available ? '#2e7d32' : '#999',
                          borderRadius: '6px',
                          cursor: slotInfo.available ? 'pointer' : 'not-allowed',
                          fontWeight: 'bold'
                        }}
                      >
                        {slotInfo.slot} {slotInfo.available ? '✅' : '❌'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default CourtReservation;