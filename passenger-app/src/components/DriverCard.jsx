import React from 'react';

const TEXT_BY_STATUS = {
  ACCEPTED: { title: 'Driver is on the way', hint: 'Please wait at the pickup point.' },
  ARRIVED: { title: 'Driver has arrived', hint: 'Your driver is waiting at the pickup point.' },
  ONGOING: { title: 'Trip in progress', hint: 'Your driver will end the trip when you arrive.' },
};

/**
 * Shows the assigned driver, the fare and how far along the ride is.
 */
export default function DriverCard({ ride, driver, onCancel }) {
  const { title, hint } = TEXT_BY_STATUS[ride.status];

  return (
    <>
      <h2>{title}</h2>
      <p className="muted">{hint}</p>
      <div>
        <p>Driver: {driver.name}</p>
        <p>Vehicle: {driver.vehicle || 'Not provided'}</p>
        <p>Fare: ₹{ride.fare}</p>
      </div>
      <button className="button button-danger" onClick={onCancel}>Cancel trip</button>
    </>
  );
}
