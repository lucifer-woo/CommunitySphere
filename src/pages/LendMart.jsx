import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import CloudinaryImage from '../components/CloudinaryImage';
import { 
  subscribeLendMartItems, 
  postLendMartItem, 
  deleteLendMartItem, 
  updateLendMartDescription, 
  toggleLendMartStatus 
} from '../services/lendmartService';
import './LendMart.css';
import { Phone, Mail, Plus, AlertCircle, Image as ImageIcon, Copy, Check, Trash2, Edit, X, Save, ToggleLeft, ToggleRight } from 'lucide-react';

export default function LendMart({ channelId = null }) {
  const [items, setItems] = useState([]);
  const [activeTab, setActiveTab] = useState('lending'); // 'lending' or 'lostfound'
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [fetchError, setFetchError] = useState(null);
  const { userProfile, currentUser } = useAuth();
  const [copiedId, setCopiedId] = useState(null);
  const [contactPhone, setContactPhone] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editDescription, setEditDescription] = useState('');

  useEffect(() => {
    if (userProfile?.phone) {
      setContactPhone(userProfile.phone);
    }
  }, [userProfile]);

  const handleCopy = (id, phone) => {
    navigator.clipboard.writeText(phone);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Retrieve item data strings from Firebase database in real-time
  useEffect(() => {
    const unsubscribe = subscribeLendMartItems(
      (data) => {
        setItems(data);
        setFetchError(null);
      },
      (err) => {
        setFetchError(err.message || String(err));
      },
      channelId
    );
    return unsubscribe;
  }, [channelId]);

  const filteredItems = items.filter(item => item.type === activeTab);

  // Store new item and image data string in Firebase database
  const handlePostItem = async (e) => {
    e.preventDefault();
    setError('');
    const phoneToUse = contactPhone.trim();
    if (!phoneToUse) {
      setError('You must provide a contact phone number before you can post an item.');
      return;
    }
    if (!title.trim() || !description.trim()) return;
    setUploading(true);
    try {
      await postLendMartItem({
        type: activeTab,
        title,
        description,
        contactPhone: phoneToUse,
        imageFile,
        currentUser,
        userProfile,
        channelId
      });
      setTitle('');
      setDescription('');
      setImageFile(null);
      setShowForm(false);
    } catch (err) {
      console.error("Error posting item to database:", err);
      setError("Failed to post item. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteItem = async (id) => {
    if (window.confirm("Are you sure you want to delete this listing?")) {
      try {
        await deleteLendMartItem(id);
      } catch (error) {
        console.error("Error deleting item from database:", error);
        alert("Failed to delete listing: " + error.message);
      }
    }
  };

  const handleSaveEdit = async (id) => {
    if (!editDescription.trim()) return;
    try {
      await updateLendMartDescription(id, editDescription.trim());
      setEditingId(null);
      setEditDescription('');
    } catch (err) {
      console.error("Error updating listing description in database:", err);
      alert("Failed to update description. Please try again.");
    }
  };

  const handleToggleStatus = async (item) => {
    try {
      await toggleLendMartStatus(item.id, item.status || 'available');
    } catch (err) {
      console.error("Error updating item status in database:", err);
      alert("Failed to update item availability status: " + (err.message || String(err)));
    }
  };
  return (
    <div className="fade-in">
      <div className="lm-header">
        <h1 className="heading-gradient">LendMart</h1>
        <button onClick={() => setShowForm(!showForm)} className="btn-primary">
          <Plus size={18} /> List Item
        </button>
      </div>
      {fetchError && (
        <div className="firebase-diagnostic-banner">
          <AlertCircle size={20} className="banner-icon" />
          <div className="banner-content">
            <h3>Database Connection Issue</h3>
            <p className="error-msg">{fetchError}</p>
            <p className="troubleshoot-guide">
              <strong>How to fix this:</strong> This is typically caused by Firestore Security Rules.
              Please go to your <strong>Firebase Console &gt; Firestore Database &gt; Rules</strong> and ensure your rules permit reading and writing.
              For testing, you can use: <code>allow read, write: if true;</code> or <code>allow read, write: if request.auth != null;</code>
            </p>
          </div>
        </div>
      )}
      <div className="lm-tabs">
        <button
          onClick={() => setActiveTab('lending')}
          className={`lm-tab-btn ${activeTab === 'lending' ? 'active' : ''}`}
        >
          Lending
        </button>
        <button
          onClick={() => setActiveTab('lostfound')}
          className={`lm-tab-btn ${activeTab === 'lostfound' ? 'active' : ''}`}
        >
          Lost & Found
        </button>
      </div>
      {showForm && (
        <div className="glass-panel slide-up lm-form-panel">
          <h3 className="lm-form-title">
            {activeTab === 'lending' ? 'List an Item for Lending' : 'Report Lost/Found Item'}
          </h3>
          {error && (
            <div className="lm-error">
              <AlertCircle size={20} />
              {error}
            </div>
          )}
          <form onSubmit={handlePostItem} className="lm-form">
            <input
              type="text"
              className="input-field"
              placeholder={activeTab === 'lending' ? "Item Name (e.g. Drill Machine)" : "Item Name (e.g. Lost Keys)"}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <textarea
              placeholder="Description & Condition..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows="3"
              required
              className="input-field lm-textarea"
            />
            <input
              type="tel"
              className="input-field"
              placeholder="Contact Phone Number (e.g. +91 98765 43210)"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              required
            />
            <div className="lm-file-wrapper">
              <label className="lm-file-label">
                <ImageIcon size={20} />
                <span className="lm-file-name">{imageFile ? imageFile.name : 'Attach Image (Optional)'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setImageFile(e.target.files[0])}
                  className="lm-hidden-input"
                />
              </label>
            </div>
            <div className="lm-form-actions">
              <button type="button" onClick={() => { setShowForm(false); setImageFile(null); }} className="btn-secondary" disabled={uploading}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={uploading}>{uploading ? 'Posting...' : 'Post Listing'}</button>
            </div>
          </form>
        </div>
      )}
      <div className="lm-grid">
        {filteredItems.map(item => (
          <div key={item.id} className="glass-panel lm-card">
            <div className="lm-card-image-wrapper">
              {item.publicId || item.imageUrl ? (
                <CloudinaryImage
                  publicId={item.publicId}
                  imageUrl={item.imageUrl}
                  alt={item.title}
                  className="lm-card-image"
                  width={500}
                  height={500}
                />
              ) : (
                <div className="lm-card-image-placeholder">
                  <ImageIcon size={42} />
                  <span>No image provided</span>
                </div>
              )}
              {currentUser && item.authorId === currentUser.uid ? (
                <button
                  type="button"
                  onClick={() => handleToggleStatus(item)}
                  className={`lm-status-badge lm-status-badge-float ${item.status === 'available' ? 'available' : 'unavailable'} is-owner-interactive`}
                  title={`Click to mark as ${item.status === 'available' ? 'UNAVAILABLE' : 'AVAILABLE'}`}
                >
                  {(item.status || 'available').toUpperCase()}
                </button>
              ) : (
                <span className={`lm-status-badge lm-status-badge-float ${item.status === 'available' ? 'available' : 'unavailable'}`}>
                  {(item.status || 'available').toUpperCase()}
                </span>
              )}
            </div>
            <div className="lm-card-body">
              <div className="lm-card-header">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <h3 className="lm-card-title">{item.title}</h3>
                  {currentUser && item.authorId === currentUser.uid && (
                    <div className="lm-card-manage-actions">
                      <button
                        onClick={() => handleToggleStatus(item)}
                        className={`lm-status-toggle-btn ${item.status === 'available' ? 'is-available' : 'is-unavailable'}`}
                        title={`Click to mark as ${item.status === 'available' ? 'Unavailable' : 'Available'}`}
                      >
                        {item.status === 'available' ? (
                          <>
                            <ToggleRight size={13} /> Mark Unavailable
                          </>
                        ) : (
                          <>
                            <ToggleLeft size={13} /> Mark Available
                          </>
                        )}
                      </button>
                      <button
                        onClick={() => {
                          setEditingId(item.id);
                          setEditDescription(item.description);
                        }}
                        className="lm-edit-btn"
                        title="Edit Description"
                      >
                        <Edit size={13} /> Edit
                      </button>
                      <button
                        onClick={() => handleDeleteItem(item.id)}
                        className="lm-delete-btn"
                        title="Delete Listing"
                      >
                        <Trash2 size={13} /> Delete
                      </button>
                    </div>
                  )}
                </div>
              </div>
              {editingId === item.id ? (
                <div className="lm-edit-desc-container">
                  <textarea
                    className="lm-edit-textarea"
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    rows="3"
                    autoFocus
                  />
                  <div className="lm-edit-actions">
                    <button
                      onClick={() => handleSaveEdit(item.id)}
                      className="btn-primary lm-edit-save-btn"
                    >
                      <Save size={14} /> Save
                    </button>
                    <button
                      onClick={() => {
                        setEditingId(null);
                        setEditDescription('');
                      }}
                      className="btn-secondary lm-edit-cancel-btn"
                    >
                      <X size={14} /> Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <p className="lm-card-desc">
                  {item.description}
                </p>
              )}
            </div>
            <div className="lm-card-footer">
              <div className="lm-card-meta-info">
                <p className="lm-card-author">Listed by <strong>{item.authorName}</strong></p>
                <div className="lm-card-phone-row">
                  <Phone size={13} className="lm-phone-icon" />
                  <span className="lm-phone-number">{item.authorPhone}</span>
                  <button
                    onClick={() => handleCopy(item.id, item.authorPhone)}
                    className="lm-copy-btn-custom"
                    title="Copy Number"
                  >
                    {copiedId === item.id ? (
                      <Check size={13} className="lm-copy-success-icon" />
                    ) : (
                      <Copy size={13} />
                    )}
                  </button>
                </div>
              </div>
              <div className="lm-card-actions">
                <a
                  href={`tel:${item.authorPhone}`}
                  className="btn-primary lm-action-btn"
                >
                  <Phone size={16} /> Call
                </a>
                <button
                  onClick={() => handleCopy(item.id, item.authorPhone)}
                  className="btn-secondary lm-action-btn"
                  title="Copy Number"
                >
                  {copiedId === item.id ? (
                    <>
                      <Check size={16} color="var(--success)" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy size={16} /> Copy
                    </>
                  )}
                </button>
                <a
                  href={`mailto:${item.authorEmail}?subject=${encodeURIComponent(`CommunitySphere: Regarding your listing ${item.title}`)}`}
                  className="btn-secondary lm-action-btn"
                >
                  <Mail size={16} /> Email
                </a>
              </div>
            </div>
          </div>
        ))}
        {filteredItems.length === 0 && (
          <p className="lm-empty-state">
            No items listed in this category yet.
          </p>
        )}
      </div>
    </div>
  );
}