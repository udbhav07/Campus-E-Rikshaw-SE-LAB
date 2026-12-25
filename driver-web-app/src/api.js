import { auth } from './firebaseConfig';

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

/**
 * Calls the backend as the logged-in user and returns the parsed JSON.
 * Throws an Error with the server's message when the request fails.
 */
export async function api(path, { method = 'GET', body } = {}) {
  // Ask for the token on every call: Firebase refreshes it when it is about to expire (after 1 hour).
  const token = await auth.currentUser.getIdToken();

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: body && JSON.stringify(body),
  });

  // A crashed proxy or server may answer with something that is not JSON.
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.message || res.statusText);
  return data;
}
