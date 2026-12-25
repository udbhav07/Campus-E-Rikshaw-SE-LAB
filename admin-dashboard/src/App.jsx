import React, { useEffect, useState } from 'react';
import Login from './Login';
import Dashboard from './Dashboard';
import MessageScreen from './MessageScreen';
import { SocketProvider } from './context/SocketContext';
import { api } from './api';
import { auth, onAuthStateChanged } from './firebaseConfig';

/**
 * Lets only admins reach the dashboard. The backend checks the role again on every request.
 */
export default function App() {
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState(null); // the Firebase login
  const [profile, setProfile] = useState(null); // our own user, which has the role
  const [error, setError] = useState('');

  useEffect(() => {
    return onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setProfile(null);
      setError('');

      if (currentUser) {
        setIsLoading(true);
        try {
          setProfile(await api('/api/user/me'));
        } catch (err) {
          setError(err.message);
        }
      }
      setIsLoading(false);
    });
  }, []);

  if (isLoading) return <div className="content-padding">Loading...</div>;
  if (!user) return <Login />;
  if (error) return <MessageScreen title="Could not open the dashboard" message={error} />;
  if (profile?.role !== 'ADMIN') {
    return <MessageScreen title="Not an admin" message={`${user.email} does not have access to this dashboard.`} />;
  }

  return (
    <SocketProvider>
      <Dashboard />
    </SocketProvider>
  );
}
