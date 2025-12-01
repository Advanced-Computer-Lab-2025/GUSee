import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, Button } from '../components/ui';
import { workshopAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './WorkshopParticipantsPage.css';

const WorkshopParticipantsPage = () => {
  const { workshopId } = useParams();
  const navigate = useNavigate();
  const [workshop, setWorkshop] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchParticipants();
  }, [workshopId]);

  const fetchParticipants = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await workshopAPI.getWorkshopParticipants(workshopId);
      if (response.success) {
        setWorkshop(response.workshop);
        setParticipants(response.participants || []);
      } else {
        setError(response.message || 'Failed to fetch participants');
      }
    } catch (err) {
      console.error('Error fetching participants:', err);
      setError(err.message || 'Failed to fetch participants');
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

  const getStatusBadge = (status) => {
    const statusMap = {
      registered: { label: 'Registered', className: 'status-registered' },
      attended: { label: 'Attended', className: 'status-attended' },
      cancelled: { label: 'Cancelled', className: 'status-cancelled' },
      absent: { label: 'Absent', className: 'status-absent' }
    };

    const statusInfo = statusMap[status] || { label: status, className: 'status-default' };
    return (
      <span className={`participant-status ${statusInfo.className}`}>
        {statusInfo.label}
      </span>
    );
  };

  const getPaymentStatusBadge = (paymentStatus) => {
    const statusMap = {
      paid: { label: 'Paid', className: 'payment-paid' },
      pending: { label: 'Pending', className: 'payment-pending' },
      refunded: { label: 'Refunded', className: 'payment-refunded' },
      not_required: { label: 'Not Required', className: 'payment-not-required' }
    };

    const statusInfo = statusMap[paymentStatus] || { label: paymentStatus, className: 'payment-default' };
    return (
      <span className={`payment-status ${statusInfo.className}`}>
        {statusInfo.label}
      </span>
    );
  };

  const getRoleLabel = (role) => {
    const roleMap = {
      student: 'Student',
      staff: 'Staff',
      ta: 'TA',
      professor: 'Professor'
    };
    return roleMap[role] || role;
  };

  if (loading) {
    return (
      <div className="workshop-participants-page">
        <div className="loading-state">
          <Icons.loading size={48} />
          <p>Loading participants...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="workshop-participants-page">
        <div className="error-state">
          <Icons.error size={48} />
          <p>{error}</p>
          <Button onClick={fetchParticipants}>Retry</Button>
          <Button variant="secondary" onClick={() => navigate('/professor/my-workshops')} style={{ marginTop: '1rem' }}>
            Back to My Workshops
          </Button>
        </div>
      </div>
    );
  }

  if (!workshop) {
    return (
      <div className="workshop-participants-page">
        <div className="error-state">
          <Icons.error size={48} />
          <p>Workshop not found</p>
          <Button variant="secondary" onClick={() => navigate('/professor/my-workshops')}>
            Back to My Workshops
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="workshop-participants-page">
      <div className="page-header">
        <Button
          variant="ghost"
          onClick={() => navigate('/professor/my-workshops')}
          style={{ marginBottom: '1rem' }}
        >
          <Icons.arrowLeft size={16} style={{ marginRight: '0.5rem' }} />
          Back to My Workshops
        </Button>
        <h1>Workshop Participants</h1>
        <h2>{workshop.name}</h2>
      </div>

      <Card variant="default" padding="lg" className="workshop-summary-card">
        <div className="summary-grid">
          <div className="summary-item">
            <Icons.people size={24} />
            <div>
              <strong>Total Capacity</strong>
              <p>{workshop.capacity}</p>
            </div>
          </div>
          <div className="summary-item">
            <Icons.check size={24} />
            <div>
              <strong>Registered</strong>
              <p>{workshop.registeredCount}</p>
            </div>
          </div>
          <div className="summary-item">
            <Icons.calendar size={24} />
            <div>
              <strong>Remaining Spots</strong>
              <p className={workshop.remainingSpots === 0 ? 'no-spots' : ''}>
                {workshop.remainingSpots}
              </p>
            </div>
          </div>
        </div>
      </Card>

      {participants.length === 0 ? (
        <Card variant="default" padding="lg" className="empty-state-card">
          <Icons.people size={64} />
          <p>No participants registered yet</p>
        </Card>
      ) : (
        <div className="participants-section">
          <h3>Registered Participants ({participants.length})</h3>
          <div className="participants-table">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Student/Staff ID</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Payment Status</th>
                  <th>Registered At</th>
                </tr>
              </thead>
              <tbody>
                {participants.map(participant => (
                  <tr key={participant.id}>
                    <td>{participant.name}</td>
                    <td>{participant.email}</td>
                    <td>{participant.studentId}</td>
                    <td>{getRoleLabel(participant.role)}</td>
                    <td>{getStatusBadge(participant.status)}</td>
                    <td>{getPaymentStatusBadge(participant.paymentStatus)}</td>
                    <td>{formatDate(participant.registeredAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default WorkshopParticipantsPage;

