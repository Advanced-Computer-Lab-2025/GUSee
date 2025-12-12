import React, { useState, useEffect } from 'react';
import { Card, Button } from '../components/ui';
import { specialEventSuggestionAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './ViewSuggestionsPage.css';

const ViewSuggestionsPage = () => {
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    fetchSuggestions();
  }, [statusFilter]);

  const fetchSuggestions = async () => {
    try {
      setLoading(true);
      setError('');
      const query = statusFilter !== 'all' ? { status: statusFilter } : {};
      const response = await specialEventSuggestionAPI.getAll(query);
      setSuggestions(response.suggestions || []);
    } catch (err) {
      console.error('Error fetching suggestions:', err);
      setError(err.message || 'Failed to fetch suggestions');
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

  const formatDateOnly = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'pending':
        return 'status-badge status-pending';
      case 'reviewed':
        return 'status-badge status-reviewed';
      case 'approved':
        return 'status-badge status-approved';
      case 'rejected':
        return 'status-badge status-rejected';
      default:
        return 'status-badge';
    }
  };

  const getUserName = (user) => {
    if (!user) return 'Unknown';
    if (typeof user === 'object') {
      return `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email || 'Unknown';
    }
    return user;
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
      <div className="view-suggestions-page">
        <div className="loading-state">
          <p>Loading suggestions...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="view-suggestions-page">
        <div className="error-state">
          <p>{error}</p>
          <Button onClick={fetchSuggestions}>Retry</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="view-suggestions-page">
      <div className="page-header">
        <h1>Special Event Suggestions</h1>
        <p>View and manage suggestions submitted by students, staff, TAs, and professors</p>
      </div>

      <div className="filters">
        <div className="filter-group">
          <label>Filter by Status:</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="filter-select"
          >
            <option value="all">All</option>
            <option value="pending">Pending</option>
            <option value="reviewed">Reviewed</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>

      {suggestions.length === 0 ? (
        <Card variant="default" padding="lg">
          <div className="empty-state">
            <p>No suggestions found{statusFilter !== 'all' ? ` with status: ${statusFilter}` : ''}</p>
          </div>
        </Card>
      ) : (
        <div className="suggestions-list">
          {suggestions.map((suggestion) => (
            <Card key={suggestion.id} variant="default" padding="lg" className="suggestion-card">
              <div className="suggestion-header">
                <div className="suggestion-title-row">
                  <h2>{suggestion.name}</h2>
                  <span className={getStatusBadgeClass(suggestion.status)}>
                    {suggestion.status.charAt(0).toUpperCase() + suggestion.status.slice(1)}
                  </span>
                </div>
                <p className="suggestion-type">{suggestion.type}</p>
              </div>

              <div className="suggestion-content">
                {suggestion.artistName && (
                  <div className="suggestion-field">
                    <strong>Artist/Performer:</strong> {suggestion.artistName}
                  </div>
                )}

                <div className="suggestion-field">
                  <strong>Description:</strong>
                  <p>{suggestion.description}</p>
                </div>

                {suggestion.location && (
                  <div className="suggestion-field">
                    <strong>Preferred Location:</strong> {suggestion.location}
                  </div>
                )}

                {(suggestion.suggestedDate || suggestion.suggestedTime) && (
                  <div className="suggestion-field">
                    <strong>Suggested Date/Time:</strong>{' '}
                    {suggestion.suggestedDate
                      ? formatDateOnly(suggestion.suggestedDate)
                      : 'Not specified'}
                    {suggestion.suggestedTime && ` at ${suggestion.suggestedTime}`}
                  </div>
                )}

                {suggestion.additionalNotes && (
                  <div className="suggestion-field">
                    <strong>Additional Notes:</strong>
                    <p>{suggestion.additionalNotes}</p>
                  </div>
                )}
              </div>

              <div className="suggestion-footer">
                <div className="suggestion-meta">
                  <div className="meta-item">
                    <strong>Submitted by:</strong>{' '}
                    {getUserName(suggestion.submittedBy)}
                    {suggestion.submittedBy?.role && (
                      <span className="role-badge">{getRoleLabel(suggestion.submittedBy.role)}</span>
                    )}
                  </div>
                  <div className="meta-item">
                    <strong>Submitted on:</strong> {formatDate(suggestion.createdAt)}
                  </div>
                  {suggestion.reviewedBy && (
                    <div className="meta-item">
                      <strong>Reviewed by:</strong> {getUserName(suggestion.reviewedBy)}
                      {suggestion.reviewedAt && ` on ${formatDate(suggestion.reviewedAt)}`}
                    </div>
                  )}
                  {suggestion.reviewNotes && (
                    <div className="meta-item">
                      <strong>Review Notes:</strong> {suggestion.reviewNotes}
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

export default ViewSuggestionsPage;
