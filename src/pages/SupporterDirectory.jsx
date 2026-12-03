import { useState, useEffect } from 'react';
import { collection, query, onSnapshot, addDoc, deleteDoc, doc, serverTimestamp, orderBy, getDocs, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { Phone, Wrench, Zap, Car, Stethoscope, Shield, Scissors, Droplet, Plus, Copy, Check, Trash2, AlertCircle, MessageSquare, Star, ThumbsUp, X, Clock } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import './SupporterDirectory.css';

const CATEGORIES = [
  { id: 'all', label: 'All Services' },
  { id: 'plumbing', label: 'Plumber' },
  { id: 'electrical', label: 'Electrician' },
  { id: 'transport', label: 'Auto/Cab' },
  { id: 'medical', label: 'Doctor/Clinic' },
  { id: 'security', label: 'Security Guard' },
  { id: 'salon', label: 'Salon/Barber' },
  { id: 'water', label: 'Water Supplier' }
];

const CATEGORY_ICONS = {
  plumbing: Wrench,
  electrical: Zap,
  transport: Car,
  medical: Stethoscope,
  security: Shield,
  salon: Scissors,
  water: Droplet
};

export default function SupporterDirectory({ channelId = null }) {
  const [services, setServices] = useState([]);
  const [activeCategory, setActiveCategory] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [newService, setNewService] = useState({
    name: '',
    category: 'plumbing',
    phone: '',
    rating: '5',
    availability: 'available'
  });
  const [customCategory, setCustomCategory] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [fetchError, setFetchError] = useState(null);

  // Custom Fields states
  const [customFields, setCustomFields] = useState([]);
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldValue, setNewFieldValue] = useState('');

  // Reviews states
  const [showReviewsModal, setShowReviewsModal] = useState(false);
  const [activeService, setActiveService] = useState(null);
  const [activeReviews, setActiveReviews] = useState([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [newReview, setNewReview] = useState({
    reviewerName: '',
    rating: 5,
    text: '',
    isGood: true,
    isAvailable: true,
    customFeedback: ''
  });

  const authContext = useAuth();
  const userProfile = authContext ? authContext.userProfile : null;

  useEffect(() => {
    const q = query(collection(db, 'directory'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      let docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      if (channelId) {
        docs = docs.filter(item => item.channelId === channelId);
      } else {
        docs = docs.filter(item => !item.channelId);
      }
      setServices(docs);
      setFetchError(null);
    }, (err) => {
      console.error("Error fetching directory entries:", err);
      setFetchError(err.message || String(err));
    });
    return unsubscribe;
  }, [channelId]);

  // Fetch reviews when activeService changes
  useEffect(() => {
    if (!activeService) return;
    setLoadingReviews(true);
    const reviewsRef = collection(db, 'directory', activeService.id, 'reviews');
    const q = query(reviewsRef, orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setActiveReviews(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoadingReviews(false);
    }, (err) => {
      console.error("Error fetching reviews:", err);
      setLoadingReviews(false);
    });
    return unsubscribe;
  }, [activeService]);

  // Set reviewer name default when profile is available
  useEffect(() => {
    if (userProfile?.name) {
      setNewReview(prev => ({ ...prev, reviewerName: userProfile.name }));
    }
  }, [userProfile, showReviewsModal]);

  const handleAddService = async (e) => {
    e.preventDefault();
    if (!newService.name.trim() || !newService.phone.trim()) return;
    let finalCategory = newService.category;
    if (newService.category === 'custom') {
      if (!customCategory.trim()) return;
      finalCategory = customCategory.trim()
        .split(' ')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
    }
    try {
      await addDoc(collection(db, 'directory'), {
        name: newService.name,
        category: finalCategory,
        phone: newService.phone,
        rating: parseFloat(newService.rating),
        ratingCount: 1,
        availability: newService.availability || 'available',
        customFields: customFields,
        channelId: channelId || null,
        createdAt: serverTimestamp()
      });
      setNewService({ name: '', category: 'plumbing', phone: '', rating: '5', availability: 'available' });
      setCustomCategory('');
      setCustomFields([]);
      setShowForm(false);
    } catch (err) {
      console.error("Error adding service:", err);
      alert("Failed to add entry: " + err.message);
    }
  };

  const handleAddCustomField = () => {
    if (!newFieldLabel.trim() || !newFieldValue.trim()) return;
    // Don't add duplicate keys
    if (customFields.some(f => f.label.toLowerCase() === newFieldLabel.trim().toLowerCase())) {
      alert("A field with this name already exists.");
      return;
    }
    setCustomFields([...customFields, {
      label: newFieldLabel.trim(),
      value: newFieldValue.trim()
    }]);
    setNewFieldLabel('');
    setNewFieldValue('');
  };

  const handleRemoveCustomField = (index) => {
    setCustomFields(customFields.filter((_, i) => i !== index));
  };

  const handleCopy = (id, phone) => {
    navigator.clipboard.writeText(phone);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete "${name}" from the directory?`)) return;
    try {
      await deleteDoc(doc(db, 'directory', id));
    } catch (err) {
      console.error('Failed to delete service:', err);
      alert('Failed to delete entry: ' + err.message);
    }
  };

  const handleOpenReviews = (service) => {
    setActiveService(service);
    setNewReview({
      reviewerName: userProfile?.name || '',
      rating: 5,
      text: '',
      isGood: true,
      isAvailable: true,
      customFeedback: ''
    });
    setShowReviewsModal(true);
  };

  const handleCloseReviews = () => {
    setShowReviewsModal(false);
    setActiveService(null);
    setActiveReviews([]);
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!newReview.reviewerName.trim()) return;

    try {
      const serviceId = activeService.id;
      const reviewsRef = collection(db, 'directory', serviceId, 'reviews');

      // 1. Add review
      await addDoc(reviewsRef, {
        reviewerName: newReview.reviewerName.trim(),
        rating: newReview.rating,
        text: newReview.text.trim(),
        isGood: newReview.isGood,
        isAvailable: newReview.isAvailable,
        customFeedback: newReview.customFeedback.trim(),
        createdAt: serverTimestamp()
      });

      // 2. Fetch updated collection of reviews to calculate avg rating and total reviews
      const querySnapshot = await getDocs(reviewsRef);
      const allReviews = querySnapshot.docs.map(doc => doc.data());
      const totalReviews = allReviews.length;
      const totalRating = allReviews.reduce((sum, r) => sum + r.rating, 0);
      const avgRating = totalReviews > 0 ? (totalRating / totalReviews) : newReview.rating;

      // Update main service document
      const serviceDocRef = doc(db, 'directory', serviceId);
      await updateDoc(serviceDocRef, {
        rating: avgRating,
        ratingCount: totalReviews
      });

      // Update activeService object in state so header reflects it
      setActiveService(prev => ({
        ...prev,
        rating: avgRating,
        ratingCount: totalReviews
      }));

      // Reset feedback form fields, except reviewer name
      setNewReview(prev => ({
        ...prev,
        rating: 5,
        text: '',
        isGood: true,
        isAvailable: true,
        customFeedback: ''
      }));
    } catch (err) {
      console.error("Error submitting review:", err);
      alert("Failed to submit review: " + err.message);
    }
  };

  const dynamicCategories = [...CATEGORIES];
  services.forEach(service => {
    if (service.category && !CATEGORIES.some(c => c.id === service.category)) {
      if (!dynamicCategories.some(c => c.id === service.category)) {
        dynamicCategories.push({ id: service.category, label: service.category });
      }
    }
  });

  const getCategoryLabel = (catId) => {
    const found = CATEGORIES.find(c => c.id === catId);
    return found ? found.label : catId;
  };

  const filteredServices = services.filter(service =>
    (activeCategory === 'all' || service.category === activeCategory) &&
    service.name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="fade-in">
      <div className="dir-header">
        <h1 className="heading-gradient">Local Supporter Directory</h1>
        <button className="btn-primary" onClick={() => setShowForm(!showForm)}>
          <Plus size={18} /> Add Service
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
            </p>
          </div>
        </div>
      )}

      <p className="dir-subtitle">Find essential services and trusted contacts in your neighborhood.</p>

      {showForm && (
        <div className="glass-panel slide-up dir-form-panel">
          <h3 className="dir-form-title">Add a New Directory Entry</h3>
          <form onSubmit={handleAddService} className="dir-form">
            <div>
              <label className="dir-form-label">Business / Person Name</label>
              <input
                type="text"
                className="input-field"
                value={newService.name}
                onChange={e => setNewService({ ...newService, name: e.target.value })}
                placeholder="e.g. Rajesh Plumber"
                required
              />
            </div>

            <div>
              <label className="dir-form-label">Phone Number</label>
              <input
                type="tel"
                className="input-field"
                value={newService.phone}
                onChange={e => setNewService({ ...newService, phone: e.target.value })}
                placeholder="e.g. +91 98765 43210"
                required
              />
            </div>

            <div>
              <label className="dir-form-label">Category</label>
              <select
                className="input-field"
                value={newService.category}
                onChange={e => setNewService({ ...newService, category: e.target.value })}
              >
                {CATEGORIES.filter(c => c.id !== 'all').map(cat => (
                  <option key={cat.id} value={cat.id}>{cat.label}</option>
                ))}
                <option value="custom">Custom...</option>
              </select>
            </div>

            {newService.category === 'custom' && (
              <div>
                <label className="dir-form-label">Custom Category Name</label>
                <input
                  type="text"
                  className="input-field"
                  value={customCategory}
                  onChange={e => setCustomCategory(e.target.value)}
                  placeholder="e.g. Painter, Gardener, Maid"
                  required
                />
              </div>
            )}

            <div>
              <label className="dir-form-label">Availability Status</label>
              <select
                className="input-field"
                value={newService.availability}
                onChange={e => setNewService({ ...newService, availability: e.target.value })}
              >
                <option value="available">🟢 Available</option>
                <option value="busy">🟡 Busy</option>
                <option value="unavailable">🔴 Unavailable</option>
              </select>
            </div>

            <div>
              <label className="dir-form-label">Initial Rating (1-5)</label>
              <input
                type="number"
                className="input-field"
                min="1" max="5" step="0.1"
                value={newService.rating}
                onChange={e => setNewService({ ...newService, rating: e.target.value })}
                required
              />
            </div>

            {/* Custom Fields Section */}
            <div className="custom-fields-form-section">
              <label className="dir-form-label">Custom Details (Optional)</label>
              {customFields.length > 0 && (
                <div className="added-custom-fields">
                  {customFields.map((field, idx) => (
                    <div key={idx} className="custom-field-tag">
                      <span>{field.label}: {field.value}</span>
                      <button type="button" className="remove-field-btn" onClick={() => handleRemoveCustomField(idx)}>
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="add-field-row">
                <input
                  type="text"
                  placeholder="Label (e.g. Experience)"
                  className="input-field compact-input"
                  value={newFieldLabel}
                  onChange={e => setNewFieldLabel(e.target.value)}
                />
                <input
                  type="text"
                  placeholder="Value (e.g. 5 Years)"
                  className="input-field compact-input"
                  value={newFieldValue}
                  onChange={e => setNewFieldValue(e.target.value)}
                />
                <button type="button" className="btn-secondary add-field-btn" onClick={handleAddCustomField}>
                  <Plus size={16} /> Add
                </button>
              </div>
            </div>

            <div className="dir-form-actions">
              <button type="submit" className="btn-primary">Save Entry</button>
              <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      <div className="dir-search-wrapper">
        <input
          type="text"
          placeholder="Search for a service..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="input-field dir-search-input"
        />
      </div>

      <div className="dir-categories">
        {dynamicCategories.map(cat => (
          <button
            key={cat.id}
            onClick={() => setActiveCategory(cat.id)}
            className={`${activeCategory === cat.id ? 'btn-primary' : 'btn-secondary'} dir-category-btn`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <div className="dir-grid">
        {filteredServices.map(service => {
          const Icon = CATEGORY_ICONS[service.category] || Wrench;
          const status = service.availability || 'available';
          
          return (
            <div key={service.id} className="glass-panel dir-card">
              <div className="dir-card-icon-wrapper">
                <Icon size={32} color="var(--primary-color)" />
              </div>
              <div className="dir-card-badge-row">
                <span className="dir-card-badge">{getCategoryLabel(service.category)}</span>
                <span className={`status-dot-badge ${status}`}>
                  <span className="status-dot"></span>
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </span>
              </div>
              <h3 className="dir-card-title">{service.name}</h3>
              
              <div className="dir-card-rating">
                <Star size={16} fill="#fbbf24" color="#fbbf24" /> 
                <span className="dir-card-rating-text">
                  {Number(service.rating).toFixed(1)}/5.0 ({service.ratingCount || 1})
                </span>
              </div>

              {service.customFields && service.customFields.length > 0 && (
                <div className="dir-card-custom-fields">
                  {service.customFields.map((field, idx) => (
                    <div key={idx} className="dir-card-custom-field">
                      <span className="field-label">{field.label}:</span>
                      <span className="field-value">{field.value}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="dir-card-phone-wrapper">
                <span className="dir-card-phone">{service.phone}</span>
                <button
                  onClick={() => handleCopy(service.id, service.phone)}
                  className="dir-copy-icon-btn"
                  title="Copy Number"
                >
                  {copiedId === service.id ? (
                    <Check size={16} color="var(--success)" />
                  ) : (
                    <Copy size={16} />
                  )}
                </button>
              </div>

              <div className="dir-card-actions-wrapper">
                <button 
                  onClick={() => handleOpenReviews(service)} 
                  className="btn-secondary dir-reviews-btn"
                >
                  <MessageSquare size={16} /> Reviews & Feedback
                </button>
                <div className="dir-card-actions">
                  <a href={`tel:${service.phone}`} className="btn-primary dir-call-btn">
                    <Phone size={18} /> Call
                  </a>
                  <button
                    onClick={() => handleDelete(service.id, service.name)}
                    className="dir-delete-btn"
                    title="Delete Entry"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
        {filteredServices.length === 0 && (
          <p className="dir-empty-state">
            No services found matching your criteria. Be the first to add one!
          </p>
        )}
      </div>

      {/* Reviews Modal */}
      {showReviewsModal && activeService && (
        <div className="modal-backdrop fade-in" onClick={handleCloseReviews}>
          <div className="modal-content glass-panel slide-up" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Reviews & Feedback</h2>
              <button className="modal-close-btn" onClick={handleCloseReviews}>
                <X size={24} />
              </button>
            </div>
            
            <div className="modal-body">
              <div className="modal-service-summary">
                <h3>{activeService.name}</h3>
                <span className="dir-card-badge">{getCategoryLabel(activeService.category)}</span>
                <div className="dir-card-rating">
                  <Star size={18} fill="#fbbf24" color="#fbbf24" /> 
                  <span className="dir-card-rating-text bold">
                    {Number(activeService.rating).toFixed(1)}/5.0 ({activeService.ratingCount || 1} feedback)
                  </span>
                </div>
              </div>

              <div className="reviews-split-layout">
                {/* Reviews List */}
                <div className="reviews-list-section">
                  <h4>Neighbourhood Feedback</h4>
                  {loadingReviews ? (
                    <div className="loading-spinner-wrapper">
                      <p className="loading-text">Loading feedback...</p>
                    </div>
                  ) : activeReviews.length === 0 ? (
                    <p className="empty-reviews">No community reviews yet. Leave the first feedback below!</p>
                  ) : (
                    <div className="reviews-list">
                      {activeReviews.map(review => (
                        <div key={review.id} className="review-item glass-panel">
                          <div className="review-item-header">
                            <span className="review-author">{review.reviewerName}</span>
                            <span className="review-date">
                              {review.createdAt?.toDate ? review.createdAt.toDate().toLocaleDateString() : 'Just now'}
                            </span>
                          </div>
                          
                          <div className="review-rating-row">
                            <div className="stars-display">
                              {[1, 2, 3, 4, 5].map(star => (
                                <Star 
                                  key={star} 
                                  size={14} 
                                  fill={star <= review.rating ? "#fbbf24" : "none"} 
                                  color={star <= review.rating ? "#fbbf24" : "var(--text-secondary)"} 
                                  style={{ marginRight: '2px' }}
                                />
                              ))}
                            </div>
                            <div className="review-badges">
                              {review.isGood && <span className="review-badge-tag good"><ThumbsUp size={12} /> Good Service</span>}
                              {review.isAvailable && <span className="review-badge-tag avail"><Clock size={12} /> Available</span>}
                            </div>
                          </div>
                          
                          {review.text && <p className="review-text">{review.text}</p>}
                          
                          {review.customFeedback && (
                            <div className="review-custom-feedback">
                              <span className="custom-feedback-label">Note:</span>
                              <span className="custom-feedback-val">{review.customFeedback}</span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Add Review Form */}
                <form onSubmit={handleSubmitReview} className="add-review-form glass-panel">
                  <h4>Leave Feedback</h4>
                  
                  <div className="form-group">
                    <label className="dir-form-label">Your Name</label>
                    <input
                      type="text"
                      className="input-field"
                      value={newReview.reviewerName}
                      onChange={e => setNewReview({ ...newReview, reviewerName: e.target.value })}
                      placeholder="Enter your name"
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="dir-form-label">Rating</label>
                    <div className="stars-input">
                      {[1, 2, 3, 4, 5].map(star => (
                        <button
                          type="button"
                          key={star}
                          onClick={() => setNewReview({ ...newReview, rating: star })}
                          className={`star-btn ${star <= newReview.rating ? 'active' : ''}`}
                        >
                          <Star size={24} fill={star <= newReview.rating ? "#fbbf24" : "none"} color="#fbbf24" />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="dir-form-label">Review / Feedback</label>
                    <textarea
                      className="input-field textarea-field"
                      value={newReview.text}
                      onChange={e => setNewReview({ ...newReview, text: e.target.value })}
                      placeholder="Write your review here..."
                      rows="3"
                    />
                  </div>

                  <div className="form-checkbox-row">
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={newReview.isGood}
                        onChange={e => setNewReview({ ...newReview, isGood: e.target.checked })}
                      />
                      <span className="checkbox-text">👍 Good Service</span>
                    </label>
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={newReview.isAvailable}
                        onChange={e => setNewReview({ ...newReview, isAvailable: e.target.checked })}
                      />
                      <span className="checkbox-text">🟢 Responsive / Available</span>
                    </label>
                  </div>

                  <div className="form-group">
                    <label className="dir-form-label">Custom Field / Note (Optional)</label>
                    <input
                      type="text"
                      className="input-field"
                      value={newReview.customFeedback}
                      onChange={e => setNewReview({ ...newReview, customFeedback: e.target.value })}
                      placeholder="e.g. Price paid: 400, Quick fix"
                    />
                  </div>

                  <button type="submit" className="btn-primary submit-review-btn">
                    Submit Review
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}