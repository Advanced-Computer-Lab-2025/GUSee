import React, { useState, useEffect } from 'react';
import { Card, Button, Select, Input, Modal } from '../components/ui';
import { adminAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './AllUsersPage.css';

const AllUsersPage = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await adminAPI.getAllUsers();
      setUsers(response.users || []);
    } catch (err) {
      console.error('Error fetching users:', err);
      setError(err.message || 'Failed to fetch users');
    } finally {
      setLoading(false);
    }
  };

  const getRoleLabel = (role) => {
    const roleMap = {
      'student': 'Student',
      'staff': 'Staff',
      'ta': 'TA',
      'professor': 'Professor',
      'admin': 'Admin',
      'event_office': 'Event Office'
    };
    return roleMap[role] || role;
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  // Filter users based on search term, role, and status
  const filteredUsers = users.filter(user => {
    const matchesSearch = 
      user.firstName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.lastName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesRole = roleFilter === 'all' || user.role === roleFilter;
    const matchesStatus = statusFilter === 'all' || user.status === statusFilter;
    
    return matchesSearch && matchesRole && matchesStatus;
  });

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'active':
        return 'status-badge status-badge-active';
      case 'blocked':
        return 'status-badge status-badge-blocked';
      case 'pending':
        return 'status-badge status-badge-pending';
      default:
        return 'status-badge';
    }
  };

  const handleDeleteClick = (user) => {
    setUserToDelete(user);
    setShowDeleteModal(true);
  };

  const handleDeleteConfirm = async () => {
    if (!userToDelete) return;

    try {
      setDeleting(true);
      setError('');
      const response = await adminAPI.deleteAdminAccount(userToDelete.id);
      
      if (response.success) {
        // Remove the deleted user from the list
        setUsers(users.filter(user => user.id !== userToDelete.id));
        setShowDeleteModal(false);
        setUserToDelete(null);
      } else {
        setError(response.message || 'Failed to delete account');
      }
    } catch (err) {
      console.error('Error deleting account:', err);
      setError(err.message || 'Failed to delete account');
    } finally {
      setDeleting(false);
    }
  };

  const handleDeleteCancel = () => {
    setShowDeleteModal(false);
    setUserToDelete(null);
  };

  const canDeleteUser = (user) => {
    // Only show delete button for admin or event_office accounts
    return ['admin', 'event_office'].includes(user.role);
  };

  const handleBlockUser = async (user) => {
    if (window.confirm(`Are you sure you want to ${user.status === 'blocked' ? 'unblock' : 'block'} ${user.firstName} ${user.lastName} (${user.email})?`)) {
      try {
        setUpdatingStatus(true);
        setError('');
        const newStatus = user.status === 'blocked' ? 'active' : 'blocked';
        const response = await adminAPI.updateUserStatus(user.id, newStatus);
        
        if (response.success) {
          // Update the user in the list
          setUsers(users.map(u => 
            u.id === user.id ? { ...u, status: newStatus } : u
          ));
        } else {
          setError(response.message || 'Failed to update user status');
        }
      } catch (err) {
        console.error('Error updating user status:', err);
        setError(err.message || 'Failed to update user status');
      } finally {
        setUpdatingStatus(false);
      }
    }
  };

  if (loading) {
    return (
      <div className="all-users-loading">
        <p>Loading users...</p>
      </div>
    );
  }

  return (
    <div className="all-users-page">
      <div className="users-header">
        <div>
          <h2>All Users</h2>
          <p className="users-subtitle">Total: {users.length} users</p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          icon={<Icons.refresh size={16} />}
          onClick={fetchUsers}
        >
          Refresh
        </Button>
      </div>

      {error && (
        <div className="message message-error">
          {error}
        </div>
      )}

      <Card variant="default" padding="lg" className="filters-card">
        <div className="filters-grid">
          <div className="filter-item">
            <Input
              type="text"
              placeholder="Search by name or email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              icon={<Icons.search size={16} />}
            />
          </div>
          <div className="filter-item">
            <Select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Roles' },
                { value: 'student', label: 'Student' },
                { value: 'staff', label: 'Staff' },
                { value: 'ta', label: 'TA' },
                { value: 'professor', label: 'Professor' },
                { value: 'admin', label: 'Admin' },
                { value: 'event_office', label: 'Event Office' }
              ]}
            />
          </div>
          <div className="filter-item">
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Status' },
                { value: 'active', label: 'Active' },
                { value: 'blocked', label: 'Blocked' },
                { value: 'pending', label: 'Pending' }
              ]}
            />
          </div>
        </div>
      </Card>

      {filteredUsers.length === 0 ? (
        <Card variant="default" padding="lg">
          <div className="no-users">
            <Icons.info size={48} />
            <p>No users found</p>
            <p className="no-users-subtitle">
              {searchTerm || roleFilter !== 'all' || statusFilter !== 'all'
                ? 'Try adjusting your filters'
                : 'No users in the system'}
            </p>
          </div>
        </Card>
      ) : (
        <Card variant="default" padding="lg" className="users-table-card">
          <div className="users-table-container">
            <table className="users-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Email Verified</th>
                  <th>Created At</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <div className="user-name-cell">
                        <strong>{user.firstName} {user.lastName}</strong>
                      </div>
                    </td>
                    <td>{user.email}</td>
                    <td>
                      <span className="role-badge">{getRoleLabel(user.role)}</span>
                    </td>
                    <td>
                      <span className={getStatusBadgeClass(user.status)}>
                        {user.status.charAt(0).toUpperCase() + user.status.slice(1)}
                      </span>
                    </td>
                    <td>
                      {user.isEmailVerified ? (
                        <span className="verified-badge">
                          <Icons.check size={14} /> Verified
                        </span>
                      ) : (
                        <span className="unverified-badge">
                          <Icons.close size={14} /> Unverified
                        </span>
                      )}
                    </td>
                    <td>{formatDate(user.createdAt)}</td>
                    <td>
                      <div className="action-buttons">
                        <Button
                          variant={user.status === 'blocked' ? 'success' : 'danger'}
                          size="sm"
                          icon={user.status === 'blocked' ? <Icons.check size={14} /> : <Icons.close size={14} />}
                          onClick={() => handleBlockUser(user)}
                          disabled={updatingStatus}
                          className="block-button"
                        >
                          {user.status === 'blocked' ? 'Unblock' : 'Block'}
                        </Button>
                        {canDeleteUser(user) && (
                          <Button
                            variant="danger"
                            size="sm"
                            icon={<Icons.delete size={14} />}
                            onClick={() => handleDeleteClick(user)}
                            className="delete-button"
                            disabled={updatingStatus}
                          >
                            Delete
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="table-footer">
            <p>Showing {filteredUsers.length} of {users.length} users</p>
          </div>
        </Card>
      )}

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={showDeleteModal}
        onClose={handleDeleteCancel}
        title="Delete Account"
        description={`Are you sure you want to delete this ${userToDelete?.role === 'admin' ? 'admin' : 'event office'} account?`}
        size="md"
        closeOnOverlay={!deleting}
      >
        {userToDelete && (
          <div className="delete-confirmation-content">
            <div className="delete-warning">
              <Icons.warning size={48} />
              <p><strong>This action cannot be undone.</strong></p>
              <p>The following account will be permanently deleted:</p>
            </div>
            <div className="user-to-delete-info">
              <p><strong>Name:</strong> {userToDelete.firstName} {userToDelete.lastName}</p>
              <p><strong>Email:</strong> {userToDelete.email}</p>
              <p><strong>Role:</strong> {getRoleLabel(userToDelete.role)}</p>
            </div>
            <Modal.Footer>
              <Button
                variant="secondary"
                onClick={handleDeleteCancel}
                disabled={deleting}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={handleDeleteConfirm}
                loading={deleting}
                disabled={deleting}
                icon={<Icons.delete size={16} />}
              >
                {deleting ? 'Deleting...' : 'Delete Account'}
              </Button>
            </Modal.Footer>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default AllUsersPage;

