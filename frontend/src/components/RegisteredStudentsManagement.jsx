import React, { useState, useEffect } from 'react';
import { Card } from './ui';
import { registrationAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './WaitlistManagement.css';

const RegisteredStudentsManagement = ({ eventType, eventId, eventName }) => {
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    if (eventType && eventId) {
      fetchRegistrations();
    }
  }, [eventType, eventId]);

  const fetchRegistrations = async () => {
    try {
      setLoading(true);
      const response = await registrationAPI.getEventRegistrations(eventType, eventId);
      setRegistrations(response.registrations || []);
    } catch (err) {
      console.error('Error fetching registrations:', err);
      setMessage({
        type: 'error',
        text: err.message || 'Failed to load registered students'
      });
    } finally {
      setLoading(false);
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

  if (loading) {
    return (
      <Card variant="default" padding="md">
        <Card.Content>
          <div className="loading-state">
            <p>Loading registered students...</p>
          </div>
        </Card.Content>
      </Card>
    );
  }

  return (
    <Card variant="default" padding="lg">
      <Card.Header>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Icons.people size={24} />
            <div>
              <Card.Title>Registered Students</Card.Title>
              <Card.Description>
                {eventName || `${eventType} Registrations`}
              </Card.Description>
            </div>
          </div>
          <div style={{ 
            padding: '8px 16px', 
            backgroundColor: '#f0f4ff', 
            borderRadius: '8px',
            border: '1px solid #667eea'
          }}>
            <strong style={{ color: '#667eea', fontSize: '16px' }}>
              {registrations.length} {registrations.length === 1 ? 'Student' : 'Students'} Registered
            </strong>
          </div>
        </div>
      </Card.Header>

      <Card.Content>
        {message.text && (
          <div className={`waitlist-message waitlist-message-${message.type}`}>
            {message.text}
          </div>
        )}

        {registrations.length === 0 ? (
          <div className="empty-waitlist">
            <Icons.people size={48} style={{ opacity: 0.3 }} />
            <p>No students are currently registered for this event.</p>
          </div>
        ) : (
          <div className="waitlist-table" style={{ maxHeight: '600px', overflowY: 'auto', border: '1px solid #e0e0e0', borderRadius: '8px' }}>
            <div style={{ padding: '12px', backgroundColor: '#f8f9fa', borderBottom: '1px solid #e0e0e0', position: 'sticky', top: 0, zIndex: 10 }}>
              <strong>Showing all {registrations.length} registered {registrations.length === 1 ? 'student' : 'students'}</strong>
              <span style={{ marginLeft: '12px', color: '#666', fontSize: '0.875rem' }}>
                (Sorted by registration date)
              </span>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>ID Number</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Payment Status</th>
                  <th>Registered On</th>
                </tr>
              </thead>
              <tbody>
                {registrations.map((registration) => (
                  <tr key={registration.id}>
                    <td>{registration.userName || registration.registrantName}</td>
                    <td>{registration.userEmail || registration.registrantEmail}</td>
                    <td>{registration.registrantId}</td>
                    <td>
                      <span className={`role-badge role-${registration.userRole || registration.registrantRole}`}>
                        {registration.userRole || registration.registrantRole}
                      </span>
                    </td>
                    <td>
                      <span className={`status-badge status-${registration.status}`}>
                        {registration.status === 'registered' ? 'Registered' : 
                         registration.status === 'attended' ? 'Attended' : 
                         registration.status === 'cancelled' ? 'Cancelled' : 
                         registration.status === 'absent' ? 'Absent' : registration.status}
                      </span>
                    </td>
                    <td>
                      <span className={`status-badge status-${registration.paymentStatus === 'paid' ? 'paid' : registration.paymentStatus === 'pending' ? 'pending' : 'not_required'}`}>
                        {registration.paymentStatus === 'paid' ? 'Paid' : 
                         registration.paymentStatus === 'pending' ? 'Pending' : 
                         registration.paymentStatus === 'refunded' ? 'Refunded' : 
                         'Not Required'}
                      </span>
                    </td>
                    <td>{formatDate(registration.registeredAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card.Content>
    </Card>
  );
};

export default RegisteredStudentsManagement;

