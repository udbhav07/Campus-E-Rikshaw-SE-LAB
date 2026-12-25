import React from 'react';

/**
 * Asks the driver to accept or decline a new ride request.
 */
export default function RideRequestModal({ fare, onAccept, onDecline }) {
  return (
    <div className="ride-request-modal animate-fade-in">
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
        <div className="pulsing-dot" style={{ backgroundColor: 'var(--danger)', animation: 'pulse-green 1s infinite' }}></div>
        <h2 style={{ color: 'var(--danger)' }}>URGENT: Request</h2>
      </div>
      <p style={{ color: 'var(--text-main)', fontSize: '18px', fontWeight: '500' }}>Passenger is requesting a campus pickup nearby.</p>
      <p style={{ color: 'var(--text-main)', fontSize: '18px', fontWeight: '700', marginTop: '8px' }}>Fare: ₹{fare}</p>

      <div className="action-buttons">
        <button className="btn-decline-solid" onClick={onDecline}>Decline</button>
        <button className="btn-accept" onClick={onAccept}>ACCEPT RIDE</button>
      </div>
    </div>
  );
}
