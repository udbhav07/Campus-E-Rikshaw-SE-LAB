import React from 'react';
import { MapPin, Navigation } from 'lucide-react';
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
    <div className="animate-fade-in">
      <h2 style={{ marginBottom: '24px', fontSize: '28px', color: '#fff', letterSpacing: '-0.5px' }}>Where to?</h2>

      <LocationInput
        icon={<MapPin size={22} color="var(--primary)" />}
        placeholder="Enter Pickup or tap map"
        activeBorder="var(--primary)" activeBackground="rgba(0, 210, 255, 0.05)"
        isActive={selectingMode === 'pickup'} onActivate={() => setSelectingMode('pickup')}
        text={pickupText} onTextChange={setPickupText} onPlaceFound={choosePickup}
      />
      <LocationInput
        icon={<Navigation size={22} color="var(--danger)" />}
        placeholder="Enter Destination or tap map"
        activeBorder="var(--danger)" activeBackground="rgba(255, 0, 85, 0.05)"
        isActive={selectingMode === 'dropoff'} onActivate={() => setSelectingMode('dropoff')}
        text={dropoffText} onTextChange={setDropoffText} onPlaceFound={chooseDropoff}
      />

      <button className="btn-primary" onClick={onRequest} disabled={isSending}>
        {isSending ? 'Requesting...' : 'Request E-Rickshaw'}
      </button>
    </div>
  );
}
