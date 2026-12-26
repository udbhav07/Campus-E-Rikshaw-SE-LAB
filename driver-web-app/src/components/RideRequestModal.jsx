import React from 'react';

/**
 * Asks the driver to accept or decline a new ride request.
 */
export default function RideRequestModal({ fare, onAccept, onDecline }) {
  return (
    <div className="ride-card">
      <h2>New ride request</h2>
      <p>A passenger nearby needs a ride.</p>
      <p>Fare: ₹{fare}</p>
      <div className="button-row">
        <button className="button button-secondary" onClick={onDecline}>Decline</button>
        <button className="button" onClick={onAccept}>Accept ride</button>
      </div>
    </div>
  );
}
