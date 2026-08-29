import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import Home from '@/pages/home';
import { ArrowRight, Loader2, LockKeyhole, RotateCcw, ShieldCheck } from 'lucide-react';
import {
  Route,
  Switch,
  useLocation,
  Router as WouterRouter,
} from 'wouter';

const queryClient = new QueryClient();

async function authRequest(path: string, body?: Record<string, string>) {
  const response = await fetch(`/api/auth/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'content-type': 'application/json' } : undefined,
    credentials: 'include',
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function LoginScreen({ onAuthenticated }: { onAuthenticated: () => void }) {
  const [password, setPassword] = useState('');
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showReset, setShowReset] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const login = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await authRequest('login', { password });
      onAuthenticated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password ঠিক নয়');
    } finally {
      setBusy(false);
    }
  };

  const resetPassword = async (event: FormEvent) => {
    event.preventDefault();
    if (newPassword !== confirmPassword) {
      setError('New password দুবার একই হতে হবে');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await authRequest('forgot-password', { oldPassword, newPassword });
      setMessage('Password update হয়েছে। এখন নতুন password দিয়ে dashboard খুলুন।');
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowReset(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password update করা যায়নি');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-orb auth-orb-one" />
      <div className="auth-orb auth-orb-two" />
      <main className="auth-card">
        <div className="auth-brand"><span className="auth-brand-mark"><LockKeyhole className="h-5 w-5" /></span><span>Gateflow</span><span className="auth-brand-dot" /></div>
        <div className="auth-kicker"><ShieldCheck className="h-3.5 w-3.5" /> PRIVATE CONTROL ROOM</div>
        <h1>{showReset ? 'Set a new password.' : 'Your gate, under control.'}</h1>
        <p className="auth-copy">{showReset ? 'পুরনো admin password দিয়ে নতুন password সেট করুন। কোনো email recovery নেই—এটাই আপনার নিরাপদ reset flow।' : 'Telegram video unlock dashboard খুলতে admin password দিন।'}</p>
        {error && <div className="auth-alert">{error}</div>}
        {message && <div className="auth-success">{message}</div>}
        {!showReset ? (
          <form onSubmit={login} className="auth-form">
            <input type="text" name="username" autoComplete="username" className="sr-only" tabIndex={-1} aria-hidden="true" />
            <label>Admin password<input autoFocus autoComplete="current-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" /></label>
            <button type="submit" disabled={busy || !password}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />} {busy ? 'Checking…' : 'Open dashboard'}</button>
            <p className="auth-hint">প্রথমবার Secrets-এ সেট করা admin password ব্যবহার করুন · নিরাপত্তার জন্য ঢুকেই password বদলে নিন</p>
          </form>
        ) : (
          <form onSubmit={resetPassword} className="auth-form">
            <input type="text" name="username" autoComplete="username" className="sr-only" tabIndex={-1} aria-hidden="true" />
            <label>Old password<input autoFocus autoComplete="current-password" type="password" value={oldPassword} onChange={(event) => setOldPassword(event.target.value)} placeholder="Old admin password" /></label>
            <label>New password<input autoComplete="new-password" type="password" minLength={8} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="At least 8 characters" /></label>
            <label>Confirm new password<input autoComplete="new-password" type="password" minLength={8} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Repeat new password" /></label>
            <button type="submit" disabled={busy || !oldPassword || !newPassword || !confirmPassword}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />} {busy ? 'Updating…' : 'Update password'}</button>
          </form>
        )}
        <button type="button" className="auth-link" onClick={() => { setShowReset((value) => !value); setError(''); setMessage(''); }}>{showReset ? '← Back to login' : 'Forgot / change password'}</button>
        <p className="auth-footnote">Self-hosted · Your credentials stay on your server</p>
      </main>
    </div>
  );
}

function Router({ onLogout }: { onLogout: () => void }) {
  return (
    <RoutedErrorBoundary>
      <Switch>
        <Route path="/" component={() => <Home onLogout={onLogout} />} />
        <Route component={NotFound} />
      </Switch>
    </RoutedErrorBoundary>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  const [authState, setAuthState] = useState<'loading' | 'authenticated' | 'unauthenticated'>('loading');

  useEffect(() => {
    authRequest('session')
      .then(() => setAuthState('authenticated'))
      .catch(() => setAuthState('unauthenticated'));
  }, []);

  const logout = async () => {
    await authRequest('logout').catch(() => undefined);
    queryClient.clear();
    setAuthState('unauthenticated');
  };

  if (authState === 'loading') {
    return <div className="auth-loading"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  }

  if (authState === 'unauthenticated') {
    return <LoginScreen onAuthenticated={() => setAuthState('authenticated')} />;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <Router onLogout={logout} />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;