import React, { useEffect, useRef, useState } from 'react';
import 'bootstrap/dist/css/bootstrap.min.css';
import './app.css';
import { BrowserRouter, Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { Dashboard } from './dashboard/dashboard';
import { Budget } from './budget/budget';
import { Goals } from './goals/goals';
import { About } from './about/about';
import {
  connectLiveUpdates,
  subscribeLiveUpdates,
  USER_DATA_UPDATED_EVENT,
} from './data/liveUpdates';

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMessage, setAuthMessage] = useState('');
  const [liveUpdateStatus, setLiveUpdateStatus] = useState('');
  const [liveUpdateMessage, setLiveUpdateMessage] = useState('');
  const authWindowRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      try {
        const response = await fetch('/api/auth/me');
        if (response.status === 401) return;
        if (!response.ok) {
          throw new Error(`Unable to restore your session (${response.status}).`);
        }

        const user = await response.json();
        const userData = await fetchUserData();
        if (!cancelled) {
          setCurrentUser({
            email: user.email,
            displayName: userData.profileName || user.email.split('@')[0],
          });
        }
      } catch (error) {
        if (!cancelled) setAuthMessage(error.message);
      } finally {
        if (!cancelled) setAuthLoading(false);
      }
    }

    restoreSession();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!currentUser) {
      setLiveUpdateStatus('');
      setLiveUpdateMessage('');
      return undefined;
    }

    const unsubscribe = subscribeLiveUpdates((event) => {
      if (event.type === 'connection') {
        setLiveUpdateStatus(event.status);
      } else if (event.type === 'userDataUpdated') {
        window.dispatchEvent(new Event(USER_DATA_UPDATED_EVENT));
        setLiveUpdateMessage('Your budget was updated in another signed-in session.');
      } else if (event.type === 'sessionEnded') {
        setCurrentUser(null);
        setAuthMessage('Your session ended in another tab. Sign in again to continue.');
      }
    });
    const disconnect = connectLiveUpdates();

    return () => {
      unsubscribe();
      disconnect();
    };
  }, [currentUser?.email]);

  function beginSession(email, displayName) {
    setCurrentUser({ email, displayName });
    setAuthMessage('');
    authWindowRef.current?.hidePopover();
  }

  async function handleSignIn(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const email = formData.get('email').trim().toLowerCase();
    const password = formData.get('password');
    setAuthMessage('');

    try {
      const user = await requestAuthentication('/api/auth/login', email, password);
      const userData = await fetchUserData();
      beginSession(user.email, userData.profileName || user.email.split('@')[0]);
    } catch (error) {
      setAuthMessage(`Error: ${error.message}`);
    }
  }

  async function handleCreateAccount(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const displayName = formData.get('displayName').trim();
    const email = formData.get('email').trim().toLowerCase();
    const password = formData.get('password');
    setAuthMessage('');

    try {
      const user = await requestAuthentication('/api/auth/create', email, password);
      await saveDisplayName(displayName);
      beginSession(user.email, displayName);
    } catch (error) {
      setAuthMessage(`Error: ${error.message}`);
    }
  }

  async function handleSignOut() {
    setAuthMessage('');
    try {
      const response = await fetch('/api/auth/logout', { method: 'delete' });
      if (!response.ok) {
        throw new Error(`Logout failed (${response.status}).`);
      }
    } catch (error) {
      setAuthMessage(`Error: ${error.message}`);
    } finally {
      setCurrentUser(null);
    }
  }

  return (
    <BrowserRouter>
      <div className="body">
        <header className="site-header">
          <h1>Spend Horizon</h1>
          <img src="/horizon.svg" alt="A sunset over a distant horizon" width="400" />
          <nav className="site-nav" aria-label="Primary navigation">
            <ul>
              {currentUser && (
                <>
                  <li><NavLink to="/">Dashboard</NavLink></li>
                  <li><NavLink to="/budget">Budget</NavLink></li>
                  <li><NavLink to="/goals">Goals</NavLink></li>
                </>
              )}
              <li><NavLink to="/about">About</NavLink></li>
            </ul>
            {authLoading ? (
              <span>Checking session...</span>
            ) : currentUser ? (
              <button className="auth-trigger" type="button" onClick={handleSignOut}>Sign out</button>
            ) : (
              <button className="auth-trigger" type="button" popoverTarget="auth-window" popoverTargetAction="show">
                Sign in
              </button>
            )}
            {currentUser && (
              <span className="live-update-status" role="status" aria-live="polite">
                {liveUpdateMessage || `Live updates ${liveUpdateStatus || 'connecting'}.`}
              </span>
            )}
          </nav>
        </header>

        {!currentUser && (
          <div className="auth-window" id="auth-window" popover="auto" ref={authWindowRef}>
            <div className="auth-window-heading">
              <h2>Sign in</h2>
              <button className="auth-close" type="button" popoverTarget="auth-window" popoverTargetAction="hide">Close</button>
            </div>
            <p className="auth-note">Sign in with your Spend Horizon account.</p>
            <form className="login-card" onSubmit={handleSignIn}>
              <label htmlFor="sign-in-email">Email</label>
              <input id="sign-in-email" name="email" type="email" autoComplete="email" required />
              <label htmlFor="sign-in-password">Password</label>
              <input id="sign-in-password" name="password" type="password" autoComplete="current-password" required />
              <button type="submit">Sign in</button>
            </form>
            {authMessage && <p className="auth-message" role="alert">{authMessage}</p>}
            <details className="create-account">
              <summary>New here? Create an account</summary>
              <form onSubmit={handleCreateAccount}>
                <label htmlFor="new-user-name">Name</label>
                <input id="new-user-name" name="displayName" type="text" autoComplete="name" required />
                <label htmlFor="new-user-email">Email</label>
                <input id="new-user-email" name="email" type="email" autoComplete="email" required />
                <label htmlFor="new-user-password">Password</label>
                <input id="new-user-password" name="password" type="password" autoComplete="new-password" minLength={8} required />
                <button type="submit">Create account</button>
              </form>
            </details>
          </div>
        )}

        <Routes>
          <Route path="/" element={authLoading ? <SessionLoading /> : currentUser ? <Dashboard displayName={currentUser.displayName} userId={currentUser.email} /> : <LoginPrompt />} />
          <Route path="/budget" element={authLoading ? <SessionLoading /> : currentUser ? <Budget userId={currentUser.email} /> : <Navigate to="/" replace />} />
          <Route path="/goals" element={authLoading ? <SessionLoading /> : currentUser ? <Goals userId={currentUser.email} /> : <Navigate to="/" replace />} />
          <Route path="/about" element={<About />} />
          <Route path="*" element={<NotFound />} />
        </Routes>

        <footer>
          <p>Spend Horizon &copy; 2026</p>
          <p>Alex Rollins</p>
          <p>GitHub repository: <a href="https://github.com/alexrollins2003-commits/2026startup">GitHub Link</a></p>
        </footer>
      </div>
    </BrowserRouter>
  );
}

async function requestAuthentication(endpoint, email, password) {
  const response = await fetch(endpoint, {
    method: 'post',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) {
    const body = await response.json();
    throw new Error(body.msg || `Authentication failed (${response.status}).`);
  }

  return response.json();
}

async function fetchUserData() {
  const response = await fetch('/api/data');
  if (!response.ok) {
    const body = await response.json();
    throw new Error(body.msg || `Unable to load account data (${response.status}).`);
  }

  return response.json();
}

async function saveDisplayName(displayName) {
  const userData = await fetchUserData();
  const response = await fetch('/api/data', {
    method: 'put',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...userData, profileName: displayName }),
  });
  if (!response.ok) {
    const body = await response.json();
    throw new Error(body.msg || `Unable to save profile (${response.status}).`);
  }
}

function LoginPrompt() {
  return (
    <main className="login-prompt">
      <div className="landing-copy">
        <h2>Welcome to Spend Horizon</h2>
        <p>Plan your spending, track expenses, and make progress toward savings goals.</p>
        <button className="auth-trigger" type="button" popoverTarget="auth-window" popoverTargetAction="show">
          Sign in or create account
        </button>
      </div>
      <section className="landing-preview" aria-labelledby="landing-preview-title">
        <div className="landing-preview-heading">
          <h2 id="landing-preview-title">A sample monthly snapshot</h2>
          <span className="landing-sample-label">Example data</span>
        </div>
        <div className="landing-summary-grid">
          <div className="landing-summary-card">
            <span>Income</span>
            <strong>$3,200</strong>
          </div>
          <div className="landing-summary-card">
            <span>Spent</span>
            <strong>$1,860</strong>
          </div>
          <div className="landing-summary-card">
            <span>Saved toward goals</span>
            <strong>$640</strong>
          </div>
        </div>
        <div className="landing-category-preview">
          <div><span>Dining budget</span><strong>$320 of $500</strong></div>
          <progress aria-label="Dining budget used" value="320" max="500" />
        </div>
        <p className="landing-preview-note">These sample figures are illustrative and are not account data.</p>
      </section>
    </main>
  );
}

function SessionLoading() {
  return <main className="login-prompt"><p>Checking your session...</p></main>;
}

function NotFound() {
  return <main>404: Return to sender. Address unknown.</main>;
}