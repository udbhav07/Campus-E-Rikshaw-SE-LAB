import React from 'react';

/**
 * Shown while we wait for a driver to accept the ride.
 */
export default function SearchingCard({ fare, onCancel }) {
  return (
    <>
      <h2>Looking for a driver...</h2>
      <p className="muted">Your request was sent to nearby drivers.</p>
      <p>Fare: ₹{fare}</p>
      <button className="button button-danger" onClick={onCancel}>Cancel request</button>
    </>
  );
}
