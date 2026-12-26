import React from 'react';
import LocationInput from './LocationInput';

/**
 * Lets the passenger choose a pickup and a destination, then request a ride.
 */
export default function BookingForm({
  pickupText, setPickupText, choosePickup,
  dropoffText, setDropoffText, chooseDropoff,
  selectingMode, setSelectingMode,
  isSending, onRequest,
}) {
  return (
    <>
      <h2>Book a ride</h2>

      <LocationInput
        dotClass="dot-pickup" placeholder="Enter pickup or tap map"
        isActive={selectingMode === 'pickup'} onActivate={() => setSelectingMode('pickup')}
        text={pickupText} onTextChange={setPickupText} onPlaceFound={choosePickup}
      />
      <LocationInput
        dotClass="dot-dropoff" placeholder="Enter destination or tap map"
        isActive={selectingMode === 'dropoff'} onActivate={() => setSelectingMode('dropoff')}
        text={dropoffText} onTextChange={setDropoffText} onPlaceFound={chooseDropoff}
      />

      <button className="button" onClick={onRequest} disabled={isSending}>
        {isSending ? 'Requesting...' : 'Request e-rickshaw'}
      </button>
    </>
  );
}
