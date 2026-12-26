import React from 'react';

// For each ride status: what the driver is doing now, and the button that moves the ride forward.
const STEP_BY_STATUS = {
  ACCEPTED: { title: 'Go to the pickup point', button: 'Mark arrived', nextStatus: 'ARRIVED' },
  ARRIVED: { title: 'Waiting at the pickup point', button: 'Start trip', nextStatus: 'ONGOING' },
  ONGOING: { title: 'Go to the destination', button: 'Complete trip', nextStatus: 'COMPLETED' },
};

/**
 * Shows the active ride, the button for its next step, and a cancel button until the trip starts.
 */
export default function ActiveRidePanel({ ride, onAdvance, onCancel }) {
  const { title, button, nextStatus } = STEP_BY_STATUS[ride.status];
  const canCancel = ride.status !== 'ONGOING';

  return (
    <div className="ride-card">
      <h2>{title}</h2>
      <p>Fare: ₹{ride.fare}</p>
      <button className="button" onClick={() => onAdvance(nextStatus)}>{button}</button>
      {canCancel && (
        <button className="button button-danger" onClick={onCancel}>Cancel ride</button>
      )}
    </div>
  );
}
