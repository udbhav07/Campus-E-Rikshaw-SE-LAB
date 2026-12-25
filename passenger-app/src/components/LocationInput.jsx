import React from 'react';

// Looks up a place name with OpenStreetMap's Nominatim service. Returns undefined when nothing matches.
const searchLocation = async (query) => {
  const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}`);
  if (!res.ok) throw new Error('Place search failed');
  const places = await res.json();
  return places[0];
};

/**
 * A text box that searches for a place when the user presses Enter.
 */
export default function LocationInput({
  icon, placeholder, activeBorder, activeBackground,
  isActive, onActivate, text, onTextChange, onPlaceFound,
}) {
  const handleKeyDown = async (e) => {
    if (e.key !== 'Enter' || !text.trim()) return;
    try {
      const place = await searchLocation(text);
      if (!place) return alert('Location not found');
      onPlaceFound({ lat: parseFloat(place.lat), lng: parseFloat(place.lon) }, place.display_name);
    } catch (err) {
      console.error(err);
      alert('Could not search for places. Tap the map instead.');
    }
  };

  return (
    <div
      className="input-group"
      style={{ borderColor: isActive ? activeBorder : 'var(--panel-border)', background: isActive ? activeBackground : '' }}
      onClick={onActivate}
    >
      {icon}
      <input
        type="text"
        placeholder={placeholder}
        value={text}
        onChange={(e) => onTextChange(e.target.value)}
        onKeyDown={handleKeyDown}
      />
    </div>
  );
}
