import React, { useState, useEffect } from 'react';
import { Clock, LogOut, User } from 'lucide-react';
import Login from './components/Login';
import Profile from './components/Profile';
import History from './components/History';
import RideBooking from './components/RideBooking';
import { useSocket } from './context/useSocket';
import { auth, onAuthStateChanged, signOut } from './firebaseConfig';

function App() {
  const { isConnected } = useSocket();
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [view, setView] = useState('map'); // 'map', 'profile', 'history'

  useEffect(() => {
    return onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
  }, []);

  if (authLoading) return <div className="loading">Loading...</div>;

  if (!user) return <Login />;

  return (
    <div className="app-container">
      {view === 'profile' && <Profile onClose={() => setView('map')} />}
      {view === 'history' && <History onClose={() => setView('map')} />}

      <header className="header">
        <span className="app-name">Campus E-Rickshaw</span>
        <span className={isConnected ? 'muted' : 'error'}>{isConnected ? 'Connected' : 'Offline'}</span>
        <button className="header-button" aria-label="History" onClick={() => setView('history')}>
          <Clock size={18} /> <span>History</span>
        </button>
        <button className="header-button" aria-label="Profile" onClick={() => setView('profile')}>
          <User size={18} /> <span>Profile</span>
        </button>
        <button className="header-button" aria-label="Log out" onClick={() => signOut(auth)}>
          <LogOut size={18} /> <span>Log out</span>
        </button>
      </header>

      <main className="main">
        <RideBooking />
      </main>
    </div>
  );
}

export default App;
