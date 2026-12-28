'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import '@/app/login/login.css';

function validEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export default function AdminLogin() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [emailBad, setEmailBad] = useState(false);
  const [passwordBad, setPasswordBad] = useState(false);
  const [authError, setAuthError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetBad, setResetBad] = useState(false);
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  useEffect(() => {
    if (!forgotOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setForgotOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [forgotOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const trimmedEmail = email.trim();
    const isEmailBad = !validEmail(trimmedEmail);
    const isPasswordBad = password.length < 6;
    setEmailBad(isEmailBad);
    setPasswordBad(isPasswordBad);
    setAuthError('');
    if (isEmailBad || isPasswordBad) return;

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmedEmail, password, remember }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Invalid email address or password.');
        setSubmitting(false);
        return;
      }
      router.push('/');
      router.refresh();
    } catch {
      setAuthError('Could not connect to authentication service.');
      setSubmitting(false);
    }
  };

  const handleResetSubmit = () => {
    const bad = !validEmail(resetEmail.trim());
    setResetBad(bad);
    if (!bad) {
      setForgotOpen(false);
      showToast(
        'Please contact your Earth Villas administrator to reset your password.'
      );
    }
  };

  return (
    <div className="ev-login">
      <div className="page">
        <aside className="visual" aria-label="Earth Villas brand panel">
          <div className="brand">
            <div className="brand-mark">E</div>
            <div>
              <div className="brand-name">EARTH VILLAS</div>
              <div className="brand-sub">BY BOOKING VAULT</div>
            </div>
          </div>
          <div className="visual-content">
            <div className="eyebrow">Private stays · Thoughtfully selected</div>
            <h1>
              A considered
              <br />
              collection. <em>One</em>
              <br />
              place to manage.
            </h1>
            <p className="visual-copy">
              Welcome to your Earth Villas workspace. Keep every private villa
              and resort stay organised, up to date and ready to be discovered.
            </p>
          </div>
          <div className="artwork" aria-hidden="true">
            <svg
              viewBox="0 0 430 300"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path d="M5 267H425" stroke="#D3B39A" strokeOpacity=".48" />
              <path
                d="M18 266C62 231 88 223 132 240C166 253 185 227 222 218C268 207 291 228 333 212C368 199 397 212 424 193"
                stroke="#D3B39A"
                strokeOpacity=".35"
                strokeWidth="1.2"
              />
              <path
                d="M42 267V180L119 131L197 180V267"
                stroke="#E9DDCE"
                strokeOpacity=".85"
                strokeWidth="1.4"
              />
              <path
                d="M27 180L119 119L211 180"
                stroke="#D99A78"
                strokeWidth="1.7"
              />
              <path
                d="M57 171V267M181 171V267M83 267V205H155V267"
                stroke="#E9DDCE"
                strokeOpacity=".65"
              />
              <path
                d="M93 205V267M145 205V267M83 205H155"
                stroke="#D99A78"
                strokeOpacity=".75"
              />
              <path
                d="M238 267V194L292 159L348 194V267"
                stroke="#E9DDCE"
                strokeOpacity=".58"
              />
              <path
                d="M226 195L292 149L361 195"
                stroke="#D99A78"
                strokeOpacity=".85"
                strokeWidth="1.4"
              />
              <path
                d="M263 267V211H322V267M292 211V267"
                stroke="#E9DDCE"
                strokeOpacity=".6"
              />
              <path
                d="M18 267C25 243 25 225 18 207M18 228C4 218 1 204 4 192M18 236C33 226 39 211 36 197"
                stroke="#A9B5A5"
                strokeOpacity=".8"
              />
              <path
                d="M387 267C394 238 394 217 386 193M386 220C371 211 367 197 369 184M388 232C405 220 411 205 408 190"
                stroke="#A9B5A5"
                strokeOpacity=".8"
              />
              <circle
                cx="342"
                cy="64"
                r="24"
                stroke="#D99A78"
                strokeOpacity=".45"
              />
              <circle
                cx="342"
                cy="64"
                r="35"
                stroke="#D99A78"
                strokeOpacity=".2"
              />
              <path
                d="M335 64H349M342 57V71"
                stroke="#D99A78"
                strokeOpacity=".75"
              />
            </svg>
          </div>
          <div className="visual-foot">
            <span>Earth Villas · Admin workspace</span>
            <span>Stay thoughtfully</span>
          </div>
        </aside>

        <main className="login-side">
          <section className="login-wrap" aria-labelledby="loginHeading">
            <div className="mobile-brand">
              <div className="brand-mark">E</div>
              <div>
                <div className="brand-name">EARTH VILLAS</div>
                <div className="brand-sub">BY BOOKING VAULT · ADMIN</div>
              </div>
            </div>
            <div className="login-kicker">Workspace access</div>
            <h2 id="loginHeading">Welcome back.</h2>
            <p className="intro">
              Sign in to manage your properties, destinations and guest
              enquiries.
            </p>

            <form className="form" onSubmit={handleSubmit} noValidate>
              <div className="form-top">
                <div className="form-title">Admin sign in</div>
                <div className="secure">
                  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <rect
                      x="3"
                      y="7"
                      width="10"
                      height="7"
                      rx="1"
                      stroke="currentColor"
                      strokeWidth="1.3"
                    />
                    <path
                      d="M5 7V4.8a3 3 0 0 1 6 0V7"
                      stroke="currentColor"
                      strokeWidth="1.3"
                      strokeLinecap="round"
                    />
                  </svg>
                  Secure access
                </div>
              </div>

              {authError && <div className="auth-error">{authError}</div>}

              <div className="field">
                <div className="label-row">
                  <label htmlFor="email">Email address</label>
                </div>
                <div className={`input-wrap${emailBad ? ' invalid' : ''}`}>
                  <svg
                    className="input-icon"
                    viewBox="0 0 20 20"
                    fill="none"
                    aria-hidden="true"
                  >
                    <rect
                      x="2.5"
                      y="4"
                      width="15"
                      height="12"
                      rx="1.5"
                      stroke="currentColor"
                      strokeWidth="1.3"
                    />
                    <path
                      d="m3.5 5 6.5 5 6.5-5"
                      stroke="currentColor"
                      strokeWidth="1.3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    placeholder="admin@earthvillas.com"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setEmailBad(false);
                      setAuthError('');
                    }}
                  />
                </div>
                {emailBad && (
                  <div className="field-error">
                    Enter a valid email address.
                  </div>
                )}
              </div>

              <div className="field">
                <div className="label-row">
                  <label htmlFor="password">Password</label>
                  <button
                    className="forgot"
                    type="button"
                    onClick={() => {
                      setResetEmail(email.trim());
                      setResetBad(false);
                      setForgotOpen(true);
                    }}
                  >
                    Forgot password?
                  </button>
                </div>
                <div className={`input-wrap${passwordBad ? ' invalid' : ''}`}>
                  <svg
                    className="input-icon"
                    viewBox="0 0 20 20"
                    fill="none"
                    aria-hidden="true"
                  >
                    <rect
                      x="3"
                      y="8"
                      width="14"
                      height="9"
                      rx="1.5"
                      stroke="currentColor"
                      strokeWidth="1.3"
                    />
                    <path
                      d="M6 8V5.8a4 4 0 0 1 8 0V8"
                      stroke="currentColor"
                      strokeWidth="1.3"
                      strokeLinecap="round"
                    />
                    <path
                      d="M10 11.5v2"
                      stroke="currentColor"
                      strokeWidth="1.3"
                      strokeLinecap="round"
                    />
                  </svg>
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setPasswordBad(false);
                      setAuthError('');
                    }}
                  />
                  <button
                    className="toggle-password"
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    title={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                      <path
                        d="M2 10s2.8-5 8-5 8 5 8 5-2.8 5-8 5-8-5-8-5Z"
                        stroke="currentColor"
                        strokeWidth="1.3"
                      />
                      <circle
                        cx="10"
                        cy="10"
                        r="2.2"
                        stroke="currentColor"
                        strokeWidth="1.3"
                      />
                    </svg>
                  </button>
                </div>
                {passwordBad && (
                  <div className="field-error">
                    Enter your password (at least 6 characters).
                  </div>
                )}
              </div>

              <div className="form-options">
                <label className="remember">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                  />{' '}
                  Remember me
                </label>
                <span style={{ fontSize: '8px', color: '#9aa39f' }}>
                  Authorised team only
                </span>
              </div>

              <button className="submit" type="submit" disabled={submitting}>
                {submitting ? 'Signing in...' : 'Sign in to workspace'}
                <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path
                    d="M3 10h13M10 4l6 6-6 6"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>

              <div className="form-note">
                <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <circle
                    cx="8"
                    cy="8"
                    r="6.2"
                    stroke="currentColor"
                    strokeWidth="1.2"
                  />
                  <path
                    d="M8 7.2v3.4M8 4.8h.01"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                </svg>
                <span>
                  Access is restricted to approved Earth Villas administrators.
                  Never share your sign-in details with anyone.
                </span>
              </div>
            </form>

            <div className="bottom-note">
              EARTH VILLAS BY BOOKING VAULT
              <br />
              Unit of Private Villas &amp; Resort Stays ·{' '}
              <a
                href="#help"
                onClick={(e) => {
                  e.preventDefault();
                  showToast(
                    'Please contact your Earth Villas system administrator for access support.'
                  );
                }}
              >
                Need help?
              </a>
            </div>
          </section>
        </main>
      </div>

      {forgotOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="forgotTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) setForgotOpen(false);
          }}
        >
          <div className="modal">
            <div className="modal-head">
              <h3 id="forgotTitle">Reset your password</h3>
              <button
                className="close"
                type="button"
                aria-label="Close"
                onClick={() => setForgotOpen(false)}
              >
                ×
              </button>
            </div>
            <p>
              Enter the email address associated with your admin account. Your
              Earth Villas administrator can update credentials in{' '}
              <code>.env.local</code>.
            </p>
            <label htmlFor="resetEmail" style={{ marginBottom: '8px' }}>
              Email address
            </label>
            <input
              id="resetEmail"
              type="email"
              placeholder="admin@earthvillas.com"
              autoComplete="email"
              value={resetEmail}
              onChange={(e) => {
                setResetEmail(e.target.value);
                setResetBad(false);
              }}
            />
            {resetBad && (
              <div className="field-error">Enter a valid email address.</div>
            )}
            <button
              className="submit"
              type="button"
              onClick={handleResetSubmit}
            >
              Send reset link
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path
                  d="M3 10h13M10 4l6 6-6 6"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
