import React, { useState } from 'react';
import LogoutButton from '../components/LogoutButton';
import { vendorAPI } from '../services/api';

const VendorDashboard = () => {
  const [bazaars, setBazaars] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showList, setShowList] = useState(false);

  const handleToggleUpcoming = async () => {
    // If visible, hide and return
    if (showList) {
      setShowList(false);
      return;
    }

    // Otherwise, show; fetch only if we don't have data yet
    setShowList(true);
    if (bazaars && bazaars.length > 0) return;

    try {
      setError('');
      setLoading(true);
      const data = await vendorAPI.getUpcomingBazaars();
      setBazaars(data.results || []);
    } catch (e) {
      setError(e.message || 'Failed to load bazaars');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (d) => new Date(d).toLocaleString();

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div className="header-info">
          <h1>Vendor Dashboard</h1>
          <p>Welcome!</p>
        </div>
        <LogoutButton />
      </header>

      <main className="dashboard-main">
        <div className="content-section">
          <div className="section-header">
            <button onClick={handleToggleUpcoming} className="action-btn primary">Upcoming Bazaars</button>
          </div>

          {loading && <p>Loading...</p>}
          {error && <p style={{ color: 'crimson' }}>{error}</p>}
          {showList && !loading && !error && (
            bazaars.length === 0 ? (
              <p>No upcoming bazaars.</p>
            ) : (
              <div className="event-list">
                {bazaars.map(b => (
                  <div key={b._id} className="event-card">
                    <h4>{b.name}</h4>
                    <p><strong>Location:</strong> {b.location}</p>
                    <p><strong>Starts:</strong> {formatDate(b.startDate)}</p>
                    <p><strong>Ends:</strong> {formatDate(b.endDate)}</p>
                    <p><strong>Register by:</strong> {formatDate(b.registrationDeadline)}</p>
                    <p>{b.description}</p>
                  </div>
                ))}
              </div>
            )
          )}
        </div>
      </main>
    </div>
  );
};

export default VendorDashboard;