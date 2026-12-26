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
        <h1>E-Rickshaw Admin</h1>
        {error && <p role="alert" className="error">{error}</p>}
        <label className="field">
          Email
          <input
            className="input" type="email" autoComplete="username" required
            value={email} onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="field">
          Password
          <input
            className="input" type="password" autoComplete="current-password" required
            value={password} onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <button type="submit" className="button">Sign in</button>
      </form>
    </div>
  );
}
