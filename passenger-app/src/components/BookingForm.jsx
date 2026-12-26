import React, { useEffect, useState } from 'react';
import LocationInput from './LocationInput';
import { fetchNearbyPlaces } from '../placeSearch';

/**
 * Lets the passenger choose a pickup and a destination, then request a ride.
 */
export default function BookingForm({
  pickupText, onPickupTextChange, onPickupChosen,
  dropoffText, onDropoffTextChange, onDropoffChosen,
  selectingMode, setSelectingMode,
  searchCenter, onUseMyLocation, locationMessage,
  isSending, onRequest,
}) {
  const [nearbyPlaces, setNearbyPlaces] = useState([]);

  useEffect(() => {
    const request = new AbortController();
    fetchNearbyPlaces(searchCenter, request.signal)
      .then(setNearbyPlaces)
      .catch((err) => {
        if (!request.signal.aborted) console.error('Could not load nearby places:', err); // searching still works
      });
    return () => request.abort();
  }, [searchCenter]);

  return (
    <>
      <h2>Book a ride</h2>

      <LocationInput
        dotClass="dot-pickup" placeholder="Search pickup or tap map"
        isActive={selectingMode === 'pickup'} onActivate={() => setSelectingMode('pickup')}
        text={pickupText} onTextChange={onPickupTextChange} onPlaceChosen={onPickupChosen}
        nearbyPlaces={nearbyPlaces} searchCenter={searchCenter}
      />
      <LocationInput
        dotClass="dot-dropoff" placeholder="Search destination or tap map"
        isActive={selectingMode === 'dropoff'} onActivate={() => setSelectingMode('dropoff')}
        text={dropoffText} onTextChange={onDropoffTextChange} onPlaceChosen={onDropoffChosen}
        nearbyPlaces={nearbyPlaces} searchCenter={searchCenter}
      />

      <div>
        <button className="link-button" onClick={onUseMyLocation}>Use my location as pickup</button>
        {locationMessage && <p className="muted" role="status">{locationMessage}</p>}
      </div>

      <button className="button" onClick={onRequest} disabled={isSending}>
        {isSending ? 'Requesting...' : 'Request e-rickshaw'}
      </button>
    </>
  );
}
