// Place names come from Photon, a free OpenStreetMap search that allows searching while typing.
const PHOTON_URL = 'https://photon.komoot.io';
const NEARBY_RADIUS_KM = 1;
const MAX_NEARBY_PLACES = 50; // Photon never returns more than this
const MAX_SEARCH_RESULTS = 10;
const SEARCH_AREA_DEGREES = 0.1; // about 10 km in every direction

const toPlace = ({ properties, geometry: { coordinates: [lng, lat] } }) => ({
  name: properties.name,
  area: [properties.street, properties.city].filter(Boolean).join(', '),
  lat,
  lng,
});

async function fetchPlaces(path, params, signal) {
  const res = await fetch(`${PHOTON_URL}${path}?${new URLSearchParams({ lang: 'en', ...params })}`, { signal });
  if (!res.ok) throw new Error('Place search failed');
  const { features } = await res.json();
  return removeRepeatedNames(features.filter((feature) => feature.properties.name).map(toPlace));
}

/**
 * Keeps the first place of each name. A railway station, for example, is listed once per platform.
 */
export function removeRepeatedNames(places) {
  const seenNames = new Set();
  return places.filter(({ name }) => {
    if (seenNames.has(name)) return false;
    seenNames.add(name);
    return true;
  });
}

/**
 * Returns the named places around a position, closest first.
 */
export function fetchNearbyPlaces({ lat, lng }, signal) {
  return fetchPlaces('/reverse', { lat, lon: lng, radius: NEARBY_RADIUS_KM, limit: MAX_NEARBY_PLACES }, signal);
}

/**
 * Searches for places by name, only in the area around a position.
 */
export function searchPlaces(query, { lat, lng }, signal) {
  const searchArea = [
    lng - SEARCH_AREA_DEGREES, lat - SEARCH_AREA_DEGREES,
    lng + SEARCH_AREA_DEGREES, lat + SEARCH_AREA_DEGREES,
  ].join(',');
  return fetchPlaces('/api/', { q: query, lat, lon: lng, bbox: searchArea, limit: MAX_SEARCH_RESULTS }, signal);
}
