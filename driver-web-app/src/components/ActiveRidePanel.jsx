import React from 'react';

// For each ride status: what the driver is doing now, and the button that moves the ride forward.
const STEP_BY_STATUS = {
  ACCEPTED: { title: 'Navigating to Pickup', button: 'Mark Arrived', nextStatus: 'ARRIVED' },
  ARRIVED: { title: 'At Pickup', button: 'Start Trip', nextStatus: 'ONGOING' },
  ONGOING: { title: 'Driving to Destination', button: 'Complete Trip', nextStatus: 'COMPLETED' },
};

/**
 * Shows the active ride, the button for its next step, and a cancel button until the trip starts.
 */
export default function ActiveRidePanel({ ride, onAdvance, onCancel }) {
  const { title, button, nextStatus } = STEP_BY_STATUS[ride.status];
  const canCancel = ride.status !== 'ONGOING';

  return (
    <div className="ride-request-modal active-hud animate-fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h2 style={{ color: 'var(--primary)', fontSize: '24px' }}>{title}</h2>
        <span className="pulsing-dot" style={{ backgroundColor: '#00ff88', animation: 'pulse-green 1.5s infinite' }}></span>
      </div>

      <p style={{ color: '#fff', fontSize: '20px', fontWeight: '800' }}>Fare: ₹{ride.fare}</p>
      <p style={{ color: 'var(--text-muted)', marginBottom: '28px', fontSize: '16px' }}>Follow navigation. Please proceed safely.</p>

      <button className="btn-primary" onClick={() => onAdvance(nextStatus)}>{button}</button>
      {canCancel && (
        <button className="btn-decline-solid" style={{ width: '100%', marginTop: '12px' }} onClick={onCancel}>Cancel Ride</button>
      )}
    </div>
  );
}
