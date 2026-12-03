import { Component } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ChannelProvider } from './contexts/ChannelContext';
import { firebaseInitError, missingFirebaseEnvVars } from './firebase';
import './App.css';
import Layout from './components/Layout';
import ProfilePage from './pages/ProfilePage';
import NewsFeed from './pages/NewsFeed';
import NoticeBoard from './pages/NoticeBoard';
import LocalTweets from './pages/LocalTweets';
import LendMart from './pages/LendMart';
import SupporterDirectory from './pages/SupporterDirectory';
import ChannelsPage from './pages/ChannelsPage';
import ChannelPrivateSpace from './pages/ChannelPrivateSpace';

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
          <div className="glass-panel" style={{ maxWidth: '560px', width: '100%', padding: '28px' }}>
            <h2 className="heading-gradient" style={{ marginBottom: '12px' }}>Application Error</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '12px' }}>
              Something went wrong while rendering CommunitySphere.
            </p>
            <pre style={{ whiteSpace: 'pre-wrap', fontSize: '0.85rem', color: '#fca5a5', background: 'rgba(0,0,0,0.35)', padding: '12px', borderRadius: '8px' }}>
              {this.state.error?.message || String(this.state.error)}
            </pre>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function ConfigErrorScreen() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
      <div className="glass-panel" style={{ maxWidth: '620px', width: '100%', padding: '32px' }}>
        <h1 className="heading-gradient" style={{ marginBottom: '12px', fontSize: '1.6rem' }}>
          CommunitySphere Configuration Required
        </h1>
        <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '16px' }}>
          {firebaseInitError}
        </p>
        {missingFirebaseEnvVars.length > 0 && (
          <div style={{ background: 'rgba(0,0,0,0.35)', padding: '14px 16px', borderRadius: '10px', marginBottom: '16px' }}>
            <div style={{ fontWeight: 600, marginBottom: '8px', color: 'var(--text-primary)' }}>
              Add these Environment Variables in Vercel (or local .env) and redeploy:
            </div>
            <ul style={{ paddingLeft: '20px', color: '#a5b4fc', fontFamily: 'monospace', fontSize: '0.9rem', lineHeight: 1.7 }}>
              {missingFirebaseEnvVars.map((key) => (
                <li key={key}>{key}</li>
              ))}
            </ul>
          </div>
        )}
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: 1.5 }}>
          Because <code>VITE_*</code> variables are embedded at build time, trigger a new deployment in Vercel after saving the Environment Variables.
        </p>
      </div>
    </div>
  );
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<NewsFeed />} />
        <Route path="channels" element={<ChannelsPage />} />
        <Route path="channels/:channelId" element={<ChannelPrivateSpace />} />
        <Route path="notices" element={<NoticeBoard />} />
        <Route path="tweets" element={<LocalTweets />} />
        <Route path="lendmart" element={<LendMart />} />
        <Route path="directory" element={<SupporterDirectory />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>
    </Routes>
  );
}

function App() {
  if (firebaseInitError) {
    return <ConfigErrorScreen />;
  }

  return (
    <AppErrorBoundary>
      <Router>
        <AuthProvider>
          <ChannelProvider>
            <AppRoutes />
          </ChannelProvider>
        </AuthProvider>
      </Router>
    </AppErrorBoundary>
  );
}

export default App;
