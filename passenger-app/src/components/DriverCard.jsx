import React from 'react';

const TEXT_BY_STATUS = {
  ACCEPTED: { title: 'Driver En Route!', hint: 'Sit tight. Your driver is on the way to the pickup point.' },
  ARRIVED: { title: 'Driver Has Arrived!', hint: 'Your driver is waiting at the pickup point.' },
  ONGOING: { title: 'On Your Way!', hint: 'Enjoy the ride. Your driver will mark it complete when you arrive.' },
};

/**
 * Shows the assigned driver, the fare and how far along the ride is.
 */
export default function DriverCard({ ride, driver, onCancel }) {
  const { title, hint } = TEXT_BY_STATUS[ride.status];
  const canCancel = ride.status !== 'ONGOING';

  return (
    <div className="animate-fade-in" style={{ padding: '12px 0' }}>
      <h3 style={{ color: 'var(--primary)', marginBottom: '20px', fontSize: '24px', display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span className="pulsing-dot" style={{ width: 10, height: 10 }}></span> {title}
      </h3>
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', background: 'var(--secondary-bg)', padding: '20px', borderRadius: '20px', border: '1px solid rgba(255,255,255,0.05)' }}>
        <div style={{ width: '60px', height: '60px', borderRadius: '50%', background: 'linear-gradient(135deg, #00d2ff, #3a86ff)', display: 'flex', justifyContent: 'center', alignItems: 'center', color: '#fff', fontSize: '24px', fontWeight: 'bold' }}>
          {driver.name.charAt(0).toUpperCase()}
        </div>
        <div>
          <h4 style={{ fontSize: '20px', fontWeight: '700' }}>{driver.name}</h4>
          <p style={{ color: 'var(--text-muted)', fontSize: '15px', marginTop: '4px' }}>Vehicle: <span style={{ color: '#fff' }}>{driver.vehicle || 'Not provided'}</span></p>
          <p style={{ color: 'var(--text-muted)', fontSize: '15px', marginTop: '4px' }}>Fare: <span style={{ color: '#fff' }}>₹{ride.fare}</span></p>
        </div>
      </div>
      <p style={{ marginTop: '20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '15px' }}>{hint}</p>
      {canCancel && (
        <button className="btn-decline" style={{ marginTop: '24px' }} onClick={onCancel}>
          Cancel Trip
        </button>
      )}
    </div>
  );
}
