import React, { useState, useEffect } from 'react';
import { Card, Button, Input, Select, Modal } from '../components/ui';
import { workshopAPI } from '../services/api';
import { Icons } from '../utils/icons';
import './MyWorkshopsPage.css';

const MyWorkshopsPage = () => {
  const [workshops, setWorkshops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Edit modal state
  const [selectedWorkshop, setSelectedWorkshop] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editFormData, setEditFormData] = useState({
    name: '',
    location: 'GUC Cairo',
    startDate: '',
    endDate: '',
    description: '',
    fullAgenda: '',
    facultyResponsible: '',
    participatingProfessors: '',
    requiredBudget: '',
    fundingSource: 'GUC',
    extraRequiredResources: '',
    capacity: '',
    registrationDeadline: '',
    price: '0'
  });
  const [editErrors, setEditErrors] = useState({});
  const [updating, setUpdating] = useState(false);
  const [editMessage, setEditMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    fetchMyWorkshops();
  }, []);

  const fetchMyWorkshops = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await workshopAPI.getMyWorkshops();
      setWorkshops(response.workshops || []);
    } catch (err) {
      console.error('Error fetching my workshops:', err);
      setError(err.message || 'Failed to fetch workshops');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatDateForInput = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    // Format as YYYY-MM-DDTHH:mm for datetime-local input
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  };

  const handleOpenEditModal = (workshop) => {
    setSelectedWorkshop(workshop);
    setEditFormData({
      name: workshop.name || '',
      location: workshop.location || 'GUC Cairo',
      startDate: formatDateForInput(workshop.startDate),
      endDate: formatDateForInput(workshop.endDate),
      description: workshop.description || '',
      fullAgenda: workshop.fullAgenda || '',
      facultyResponsible: workshop.facultyResponsible || '',
      participatingProfessors: Array.isArray(workshop.participatingProfessors) 
        ? workshop.participatingProfessors.join(', ') 
        : (workshop.participatingProfessors || ''),
      requiredBudget: workshop.requiredBudget !== undefined ? workshop.requiredBudget.toString() : '',
      fundingSource: workshop.fundingSource || 'GUC',
      extraRequiredResources: workshop.extraRequiredResources || '',
      capacity: workshop.capacity !== undefined ? workshop.capacity.toString() : '',
      registrationDeadline: formatDateForInput(workshop.registrationDeadline),
      price: workshop.price !== undefined ? workshop.price.toString() : '0'
    });
    setEditErrors({});
    setEditMessage({ type: '', text: '' });
    setShowEditModal(true);
  };

  const handleCloseEditModal = () => {
    setShowEditModal(false);
    setSelectedWorkshop(null);
    setEditFormData({
      name: '',
      location: 'GUC Cairo',
      startDate: '',
      endDate: '',
      description: '',
      fullAgenda: '',
      facultyResponsible: '',
      participatingProfessors: '',
      requiredBudget: '',
      fundingSource: 'GUC',
      extraRequiredResources: '',
      capacity: '',
      registrationDeadline: '',
      price: '0'
    });
    setEditErrors({});
    setEditMessage({ type: '', text: '' });
  };

  const handleEditFormChange = (e) => {
    const { name, value } = e.target;
    setEditFormData(prev => ({ ...prev, [name]: value }));
    if (editErrors[name]) {
      setEditErrors(prev => ({ ...prev, [name]: '' }));
    }
    setEditMessage({ type: '', text: '' });
  };

  const validateEditForm = () => {
    const errors = {};
    
    if (!editFormData.name.trim()) {
      errors.name = 'Workshop name is required';
    }
    
    if (!editFormData.location) {
      errors.location = 'Location is required';
    }
    
    if (!editFormData.startDate) {
      errors.startDate = 'Start date is required';
    }
    
    if (!editFormData.endDate) {
      errors.endDate = 'End date is required';
    }
    
    if (!editFormData.description.trim()) {
      errors.description = 'Description is required';
    }
    
    if (!editFormData.fullAgenda.trim()) {
      errors.fullAgenda = 'Full agenda is required';
    }
    
    if (!editFormData.facultyResponsible.trim()) {
      errors.facultyResponsible = 'Faculty responsible is required';
    }
    
    if (!editFormData.requiredBudget || editFormData.requiredBudget.trim() === '') {
      errors.requiredBudget = 'Required budget is required';
    } else {
      const budget = parseFloat(editFormData.requiredBudget);
      if (isNaN(budget) || budget < 0) {
        errors.requiredBudget = 'Required budget must be a positive number';
      }
    }
    
    if (!editFormData.fundingSource) {
      errors.fundingSource = 'Funding source is required';
    }
    
    if (!editFormData.capacity || editFormData.capacity.trim() === '') {
      errors.capacity = 'Capacity is required';
    } else {
      const capacity = parseInt(editFormData.capacity);
      if (isNaN(capacity) || capacity < 1) {
        errors.capacity = 'Capacity must be at least 1';
      }
    }
    
    if (!editFormData.registrationDeadline) {
      errors.registrationDeadline = 'Registration deadline is required';
    }
    
    if (editFormData.price && editFormData.price.trim() !== '') {
      const price = parseFloat(editFormData.price);
      if (isNaN(price) || price < 0) {
        errors.price = 'Price must be a positive number';
      }
    }
    
    // Validate date logic
    if (editFormData.startDate && editFormData.endDate) {
      const start = new Date(editFormData.startDate);
      const end = new Date(editFormData.endDate);
      if (end <= start) {
        errors.endDate = 'End date must be after start date';
      }
    }
    
    if (editFormData.startDate && editFormData.registrationDeadline) {
      const start = new Date(editFormData.startDate);
      const deadline = new Date(editFormData.registrationDeadline);
      if (deadline >= start) {
        errors.registrationDeadline = 'Registration deadline must be before the start date';
      }
    }
    
    const now = new Date();
    if (editFormData.registrationDeadline) {
      const deadline = new Date(editFormData.registrationDeadline);
      if (deadline < now) {
        errors.registrationDeadline = 'Registration deadline cannot be in the past';
      }
    }
    
    setEditErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmitEdit = async (e) => {
    e.preventDefault();
    if (!validateEditForm()) {
      setEditMessage({ type: 'error', text: 'Please correct the errors in the form.' });
      return;
    }
    if (!selectedWorkshop) return;

    setUpdating(true);
    setEditMessage({ type: '', text: '' });

    try {
      const workshopId = selectedWorkshop._id || selectedWorkshop.id;
      
      // Prepare data for API
      const updateData = {
        name: editFormData.name.trim(),
        location: editFormData.location,
        startDate: editFormData.startDate,
        endDate: editFormData.endDate,
        description: editFormData.description.trim(),
        fullAgenda: editFormData.fullAgenda.trim(),
        facultyResponsible: editFormData.facultyResponsible.trim(),
        participatingProfessors: editFormData.participatingProfessors,
        requiredBudget: parseFloat(editFormData.requiredBudget),
        fundingSource: editFormData.fundingSource,
        extraRequiredResources: editFormData.extraRequiredResources.trim(),
        capacity: parseInt(editFormData.capacity),
        registrationDeadline: editFormData.registrationDeadline,
        price: editFormData.price ? parseFloat(editFormData.price) : 0
      };

      const response = await workshopAPI.updateWorkshop(workshopId, updateData);

      setEditMessage({
        type: 'success',
        text: response.message || 'Workshop updated successfully!'
      });

      // Close modal and refresh workshops after 2 seconds
      setTimeout(() => {
        handleCloseEditModal();
        fetchMyWorkshops();
      }, 2000);

    } catch (error) {
      console.error('Error updating workshop:', error);
      setEditMessage({
        type: 'error',
        text: error.message || 'Failed to update workshop. Please try again.'
      });
    } finally {
      setUpdating(false);
    }
  };

  const getStatusBadge = (status) => {
    const statusMap = {
      pending: { label: 'Pending Approval', className: 'status-pending' },
      edit_requested: { label: 'Edit Requested', className: 'status-edit-requested' },
      approved: { label: 'Approved', className: 'status-approved' },
      rejected: { label: 'Rejected', className: 'status-rejected' },
      upcoming: { label: 'Upcoming', className: 'status-upcoming' },
      ongoing: { label: 'Ongoing', className: 'status-ongoing' },
      completed: { label: 'Completed', className: 'status-completed' },
      cancelled: { label: 'Cancelled', className: 'status-cancelled' }
    };

    const statusInfo = statusMap[status] || { label: status, className: 'status-default' };
    return (
      <span className={`workshop-status ${statusInfo.className}`}>
        {statusInfo.label}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="my-workshops-page">
        <div className="page-header">
          <h1>My Workshops</h1>
          <p>View all workshops you have created</p>
        </div>
        <div className="loading-state">
          <div className="spinner" />
          <p>Loading workshops...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="my-workshops-page">
        <div className="page-header">
          <h1>My Workshops</h1>
          <p>View all workshops you have created</p>
        </div>
        <div className="error-state">
          <p>{error}</p>
          <button onClick={fetchMyWorkshops} className="retry-button">Retry</button>
        </div>
      </div>
    );
  }

  return (
    <div className="my-workshops-page">
      <div className="page-header">
        <h1>My Workshops</h1>
        <p>View all workshops you have created ({workshops.length} total)</p>
      </div>

      {workshops.length === 0 ? (
        <div className="empty-state">
          <Icons.workshop size={64} />
          <p>You haven't created any workshops yet</p>
          <p className="empty-state-hint">Create your first workshop to get started!</p>
        </div>
      ) : (
        <div className="workshops-grid">
          {workshops.map(workshop => (
            <Card key={workshop._id || workshop.id} variant="default" padding="lg" className="workshop-card">
              <div className="workshop-header">
                <div className="workshop-icon-wrapper">
                  <Icons.workshop size={32} />
                </div>
                <div className="workshop-title-section">
                  <h3 className="workshop-name">{workshop.name}</h3>
                  <div className="workshop-meta">
                    {getStatusBadge(workshop.status)}
                  </div>
                </div>
              </div>

              <div className="workshop-content">
                <div className="workshop-field">
                  <strong>Location:</strong>
                  <p>{workshop.location}</p>
                </div>

                <div className="workshop-field">
                  <strong>Faculty Responsible:</strong>
                  <p>{workshop.facultyResponsible}</p>
                </div>

                {workshop.participatingProfessors && workshop.participatingProfessors.length > 0 && (
                  <div className="workshop-field">
                    <strong>Participating Professors:</strong>
                    <p>{workshop.participatingProfessors.join(', ')}</p>
                  </div>
                )}

                <div className="workshop-details-grid">
                  <div className="workshop-detail">
                    <strong>Start Date:</strong>
                    <span>{formatDate(workshop.startDate)}</span>
                  </div>
                  <div className="workshop-detail">
                    <strong>End Date:</strong>
                    <span>{formatDate(workshop.endDate)}</span>
                  </div>
                  <div className="workshop-detail">
                    <strong>Registration Deadline:</strong>
                    <span>{formatDate(workshop.registrationDeadline)}</span>
                  </div>
                  <div className="workshop-detail">
                    <strong>Capacity:</strong>
                    <span>{workshop.capacity}</span>
                  </div>
                  <div className="workshop-detail">
                    <strong>Registered:</strong>
                    <span>{workshop.registeredCount || 0} / {workshop.capacity}</span>
                  </div>
                  <div className="workshop-detail">
                    <strong>Required Budget:</strong>
                    <span>${workshop.requiredBudget?.toFixed(2) || '0.00'}</span>
                  </div>
                  <div className="workshop-detail">
                    <strong>Funding Source:</strong>
                    <span>{workshop.fundingSource === 'GUC' ? 'GUC' : 'External'}</span>
                  </div>
                  {workshop.price > 0 && (
                    <div className="workshop-detail">
                      <strong>Price:</strong>
                      <span>${workshop.price.toFixed(2)}</span>
                    </div>
                  )}
                </div>

                {workshop.description && (
                  <div className="workshop-field">
                    <strong>Description:</strong>
                    <p>{workshop.description}</p>
                  </div>
                )}

                {workshop.fullAgenda && (
                  <div className="workshop-field">
                    <strong>Full Agenda:</strong>
                    <p className="workshop-agenda">{workshop.fullAgenda}</p>
                  </div>
                )}

                {workshop.extraRequiredResources && (
                  <div className="workshop-field">
                    <strong>Extra Required Resources:</strong>
                    <p>{workshop.extraRequiredResources}</p>
                  </div>
                )}

                {workshop.rejectionReason && (
                  <div className="workshop-field rejection-reason">
                    <strong>Rejection Reason:</strong>
                    <p>{workshop.rejectionReason}</p>
                  </div>
                )}

                {workshop.editRequestReason && (
                  <div className="workshop-field edit-request-reason">
                    <strong>Edit Request Details:</strong>
                    <p><strong>Reason:</strong> {workshop.editRequestReason}</p>
                    {workshop.editRequestedAt && (
                      <p><strong>Requested At:</strong> {formatDate(workshop.editRequestedAt)}</p>
                    )}
                    {workshop.editRequestedBy && (
                      <p><strong>Requested By:</strong> {
                        typeof workshop.editRequestedBy === 'object' && workshop.editRequestedBy
                          ? `${workshop.editRequestedBy.firstName || ''} ${workshop.editRequestedBy.lastName || ''}`.trim() || workshop.editRequestedBy.email || 'Events Office'
                          : 'Events Office'
                      }</p>
                    )}
                  </div>
                )}

                <div className="workshop-field">
                  <strong>Created:</strong>
                  <p>{formatDate(workshop.createdAt)}</p>
                </div>

                {workshop.approvedAt && (
                  <div className="workshop-field">
                    <strong>Approved:</strong>
                    <p>{formatDate(workshop.approvedAt)}</p>
                  </div>
                )}

                {workshop.rejectedAt && (
                  <div className="workshop-field">
                    <strong>Rejected:</strong>
                    <p>{formatDate(workshop.rejectedAt)}</p>
                  </div>
                )}
              </div>

              <div className="workshop-actions">
                <Button
                  variant="secondary"
                  onClick={() => handleOpenEditModal(workshop)}
                  fullWidth
                >
                  <Icons.edit size={16} style={{ marginRight: '0.5rem' }} />
                  Edit Workshop
                </Button>
                <Button
                  variant="primary"
                  onClick={() => window.location.href = `/professor/workshops/${workshop._id || workshop.id}/participants`}
                  fullWidth
                  style={{ marginTop: '0.5rem' }}
                >
                  <Icons.people size={16} style={{ marginRight: '0.5rem' }} />
                  View Participants ({workshop.registeredCount || 0}/{workshop.capacity})
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Edit Workshop Modal */}
      {selectedWorkshop && (
        <Modal
          isOpen={showEditModal}
          onClose={handleCloseEditModal}
          title="Edit Workshop"
          description={`Edit details for ${selectedWorkshop.name}`}
          size="lg"
          closeOnOverlay={!updating}
        >
          <form onSubmit={handleSubmitEdit}>
            <Input
              label="Workshop Name"
              name="name"
              value={editFormData.name}
              onChange={handleEditFormChange}
              placeholder="Enter workshop name"
              error={editErrors.name}
              required
            />

            <Select
              label="Location"
              name="location"
              value={editFormData.location}
              onChange={handleEditFormChange}
              options={[
                { value: 'GUC Cairo', label: 'GUC Cairo' },
                { value: 'GUC Berlin', label: 'GUC Berlin' }
              ]}
              error={editErrors.location}
              required
            />

            <div className="form-row">
              <Input
                label="Start Date & Time"
                name="startDate"
                type="datetime-local"
                value={editFormData.startDate}
                onChange={handleEditFormChange}
                error={editErrors.startDate}
                required
              />
              <Input
                label="End Date & Time"
                name="endDate"
                type="datetime-local"
                value={editFormData.endDate}
                onChange={handleEditFormChange}
                error={editErrors.endDate}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="description" className="input-label">
                Description <span className="required">*</span>
              </label>
              <textarea
                id="description"
                name="description"
                value={editFormData.description}
                onChange={handleEditFormChange}
                placeholder="Enter workshop description"
                rows={4}
                className={`input ${editErrors.description ? 'input-error' : ''}`}
                required
              />
              {editErrors.description && (
                <span className="error-message">{editErrors.description}</span>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="fullAgenda" className="input-label">
                Full Agenda <span className="required">*</span>
              </label>
              <textarea
                id="fullAgenda"
                name="fullAgenda"
                value={editFormData.fullAgenda}
                onChange={handleEditFormChange}
                placeholder="Enter full agenda"
                rows={6}
                className={`input ${editErrors.fullAgenda ? 'input-error' : ''}`}
                required
              />
              {editErrors.fullAgenda && (
                <span className="error-message">{editErrors.fullAgenda}</span>
              )}
            </div>

            <Input
              label="Faculty Responsible"
              name="facultyResponsible"
              value={editFormData.facultyResponsible}
              onChange={handleEditFormChange}
              placeholder="e.g., MET, IET"
              error={editErrors.facultyResponsible}
              required
            />

            <div className="form-field">
              <label htmlFor="participatingProfessors" className="input-label">
                Participating Professors
              </label>
              <textarea
                id="participatingProfessors"
                name="participatingProfessors"
                value={editFormData.participatingProfessors}
                onChange={handleEditFormChange}
                placeholder="Enter professor names separated by commas"
                rows={3}
                className="input"
              />
              <p className="form-hint">Separate multiple professors with commas</p>
            </div>

            <div className="form-row">
              <Input
                label="Required Budget ($)"
                name="requiredBudget"
                type="number"
                step="0.01"
                min="0"
                value={editFormData.requiredBudget}
                onChange={handleEditFormChange}
                placeholder="Enter required budget"
                error={editErrors.requiredBudget}
                required
              />
              <div className="form-field">
                <label htmlFor="fundingSource" className="input-label">
                  Funding Source <span className="required">*</span>
                </label>
                <select
                  id="fundingSource"
                  name="fundingSource"
                  value={editFormData.fundingSource}
                  onChange={handleEditFormChange}
                  className={`input ${editErrors.fundingSource ? 'input-error' : ''}`}
                  required
                >
                  <option value="external">External</option>
                  <option value="GUC">GUC</option>
                </select>
                {editErrors.fundingSource && (
                  <span className="error-message">{editErrors.fundingSource}</span>
                )}
              </div>
            </div>

            <div className="form-row">
              <Input
                label="Price ($)"
                name="price"
                type="number"
                step="0.01"
                min="0"
                value={editFormData.price}
                onChange={handleEditFormChange}
                placeholder="Enter price (optional)"
                error={editErrors.price}
              />
              <Input
                label="Capacity"
                name="capacity"
                type="number"
                min="1"
                value={editFormData.capacity}
                onChange={handleEditFormChange}
                placeholder="Enter capacity"
                error={editErrors.capacity}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="extraRequiredResources" className="input-label">
                Extra Required Resources
              </label>
              <textarea
                id="extraRequiredResources"
                name="extraRequiredResources"
                value={editFormData.extraRequiredResources}
                onChange={handleEditFormChange}
                placeholder="Enter any extra required resources"
                rows={3}
                className="input"
              />
            </div>

            <Input
              label="Registration Deadline"
              name="registrationDeadline"
              type="datetime-local"
              value={editFormData.registrationDeadline}
              onChange={handleEditFormChange}
              error={editErrors.registrationDeadline}
              required
            />

            {editMessage.text && (
              <div className={`form-message form-message-${editMessage.type}`}>
                {editMessage.text}
              </div>
            )}

            <Modal.Footer>
              <Button
                type="button"
                variant="secondary"
                onClick={handleCloseEditModal}
                disabled={updating}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={updating}
                disabled={updating}
              >
                {updating ? 'Updating...' : 'Update Workshop'}
              </Button>
            </Modal.Footer>
          </form>
        </Modal>
      )}
    </div>
  );
};

export default MyWorkshopsPage;

