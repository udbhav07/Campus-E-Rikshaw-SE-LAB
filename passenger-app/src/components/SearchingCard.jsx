import React from 'react';

/**
 * Shown while we wait for a driver to accept the ride.
 */
export default function SearchingCard({ fare, onCancel }) {
  return (
    <div className="animate-fade-in" style={{ textAlign: 'center', padding: '24px 12px' }}>
      <div className="pulsing-dot" style={{ margin: '0 auto 24px auto', width: '32px', height: '32px' }}></div>
      <h3 style={{ fontSize: '22px', fontWeight: '800' }}>Locating E-Rickshaws...</h3>
      <p style={{ color: 'var(--text-muted)', marginTop: '8px', fontSize: '16px' }}>Broadcasting request to nearby drivers on campus</p>
      <p style={{ marginTop: '12px', marginBottom: '32px', fontSize: '18px', fontWeight: '700' }}>Fare: ₹{fare}</p>
      <button className="btn-decline" onClick={onCancel}>
        Cancel Request
      </button>
    </div>
  );
}
