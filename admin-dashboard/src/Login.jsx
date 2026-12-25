import React, { useState } from 'react';
import { auth, signInWithEmailAndPassword } from './firebaseConfig';

/**
 * The admin sign-in form. There is no sign-up: admins are promoted in the database.
 */
export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      setError(err.message.replace('Firebase:', '').trim());
    }
  };

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={handleLogin}>
        <h1>Campus<span style={{ color: 'var(--primary)' }}>Admin</span></h1>
        {error && <p role="alert" style={{ color: 'var(--danger)' }}>{error}</p>}
        <input
          type="email" placeholder="Email Address" aria-label="Email Address" autoComplete="username" required
          value={email} onChange={(e) => setEmail(e.target.value)}
        />
        <input
          type="password" placeholder="Password" aria-label="Password" autoComplete="current-password" required
          value={password} onChange={(e) => setPassword(e.target.value)}
        />
        <button type="submit" className="login-button">Sign In</button>
      </form>
    </div>
  );
}
