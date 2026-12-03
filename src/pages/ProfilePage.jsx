import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { User, Phone, Lock, Save } from 'lucide-react';
import './ProfilePage.css';
export default function ProfilePage() {
  const { userProfile, updateProfile, updateUserPassword } = useAuth();
  const [name, setName] = useState(userProfile?.name || '');
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ type: '', text: '' });
    try {
      await updateProfile(name, phone);
      setMessage({ type: 'success', text: 'Profile updated successfully!' });
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
    }
    setLoading(false);
  };
  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    if (!password) return;
    setLoading(true);
    setMessage({ type: '', text: '' });
    try {
      await updateUserPassword(password);
      setMessage({ type: 'success', text: 'Password updated successfully!' });
      setPassword('');
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
    }
    setLoading(false);
  };
  return (
    <div className="fade-in">
      <h1 className="heading-gradient pf-page-title">My Profile</h1>
      {message.text && (
        <div className={`pf-msg ${message.type === 'success' ? 'pf-msg-success' : 'pf-msg-error'}`}>
          {message.text}
        </div>
      )}
      <div className="pf-grid">
        <div className="glass-panel pf-panel">
          <h3 className="pf-panel-title">
            <User size={20} /> Personal Information
          </h3>
          <form onSubmit={handleUpdateProfile} className="pf-form">
            <div>
              <label className="pf-label">Full Name</label>
              <input
                type="text"
                className="input-field"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="pf-label">
                Phone Number (Required for Lending)
              </label>
              <div className="pf-phone-wrapper">
                <Phone size={20} color="var(--text-secondary)" />
                <input
                  type="tel"
                  className="input-field"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1234567890"
                />
              </div>
            </div>
            <button type="submit" className="btn-primary pf-submit-btn" disabled={loading}>
              <Save size={18} /> Save Changes
            </button>
          </form>
        </div>
        <div className="glass-panel pf-panel">
          <h3 className="pf-panel-title">
            <Lock size={20} /> Security
          </h3>
          <form onSubmit={handleUpdatePassword} className="pf-form">
            <div>
              <label className="pf-label">New Password</label>
              <input
                type="password"
                className="input-field"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength="6"
              />
            </div>
            <button type="submit" className="btn-secondary pf-submit-btn" disabled={loading}>
              <Lock size={18} /> Update Password
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}