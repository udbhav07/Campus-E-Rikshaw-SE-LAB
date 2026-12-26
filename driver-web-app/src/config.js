// Distances you may want to tune. Smaller values look smoother but send more requests.

// The driver must move this far before the map and the server get the new location. Below about 5 m it is GPS noise.
export const LOCATION_UPDATE_METERS = 5;

// The driver must move this far before we ask for a new route. The free route server allows about 1 request a second.
export const ROUTE_UPDATE_METERS = 50;
