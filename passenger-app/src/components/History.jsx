import React, { useState, useEffect } from 'react';
import { Clock, X, MapPin, Navigation } from 'lucide-react';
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
    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, background: 'var(--bg-color)', zIndex: 2000, display: 'flex', flexDirection: 'column' }}>
        <div className="top-header" style={{ position: 'relative', top: 0, left: 0, right: 0, padding: '20px', background: 'var(--panel-bg)', borderBottom: '1px solid var(--panel-border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '20px', fontWeight: 'bold' }}>
                <Clock color="var(--primary)" /> Ride History
            </div>
            <X size={24} style={{ cursor: 'pointer' }} onClick={onClose} />
        </div>

        <div style={{ padding: '32px', maxWidth: '600px', margin: '0 auto', width: '100%', overflowY: 'auto' }}>
            {loading && <p>Loading history...</p>}
            {error && <p style={{ color: 'var(--danger)' }}>{error}</p>}
            {!loading && !error && history.length === 0 && <p style={{ color: 'var(--text-muted)' }}>No rides found.</p>}
            {history.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {history.map(ride => (
                        <div key={ride._id} className="glass-panel" style={{ padding: '20px', borderRadius: '16px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
                                <span style={{ fontWeight: 'bold', fontSize: '14px', color: 'var(--text-muted)' }}>
                                    {new Date(ride.createdAt).toLocaleDateString()}
                                </span>
                                <span style={{ 
                                    padding: '4px 8px', borderRadius: '8px', fontSize: '12px', fontWeight: 'bold',
                                    background: ride.status === 'COMPLETED' ? 'rgba(0,223,130,0.1)' : 'rgba(255,71,87,0.1)',
                                    color: ride.status === 'COMPLETED' ? '#00df82' : '#ff4757'
                                }}>
                                    {ride.status}
                                </span>
                            </div>
                            
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                                <MapPin size={16} color="var(--primary)" />
                                <span>Pickup: Campus Coordinates</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                                <Navigation size={16} color="#ff4757" />
                                <span>Dropoff: Campus Coordinates</span>
                            </div>

                            <div style={{ borderTop: '1px solid var(--panel-border)', paddingTop: '12px', color: 'var(--text-muted)', fontSize: '14px' }}>
                                {ride.driverId ? `Driver: ${ride.driverId.name} (${ride.driverId.campusId || 'EV'})` : 'Driver: Unassigned'}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    </div>
  );
}
