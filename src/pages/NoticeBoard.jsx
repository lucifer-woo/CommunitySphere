import { useState, useEffect } from 'react';
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp, deleteDoc, doc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { uploadImageToCloudinary } from '../utils/cloudinary';
import CloudinaryImage from '../components/CloudinaryImage';
import ImagePreviewModal from '../components/ImagePreviewModal';
import './NoticeBoard.css';
import { Image as ImageIcon, Plus, Trash2, AlertCircle, Download, X, Eye } from 'lucide-react';
export default function NoticeBoard({ channelId = null }) {
  const [notices, setNotices] = useState([]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [fetchError, setFetchError] = useState(null);
  const [previewImage, setPreviewImage] = useState(null);
  const { userProfile, currentUser } = useAuth();
  useEffect(() => {
    const q = query(collection(db, 'notices'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      let docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      if (channelId) {
        docs = docs.filter(item => item.channelId === channelId);
      } else {
        docs = docs.filter(item => !item.channelId);
      }
      setNotices(docs);
      setFetchError(null);
    }, (err) => {
      console.error("Error fetching notices:", err);
      setFetchError(err.message || String(err));
    });
    return unsubscribe;
  }, [channelId]);
  const handlePostNotice = async (e) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    setUploading(true);
    let finalPhotoUrl = '';
    let publicId = null;
    try {
      if (imageFile) {
        const uploadRes = await uploadImageToCloudinary(imageFile);
        finalPhotoUrl = uploadRes.url;
        publicId = uploadRes.publicId;
      }
      await addDoc(collection(db, 'notices'), {
        title,
        content,
        photoUrl: finalPhotoUrl,
        publicId,
        channelId: channelId || null,
        authorId: currentUser.uid,
        authorName: userProfile?.name || 'Anonymous',
        createdAt: serverTimestamp()
      });
      try {
        await addDoc(collection(db, 'notifications'), {
          type: 'notice',
          title: 'Official Notice',
          message: `Official Notice: "${title}" posted by ${userProfile?.name || 'Anonymous'}`,
          senderId: currentUser.uid,
          senderName: userProfile?.name || 'Anonymous',
          createdAt: serverTimestamp(),
          readBy: [],
          target: 'all',
          link: '/notices'
        });
      } catch (err) {
        console.error("Error creating notice notification:", err);
      }
      setTitle('');
      setContent('');
      setImageFile(null);
      setShowForm(false);
    } catch (error) {
      console.error("Error posting notice:", error);
      alert("Failed to post notice: " + error.message);
    } finally {
      setUploading(false);
    }
  };
  const handleDeleteNotice = async (id) => {
    if (window.confirm("Are you sure you want to delete this notice?")) {
      try {
        await deleteDoc(doc(db, 'notices', id));
      } catch (error) {
        console.error("Error deleting notice:", error);
        alert("Failed to delete notice: " + error.message);
      }
    }
  };
  return (
    <div className="fade-in">
      <div className="nt-header">
        <h1 className="heading-gradient">Official Notice Board</h1>
        <button onClick={() => setShowForm(!showForm)} className="btn-primary">
          <Plus size={18} /> New Notice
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
      {showForm && (
        <div className="glass-panel slide-up nt-form-panel">
          <h3 className="nt-form-title">Post a Notice</h3>
          <form onSubmit={handlePostNotice} className="nt-form">
            <input
              type="text"
              className="input-field"
              placeholder="Notice Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <textarea
              placeholder="Notice Description..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows="4"
              required
              className="input-field nt-textarea"
            />
            <div className="nt-file-wrapper">
              <ImageIcon size={20} color="var(--primary-color)" />
              <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                {imageFile ? imageFile.name : 'Attach Image to Notice (Optional)'}
              </span>
              <input
                type="file"
                accept="image/*"
                className="input-field"
                onChange={(e) => setImageFile(e.target.files[0])}
              />
              {imageFile && (
                <button
                  type="button"
                  onClick={() => setImageFile(null)}
                  className="btn-secondary"
                  style={{ padding: '4px 10px', fontSize: '0.8rem' }}
                >
                  <X size={14} /> Remove
                </button>
              )}
            </div>
            <div className="nt-form-actions">
              <button type="button" onClick={() => setShowForm(false)} className="btn-secondary" disabled={uploading}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={uploading}>
                {uploading ? 'Posting...' : 'Post Notice'}
              </button>
            </div>
          </form>
        </div>
      )}
      <div className="nt-grid">
        {notices.map(notice => (
          <div key={notice.id} className="glass-panel feed-card nt-card">
            {(notice.publicId || notice.photoUrl) && (
              <div
                className="nt-card-image-container"
                onClick={() =>
                  setPreviewImage({
                    publicId: notice.publicId,
                    imageUrl: notice.photoUrl,
                    title: notice.title
                  })
                }
                style={{ cursor: 'pointer' }}
                title="Click to Fullscreen Preview & Download Photo"
              >
                <CloudinaryImage
                  publicId={notice.publicId}
                  imageUrl={notice.photoUrl}
                  alt={notice.title}
                  className="nt-card-image"
                />
                <div className="nt-image-overlay-badge">
                  <Eye size={14} /> Preview & Download
                </div>
              </div>
            )}
            <div className="nt-card-content-wrapper">
              <div className="nt-card-title-row">
                <h3 className="nt-card-title">{notice.title}</h3>
                {currentUser && notice.authorId === currentUser.uid && (
                  <button
                    onClick={() => handleDeleteNotice(notice.id)}
                    className="nt-delete-btn"
                    title="Delete Notice"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
              <div className="card-date nt-card-date">
                Posted by {notice.authorName} on {notice.createdAt?.toDate ? notice.createdAt.toDate().toLocaleDateString() : 'Just now'}
              </div>
              <p className="nt-card-text">
                {notice.content}
              </p>
            </div>
          </div>
        ))}
        {notices.length === 0 && (
          <p className="nt-empty-state">
            No notices available.
          </p>
        )}
      </div>

      {/* Fullscreen Photo Preview Lightbox Modal */}
      {previewImage && (
        <ImagePreviewModal
          publicId={previewImage.publicId}
          imageUrl={previewImage.imageUrl}
          altTitle={previewImage.title || 'Notice Attachment'}
          onClose={() => setPreviewImage(null)}
        />
      )}
    </div>
  );
}