import React, { useState } from 'react';
import { ArrowLeft, MessageSquare, PhoneCall, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface AuthPageProps {
  initialMode?: 'signin' | 'signup';
  onBackToLanding?: () => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({
  initialMode = 'signin',
  onBackToLanding,
}) => {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'signin') {
        await signIn(email.trim(), password);
      } else {
        if (!displayName.trim()) {
          throw new Error('Display name is required.');
        }
        if (!/^[a-zA-Z0-9_]{3,30}$/.test(username.trim())) {
          throw new Error('Username must be 3–30 characters (letters, numbers, underscore).');
        }
        await signUp(email.trim(), password, displayName.trim(), username.trim().toLowerCase());
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-[#0c0000] p-4">
      <div className="grid w-full max-w-4xl overflow-hidden border-2 border-[#ff1a14] bg-[#0c0000] md:grid-cols-2">
        {/* Safelight Red Brand Panel */}
        <div className="relative flex flex-col justify-between bg-[#ff1a14] p-8 text-[#0a0000]">
          <div>
            {onBackToLanding && (
              <button
                type="button"
                onClick={onBackToLanding}
                className="mb-6 inline-flex items-center gap-2 border-2 border-[#0a0000] px-3 py-1 font-mono-ui text-[11px] font-bold uppercase tracking-wider text-[#0a0000] transition hover:bg-[#0a0000] hover:text-[#ff1a14]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
            )}
            <div className="mb-4 h-5 w-10 bg-[#0a0000]" />
            <h1 className="font-sixtyfour text-2xl uppercase leading-tight text-[#0a0000] sm:text-3xl">
              CHATJO
            </h1>
            <p className="mt-4 text-sm font-medium leading-relaxed text-[#0a0000]">
              Direct messaging & peer-to-peer audio calls inside a sharp, zero-noise darkroom interface.
            </p>
          </div>

          <div className="mt-8 space-y-3 font-mono-ui text-xs font-semibold uppercase text-[#0a0000]">
            <div className="flex items-center gap-3">
              <span className="flex h-7 w-7 items-center justify-center bg-[#0a0000] text-[#ff1a14]">
                <MessageSquare className="h-3.5 w-3.5" />
              </span>
              <span>Real-time DMs & groups</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="flex h-7 w-7 items-center justify-center bg-[#0a0000] text-[#ff1a14]">
                <PhoneCall className="h-3.5 w-3.5" />
              </span>
              <span>WebRTC peer audio calls</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="flex h-7 w-7 items-center justify-center bg-[#0a0000] text-[#ff1a14]">
                <ShieldCheck className="h-3.5 w-3.5" />
              </span>
              <span>PBKDF2 + JWT Auth</span>
            </div>
          </div>
        </div>

        {/* Obsidian Form Panel */}
        <div className="flex flex-col justify-center bg-[#0c0000] p-8 text-[#ff1a14]">
          <div className="mb-6">
            <div className="mb-3 h-3 w-8 bg-[#ff1a14]" />
            <h2 className="font-workbench dr-glow-red text-2xl uppercase tracking-wider">
              {mode === 'signin' ? 'SIGN IN →' : 'CREATE ACCOUNT →'}
            </h2>
            <p className="mt-2 font-mono-ui text-xs text-[#ff6b66]">
              {mode === 'signin'
                ? 'Enter your credentials to access the room.'
                : 'Pick a handle and connect instantly.'}
            </p>
          </div>

          {error && (
            <div className="mb-4 border border-[#ff1a14] bg-[#ff1a14]/15 px-3.5 py-2.5 font-mono-ui text-xs text-[#ffd0ce]">
              ERROR: {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <>
                <div>
                  <label className="mb-1.5 block font-mono-ui text-[11px] font-bold uppercase tracking-wider text-[#ff1a14]">
                    Display Name
                  </label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full border border-[#ff1a14]/70 bg-[#140202] px-3.5 py-2.5 font-mono-ui text-sm text-white placeholder-[#ff1a14]/40 outline-none focus:border-[#ff1a14] focus:ring-1 focus:ring-[#ff1a14]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block font-mono-ui text-[11px] font-bold uppercase tracking-wider text-[#ff1a14]">
                    Username
                  </label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="alex_rivera"
                    className="w-full border border-[#ff1a14]/70 bg-[#140202] px-3.5 py-2.5 font-mono-ui text-sm text-white placeholder-[#ff1a14]/40 outline-none focus:border-[#ff1a14] focus:ring-1 focus:ring-[#ff1a14]"
                  />
                </div>
              </>
            )}

            <div>
              <label className="mb-1.5 block font-mono-ui text-[11px] font-bold uppercase tracking-wider text-[#ff1a14]">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full border border-[#ff1a14]/70 bg-[#140202] px-3.5 py-2.5 font-mono-ui text-sm text-white placeholder-[#ff1a14]/40 outline-none focus:border-[#ff1a14] focus:ring-1 focus:ring-[#ff1a14]"
              />
            </div>

            <div>
              <label className="mb-1.5 block font-mono-ui text-[11px] font-bold uppercase tracking-wider text-[#ff1a14]">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full border border-[#ff1a14]/70 bg-[#140202] px-3.5 py-2.5 font-mono-ui text-sm text-white placeholder-[#ff1a14]/40 outline-none focus:border-[#ff1a14] focus:ring-1 focus:ring-[#ff1a14]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-[#ff1a14] px-4 py-3 font-mono-ui text-xs font-bold uppercase tracking-widest text-[#0a0000] transition hover:bg-[#ff3b35] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting
                ? 'CONNECTING…'
                : mode === 'signin'
                ? 'SIGN IN →'
                : 'CREATE ACCOUNT →'}
            </button>
          </form>

          <div className="mt-6 text-center font-mono-ui text-xs text-[#ff6b66]">
            {mode === 'signin' ? (
              <>
                New here?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError(null);
                  }}
                  className="font-bold text-[#ff1a14] underline underline-offset-4 hover:text-white"
                >
                  Create account
                </button>
              </>
            ) : (
              <>
                Already registered?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setError(null);
                  }}
                  className="font-bold text-[#ff1a14] underline underline-offset-4 hover:text-white"
                >
                  Sign in
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
