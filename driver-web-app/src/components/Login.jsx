import React, { useState } from 'react';
import { auth, signInWithEmailAndPassword } from '../firebaseConfig';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const handleAuth = async (e) => {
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
      <div className="login-card">
        <h1>E-Rickshaw Driver</h1>
        {error && <p className="error" role="alert">{error}</p>}

        <form className="form" onSubmit={handleAuth}>
          <label className="field">
            Email
            <input
              className="input" type="email" autoComplete="username" required
              value={email} onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <div className="field">
            <label htmlFor="password">Password</label>
            <div className="password-row">
              <input
                id="password" className="input" type={showPassword ? 'text' : 'password'} required
                value={password} onChange={(e) => setPassword(e.target.value)}
              />
              <button type="button" className="link-button" onClick={() => setShowPassword(!showPassword)}>
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>
          <button type="submit" className="button">Sign in</button>
        </form>

        <p className="muted">Accounts are created by the campus admin.</p>
      </div>
    </div>
  );
}
