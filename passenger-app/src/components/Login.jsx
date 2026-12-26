import React, { useState } from 'react';
import { auth, signInWithEmailAndPassword, createUserWithEmailAndPassword } from '../firebaseConfig';
import { api } from '../api';

export default function Login() {
  const [isRegistering, setIsRegistering] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const handleAuth = async (e) => {
    e.preventDefault();
    setError('');
    if (isRegistering && !name.trim()) return setError('Please provide your full name');

    try {
      if (!isRegistering) {
        await signInWithEmailAndPassword(auth, email, password);
        return;
      }
      await createUserWithEmailAndPassword(auth, email, password);
      // The backend creates our user on this first request; Firebase only knows the email, so send the name.
      await api('/api/user/me', { method: 'PUT', body: { name } })
        // This form is already gone by now, so an error message inside it would not be seen.
        .catch(() => alert('Your account was created, but your name was not saved. Please set it in your profile.'));
    } catch (err) {
      setError(err.message.replace('Firebase:', '').trim());
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <h1>Campus E-Rickshaw</h1>
        <p className="muted">{isRegistering ? 'Create an account to book rides.' : 'Sign in to book a ride.'}</p>
        {error && <p className="error" role="alert">{error}</p>}

        <form className="form" onSubmit={handleAuth}>
          {isRegistering && (
            <label className="field">
              Full name
              <input
                className="input" type="text" autoComplete="name" required
                value={name} onChange={(e) => setName(e.target.value)}
              />
            </label>
          )}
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
          <button type="submit" className="button">{isRegistering ? 'Create account' : 'Sign in'}</button>
        </form>

        <p>
          {isRegistering ? 'Already have an account? ' : 'New here? '}
          <button className="link-button" onClick={() => setIsRegistering(!isRegistering)}>
            {isRegistering ? 'Sign in' : 'Create an account'}
          </button>
        </p>
      </div>
    </div>
  );
}
