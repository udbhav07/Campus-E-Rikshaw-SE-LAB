import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { api } from '../api';

export default function History({ onClose }) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/api/rides/history')
      .then(setHistory)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="page">
      <header className="header">
        <h1 className="app-name">Ride history</h1>
        <button className="header-button" aria-label="Close" onClick={onClose}>
          <X size={20} />
        </button>
      </header>

      <div className="page-content">
        {loading && <p>Loading history...</p>}
        {error && <p className="error">{error}</p>}
        {!loading && !error && history.length === 0 && <p className="muted">No rides yet.</p>}

        <ul className="ride-list">
          {history.map((ride) => (
            <li key={ride._id}>
              <div>
                <p>{new Date(ride.createdAt).toLocaleDateString()}</p>
                <p className="muted">
                {ride.driverId ? `Driver: ${ride.driverId.name} (${ride.driverId.campusId || 'no vehicle'})` : 'No driver'}
                </p>
              </div>
              <div>
                <p>₹{ride.fare}</p>
                <p className={ride.status === 'CANCELLED' ? 'ride-status error' : 'ride-status muted'}>{ride.status}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
