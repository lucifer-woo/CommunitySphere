import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import Logo from '../components/Logo';
import './AuthPage.css';

export default function AuthPage() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, signup, resetPassword } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (isLogin) {
        await login(email, password);
      } else {
        await signup(email, password, name, phone);
      }
      navigate('/');
    } catch (err) {
      if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password') {
        setError('Incorrect password');
      } else if (err.code === 'auth/user-not-found') {
        setError('Account not found');
      } else if (err.code === 'auth/email-already-in-use') {
        setError('Email already in use');
      } else {
        setError('Authentication failed. Please try again.');
      }
    }
    setLoading(false);
  };

  const handleResetPassword = async () => {
    if (!email) {
      setError('Please enter your email to reset password.');
      return;
    }
    try {
      await resetPassword(email);
      setError('Password reset email sent! Check your inbox.');
    } catch (err) {
      setError(err.message || 'Failed to reset password.');
    }
  };

  return (
    <div className="at-page-wrapper">
      <div className="glass-container fade-in at-form-container">
        <div className="at-logo-section">
          <Logo size={70} className="at-logo-spin" />
          <h1 className="at-logo-brand heading-gradient">CommunitySphere</h1>
        </div>
        
        <h2 className="at-title">
          {isLogin ? 'Welcome Back' : 'Create Account'}
        </h2>
        <p className="at-subtitle">
          {isLogin 
            ? 'The heartbeat of your neighborhood. Connect, share, and support each other locally.' 
            : 'Bringing neighbors closer, one connection at a time. Join the sphere today!'}
        </p>

        {error && (
          <div className="at-error">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="at-form">
          {!isLogin && (
            <>
              <div>
                <label className="at-label">Full Name</label>
                <input type="text" className="input-field" value={name} onChange={e => setName(e.target.value)} required />
              </div>
              <div>
                <label className="at-label">Phone Number (Optional for now)</label>
                <input type="tel" className="input-field" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+1234567890" />
              </div>
            </>
          )}
          <div>
            <label className="at-label">Email Address</label>
            <input type="email" className="input-field" value={email} onChange={e => setEmail(e.target.value)} required />
          </div>
          <div>
            <label className="at-label">Password</label>
            <input type="password" className="input-field" value={password} onChange={e => setPassword(e.target.value)} required />
          </div>
          <button type="submit" className="btn-primary at-submit-btn" disabled={loading}>
            {loading ? 'Processing...' : (isLogin ? 'Sign In' : 'Sign Up')}
          </button>
        </form>

        <div className="at-links-container">
          {isLogin && (
            <button type="button" onClick={handleResetPassword} className="at-forgot-btn">
              Forgot Password?
            </button>
          )}
          <p className="at-toggle-text">
            {isLogin ? "Don't have an account? " : "Already have an account? "}
            <button type="button" onClick={() => setIsLogin(!isLogin)} className="at-toggle-btn">
              {isLogin ? 'Sign Up' : 'Sign In'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}