import React, { useState, useEffect } from 'react';
import { Card, Button } from './ui';
import { waitlistAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './WaitlistManagement.css';

const WaitlistManagement = ({ eventType, eventId, eventName }) => {
  const [waitlist, setWaitlist] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [removingId, setRemovingId] = useState(null);
  const [reorderingId, setReorderingId] = useState(null);

  useEffect(() => {
    if (eventType && eventId) {
      fetchWaitlist();
    }
  }, [eventType, eventId]);

  const fetchWaitlist = async () => {
    try {
      setLoading(true);
      const response = await waitlistAPI.getEventWaitlist(eventType, eventId);
      setWaitlist(response.waitlist || []);
    } catch (err) {
      console.error('Error fetching waitlist:', err);
      setMessage({
        type: 'error',
        text: err.message || 'Failed to load waitlist'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = async (waitlistId) => {
    if (!window.confirm('Are you sure you want to remove this person from the waitlist? They will be able to re-register.')) {
      return;
    }

    try {
      setRemovingId(waitlistId);
      setMessage({ type: '', text: '' });
      
      const response = await waitlistAPI.removeWaitlistMember(waitlistId);
      
      setMessage({
        type: 'success',
        text: response.message || 'Waitlist member successfully removed'
      });
      
      // Refresh waitlist
      await fetchWaitlist();
      
      setTimeout(() => {
        setMessage({ type: '', text: '' });
      }, 3000);
    } catch (err) {
      console.error('Error removing waitlist member:', err);
      setMessage({
        type: 'error',
        text: err.message || 'Failed to remove waitlist member'
      });
    } finally {
      setRemovingId(null);
    }
  };

  const handleReorder = async (currentEntry, targetPosition) => {
    // Find the entry at the target position
    const targetEntry = waitlist.find(entry => entry.position === targetPosition);
    
    if (!targetEntry) {
      setMessage({
        type: 'error',
        text: 'Target position not found'
      });
      return;
    }

    if (currentEntry.id === targetEntry.id) {
      return; // Same entry, no need to swap
    }

    try {
      setReorderingId(currentEntry.id);
      setMessage({ type: '', text: '' });
      
      const response = await waitlistAPI.reorderWaitlist(currentEntry.id, targetEntry.id);
      
      setMessage({
        type: 'success',
        text: response.message || `Swapped positions: ${currentEntry.registrantName || currentEntry.userName} (#${currentEntry.position}) <-> ${targetEntry.registrantName || targetEntry.userName} (#${targetEntry.position})`
      });
      
      // Refresh waitlist
      await fetchWaitlist();
      
      setTimeout(() => {
        setMessage({ type: '', text: '' });
      }, 3000);
    } catch (err) {
      console.error('Error reordering waitlist:', err);
      setMessage({
        type: 'error',
        text: err.message || 'Failed to reorder waitlist'
      });
    } finally {
      setReorderingId(null);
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
            <p>Loading waitlist...</p>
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
              <Card.Title>Waitlist Management</Card.Title>
              <Card.Description>
                {eventName || `${eventType} Waitlist`}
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
              {waitlist.length} {waitlist.length === 1 ? 'Person' : 'People'} on Waitlist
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

        {waitlist.length === 0 ? (
          <div className="empty-waitlist">
            <Icons.people size={48} style={{ opacity: 0.3 }} />
            <p>No one is currently on the waitlist for this event.</p>
          </div>
        ) : (
          <div className="waitlist-table" style={{ maxHeight: '600px', overflowY: 'auto', border: '1px solid #e0e0e0', borderRadius: '8px' }}>
            <div style={{ padding: '12px', backgroundColor: '#f8f9fa', borderBottom: '1px solid #e0e0e0', position: 'sticky', top: 0, zIndex: 10 }}>
              <strong>Showing all {waitlist.length} waitlist {waitlist.length === 1 ? 'entry' : 'entries'}</strong>
              <span style={{ marginLeft: '12px', color: '#666', fontSize: '0.875rem' }}>
                (Sorted by position)
              </span>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Position</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>ID Number</th>
                  <th>Role</th>
                  <th>Joined</th>
                  <th>Status</th>
                  <th>Reorder</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {waitlist.map((entry, index) => (
                  <tr key={entry.id}>
                    <td>
                      <span className="position-badge">#{entry.position}</span>
                    </td>
                    <td>{entry.userName || entry.registrantName}</td>
                    <td>{entry.userEmail || entry.registrantEmail}</td>
                    <td>{entry.registrantId}</td>
                    <td>
                      <span className={`role-badge role-${entry.userRole || entry.registrantRole}`}>
                        {entry.userRole || entry.registrantRole}
                      </span>
                    </td>
                    <td>{formatDate(entry.joinedAt)}</td>
                    <td>
                      <span className={`status-badge status-${entry.status}`}>
                        {entry.status === 'waiting' ? 'Waiting' : 
                         entry.status === 'notified' ? 'Notified' : 
                         entry.status === 'promoted' ? 'Promoted' : 'Cancelled'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.25rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        {index > 0 && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleReorder(entry, waitlist[index - 1].position)}
                            disabled={removingId !== null || reorderingId !== null}
                            title={`Move up to position #${waitlist[index - 1].position}`}
                            style={{ padding: '0.25rem', minWidth: 'auto' }}
                          >
                            <Icons.chevronUp size={14} />
                          </Button>
                        )}
                        {index < waitlist.length - 1 && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleReorder(entry, waitlist[index + 1].position)}
                            disabled={removingId !== null || reorderingId !== null}
                            title={`Move down to position #${waitlist[index + 1].position}`}
                            style={{ padding: '0.25rem', minWidth: 'auto' }}
                          >
                            <Icons.chevronDown size={14} />
                          </Button>
                        )}
                        {waitlist.length > 2 && (
                          <select
                            value=""
                            onChange={(e) => {
                              const targetPos = parseInt(e.target.value);
                              if (targetPos && targetPos !== entry.position) {
                                const targetEntry = waitlist.find(w => w.position === targetPos);
                                if (targetEntry) {
                                  handleReorder(entry, targetPos);
                                }
                              }
                              e.target.value = '';
                            }}
                            disabled={removingId !== null || reorderingId !== null}
                            title="Move to specific position"
                            style={{ 
                              padding: '0.25rem', 
                              fontSize: '0.75rem',
                              border: '1px solid #ccc',
                              borderRadius: '4px',
                              backgroundColor: 'white',
                              cursor: (removingId !== null || reorderingId !== null) ? 'not-allowed' : 'pointer'
                            }}
                          >
                            <option value="">Move to...</option>
                            {waitlist
                              .filter(w => w.position !== entry.position)
                              .map(w => (
                                <option key={w.id} value={w.position}>
                                  Position #{w.position}
                                </option>
                              ))}
                          </select>
                        )}
                        {index === 0 && index === waitlist.length - 1 && waitlist.length === 1 && (
                          <span style={{ color: '#999', fontSize: '0.875rem' }}>-</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="waitlist-actions">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleRemove(entry.id)}
                          loading={removingId === entry.id}
                          disabled={removingId !== null || reorderingId !== null}
                          icon={Icons.delete}
                        >
                          Remove
                        </Button>
                      </div>
                    </td>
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

export default WaitlistManagement;

