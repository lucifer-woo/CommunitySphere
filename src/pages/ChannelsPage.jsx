import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useChannels } from '../contexts/ChannelContext';
import CloudinaryImage from '../components/CloudinaryImage';
import Logo from '../components/Logo';
import {
  MessageSquare,
  Lock,
  Unlock,
  Plus,
  Search,
  Users,
  Image as ImageIcon,
  KeyRound,
  ShieldAlert,
  ArrowRight,
  X,
  Camera
} from 'lucide-react';
import './ChannelsPage.css';

export default function ChannelsPage() {
  const { channels, createChannel, unlockChannel, isChannelUnlocked, selectChannel } = useChannels();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedChannelForJoin, setSelectedChannelForJoin] = useState(null);

  // Form states for creating a channel
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [password, setPassword] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [createError, setCreateError] = useState('');

  useEffect(() => {
    if (!photoFile) {
      setPhotoPreview(null);
      return;
    }
    const objectUrl = URL.createObjectURL(photoFile);
    setPhotoPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [photoFile]);

  // Password verification state for joining
  const [inputPassword, setInputPassword] = useState('');
  const [joinError, setJoinError] = useState('');

  const filteredChannels = channels.filter((ch) =>
    ch.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (ch.description && ch.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setCreateError('');
    if (!name.trim() || !password.trim()) {
      setCreateError('Channel Name and Password are required.');
      return;
    }

    setUploading(true);
    try {
      const newChan = await createChannel({
        name,
        description,
        password,
        photoFile
      });

      setName('');
      setDescription('');
      setPassword('');
      setPhotoFile(null);
      setShowCreateModal(false);
      navigate(`/channels/${newChan.id}`);
    } catch (err) {
      console.error("Error creating channel:", err);
      setCreateError(err.message || 'Failed to create channel.');
    } finally {
      setUploading(false);
    }
  };

  const handleChannelClick = (channel) => {
    if (isChannelUnlocked(channel.id)) {
      selectChannel(channel.id);
      navigate(`/channels/${channel.id}`);
    } else {
      setSelectedChannelForJoin(channel);
      setInputPassword('');
      setJoinError('');
    }
  };

  const handleVerifyPassword = async (e) => {
    e.preventDefault();
    setJoinError('');
    if (!selectedChannelForJoin) return;

    try {
      await unlockChannel(selectedChannelForJoin.id, inputPassword);
      const chanId = selectedChannelForJoin.id;
      setSelectedChannelForJoin(null);
      setInputPassword('');
      navigate(`/channels/${chanId}`);
    } catch (err) {
      setJoinError(err.message || 'Incorrect channel password.');
    }
  };

  return (
    <div className="fade-in ch-container">
      <div className="ch-header-banner glass-panel">
        <div className="ch-header-text">
          <div className="ch-pill-tag">
            <Users size={14} /> COMMUNITIES
          </div>
          <h1 className="heading-gradient ch-title">Private Communities</h1>
          <p className="ch-subtitle">
            Create or join password-protected private communities for your neighborhood or team. Share notices, tweets, LendMart items, and directory contacts safely.
          </p>
        </div>
        <button onClick={() => setShowCreateModal(true)} className="btn-primary ch-create-btn">
          <Plus size={20} /> Create Community
        </button>
      </div>

      <div className="glass-panel ch-search-bar">
        <Search size={18} className="ch-search-icon" />
        <input
          type="text"
          placeholder="Search communities by name or topic..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="input-field ch-search-input"
        />
      </div>

      <div className="ch-grid">
        {filteredChannels.map((channel) => {
          const unlocked = isChannelUnlocked(channel.id);
          return (
            <div key={channel.id} className="glass-panel ch-card" onClick={() => handleChannelClick(channel)}>
              <div className="ch-card-banner">
                {channel.imageUrl || channel.publicId ? (
                  <CloudinaryImage
                    publicId={channel.publicId}
                    imageUrl={channel.imageUrl}
                    alt={channel.name}
                    className="ch-avatar-img"
                    width={200}
                    height={200}
                  />
                ) : (
                  <div className="ch-avatar-fallback">
                    <MessageSquare size={36} />
                  </div>
                )}
                <span className={`ch-lock-badge ${unlocked ? 'unlocked' : 'locked'}`}>
                  {unlocked ? <Unlock size={13} /> : <Lock size={13} />}
                  {unlocked ? 'UNLOCKED' : 'PRIVATE'}
                </span>
              </div>

              <div className="ch-card-body">
                <h3 className="ch-card-name">{channel.name}</h3>
                <p className="ch-card-desc">
                  {channel.description || 'No description provided for this private channel.'}
                </p>
                <div className="ch-card-meta">
                  <span className="ch-author">Created by <strong>{channel.creatorName || 'Community Member'}</strong></span>
                </div>
              </div>

              <div className="ch-card-footer">
                <button
                  className={`btn-primary ch-action-btn ${unlocked ? 'is-enter' : 'is-unlock'}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleChannelClick(channel);
                  }}
                >
                  {unlocked ? (
                    <>
                      Enter Private Space <ArrowRight size={16} />
                    </>
                  ) : (
                    <>
                      <KeyRound size={16} /> Enter Password
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}

        {filteredChannels.length === 0 && (
          <div className="glass-panel ch-empty-state">
            <div className="ch-empty-icon-wrap">
              <MessageSquare size={42} />
            </div>
            <h3>No Communities Found</h3>
            <p>Be the first to create a password-protected private community!</p>
            <button onClick={() => setShowCreateModal(true)} className="btn-primary ch-empty-cta">
              <Plus size={18} /> Create Community Now
            </button>
          </div>
        )}
      </div>

      {/* Create Channel Modal */}
      {showCreateModal && (
        <div className="ch-modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="glass-panel ch-modal-content" onClick={(e) => e.stopPropagation()}>
            <button className="ch-modal-close" onClick={() => setShowCreateModal(false)}>
              <X size={18} />
            </button>
            <div className="ch-modal-header">
              <div className="ch-modal-icon-badge">
                <Logo size={38} />
              </div>
              <div>
                <h2 className="ch-modal-title">Create Community</h2>
                <p className="ch-modal-sub">
                  Set up a private space with custom profile avatar and password protection.
                </p>
              </div>
            </div>

            {createError && (
              <div className="ch-error-banner">
                <ShieldAlert size={18} /> {createError}
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="ch-form">
              {/* First Place: Circle Upload Photo */}
              <div className="ch-avatar-upload-group">
                <label className="ch-avatar-picker-label" title="Click to select image">
                  <div className="ch-avatar-circle-wrapper">
                    {photoPreview ? (
                      <img src={photoPreview} alt="Community Avatar Preview" className="ch-avatar-preview-img" />
                    ) : (
                      <div className="ch-avatar-placeholder">
                        <Camera size={34} className="ch-avatar-icon" />
                      </div>
                    )}
                    <div className="ch-avatar-overlay">
                      <Camera size={20} />
                      <span>{photoFile ? 'Change' : 'Upload'}</span>
                    </div>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                    className="ch-hidden-file"
                  />
                </label>
                <div className="ch-avatar-info">
                  <span className="ch-avatar-title">Community Profile Photo</span>
                  <span className="ch-avatar-sub">Click circle to choose photo (Optional)</span>
                  {photoFile && (
                    <button
                      type="button"
                      className="ch-remove-photo-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPhotoFile(null);
                      }}
                    >
                      Remove Photo
                    </button>
                  )}
                </div>
              </div>

              <div className="ch-field-group">
                <label className="ch-label">Community Name *</label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g. Green Valley Residents"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="ch-field-group">
                <label className="ch-label">Community Description</label>
                <textarea
                  className="input-field ch-textarea"
                  placeholder="Briefly describe what this private community is for..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows="3"
                />
              </div>

              <div className="ch-field-group">
                <label className="ch-label">Community Password * (Required to Join Space)</label>
                <input
                  type="password"
                  className="input-field"
                  placeholder="Create a secure password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              <div className="ch-modal-actions">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="btn-secondary"
                  disabled={uploading}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={uploading}>
                  {uploading ? 'Creating Community...' : 'Create & Lock Community'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Password Join Modal */}
      {selectedChannelForJoin && (
        <div className="ch-modal-overlay" onClick={() => setSelectedChannelForJoin(null)}>
          <div className="glass-panel ch-modal-content" onClick={(e) => e.stopPropagation()}>
            <button className="ch-modal-close" onClick={() => setSelectedChannelForJoin(null)}>
              <X size={18} />
            </button>
            <div className="ch-lock-icon-header">
              <div className="ch-lock-circle">
                <Lock size={32} />
              </div>
            </div>
            <h2 className="ch-modal-title" style={{ textAlign: 'center' }}>
              Unlock {selectedChannelForJoin.name}
            </h2>
            <p className="ch-modal-sub" style={{ textAlign: 'center', marginBottom: '20px' }}>
              This community is password protected. Enter the password to enter its private space.
            </p>

            {joinError && (
              <div className="ch-error-banner">
                <ShieldAlert size={18} /> {joinError}
              </div>
            )}

            <form onSubmit={handleVerifyPassword} className="ch-form">
              <div className="ch-field-group">
                <label className="ch-label">Enter Channel Password</label>
                <input
                  type="password"
                  className="input-field"
                  placeholder="Channel Password..."
                  value={inputPassword}
                  onChange={(e) => setInputPassword(e.target.value)}
                  autoFocus
                  required
                />
              </div>

              <div className="ch-modal-actions" style={{ justifyContent: 'center', marginTop: '12px' }}>
                <button
                  type="button"
                  onClick={() => setSelectedChannelForJoin(null)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  <KeyRound size={16} /> Unlock & Enter Space
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
