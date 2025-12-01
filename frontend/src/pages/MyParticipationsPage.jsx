import React, { useState, useEffect } from 'react';
import { Card, Button } from '../components/ui';
import { vendorParticipationAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './MyParticipationsPage.css';

const MyParticipationsPage = () => {
  const [participations, setParticipations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchParticipations();
  }, []);

  const fetchParticipations = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await vendorParticipationAPI.getMyUpcomingParticipations();
      if (response.success) {
        setParticipations(response.participations || []);
      } else {
        setError(response.message || 'Failed to fetch participations');
      }
    } catch (err) {
      console.error('Error fetching participations:', err);
      setError(err.message || 'Failed to fetch participations');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatDateShort = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getStatusBadge = (status) => {
    const badges = {
      upcoming: { text: 'Upcoming', className: 'status-upcoming' },
      ongoing: { text: 'Ongoing', className: 'status-ongoing' },
      completed: { text: 'Completed', className: 'status-completed' },
      cancelled: { text: 'Cancelled', className: 'status-cancelled' }
    };
    const badge = badges[status] || badges.upcoming;
    return <span className={`status-badge ${badge.className}`}>{badge.text}</span>;
  };

  const getPaymentStatusBadge = (status, deadline) => {
    const now = new Date();
    const isOverdue = deadline && new Date(deadline) < now && status === 'pending';
    const actualStatus = isOverdue ? 'overdue' : status;

    const badges = {
      pending: { text: 'Payment Pending', className: 'payment-status-pending' },
      paid: { text: 'Paid', className: 'payment-status-paid' },
      overdue: { text: 'Payment Overdue', className: 'payment-status-overdue' },
      refunded: { text: 'Refunded', className: 'payment-status-refunded' }
    };

    const badge = badges[actualStatus] || badges.pending;
    return <span className={`payment-status-badge ${badge.className}`}>{badge.text}</span>;
  };

  if (loading) {
    return (
      <div className="my-participations-page">
        <div className="loading-state">
          <p>Loading your participations...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="my-participations-page">
        <div className="error-state">
          <p>{error}</p>
          <Button onClick={fetchParticipations} variant="primary">Retry</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="my-participations-page">
      <div className="page-header">
        <h1>My Upcoming Participations</h1>
        <p>View all approved bazaars and booth setups you are participating in</p>
      </div>

      {participations.length === 0 ? (
        <div className="empty-state">
          <Icons.calendar size={64} />
          <p>No upcoming participations</p>
          <p className="empty-hint">You don't have any approved upcoming bazaars or booth setups</p>
        </div>
      ) : (
        <div className="participations-grid">
          {participations.map((participation) => (
            <Card key={participation.id} variant="default" padding="lg" className="participation-card">
              <div className="participation-header">
                <div className="participation-type">
                  {participation.type === 'bazaar' ? (
                    <Icons.bazaar size={24} />
                  ) : (
                    <Icons.storefront size={24} />
                  )}
                  <span className="type-label">
                    {participation.type === 'bazaar' ? 'Bazaar' : 'Booth Setup'}
                  </span>
                </div>
                {participation.type === 'bazaar' && participation.bazaar && (
                  getStatusBadge(participation.bazaar.status)
                )}
              </div>

              <div className="participation-content">
                {participation.type === 'bazaar' && participation.bazaar ? (
                  <>
                    <h3 className="participation-title">{participation.bazaar.name}</h3>
                    <div className="participation-details">
                      <div className="detail-item">
                        <Icons.location size={16} />
                        <span>{participation.bazaar.location}</span>
                      </div>
                      <div className="detail-item">
                        <Icons.date size={16} />
                        <span>
                          {formatDateShort(participation.bazaar.startDate)} - {formatDateShort(participation.bazaar.endDate)}
                        </span>
                      </div>
                      <div className="detail-item">
                        <Icons.people size={16} />
                        <span>{participation.attendees?.length || 0} attendees</span>
                      </div>
                      <div className="detail-item">
                        <span>Booth Size: {participation.boothSize}</span>
                      </div>
                    </div>
                    {participation.bazaar.description && (
                      <p className="participation-description">{participation.bazaar.description}</p>
                    )}
                  </>
                ) : (
                  <>
                    <h3 className="participation-title">Booth Setup - {participation.location}</h3>
                    <div className="participation-details">
                      <div className="detail-item">
                        <Icons.location size={16} />
                        <span>Section: {participation.location}</span>
                      </div>
                      <div className="detail-item">
                        <Icons.date size={16} />
                        <span>
                          {formatDateShort(participation.startDate)} - {formatDateShort(participation.endDate)}
                        </span>
                      </div>
                      <div className="detail-item">
                        <span>Duration: {participation.duration} week(s)</span>
                      </div>
                      <div className="detail-item">
                        <span>Booth Size: {participation.boothSize}</span>
                      </div>
                      <div className="detail-item">
                        <Icons.people size={16} />
                        <span>{participation.attendees?.length || 0} attendees</span>
                      </div>
                    </div>
                  </>
                )}

                <div className="participation-footer">
                  <div className="payment-info">
                    <div className="payment-status">
                      {getPaymentStatusBadge(participation.paymentStatus, participation.paymentDeadline)}
                    </div>
                    {participation.participationFee > 0 && (
                      <div className="participation-fee">
                        <Icons.price size={16} />
                        <span>Fee: ${participation.participationFee.toFixed(2)}</span>
                      </div>
                    )}
                    {participation.paymentDeadline && (
                      <div className="payment-deadline">
                        <span>Deadline: {formatDateShort(participation.paymentDeadline)}</span>
                      </div>
                    )}
                  </div>
                  {participation.approvedAt && (
                    <div className="approved-date">
                      <span>Approved: {formatDateShort(participation.approvedAt)}</span>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default MyParticipationsPage;

