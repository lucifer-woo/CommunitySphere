import { useState, useEffect } from 'react';
import { collection, query, orderBy, onSnapshot, addDoc, updateDoc, doc, serverTimestamp, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { uploadImageToCloudinary } from '../utils/cloudinary';
import CloudinaryImage from '../components/CloudinaryImage';
import Logo from '../components/Logo';
import './NewsFeed.css';
import { ThumbsUp, ThumbsDown, MessageSquare, Send, Trash2, Bell, Image as ImageIcon, MessageCircle, Search, AlertCircle, Plus } from 'lucide-react';
export default function NewsFeed({ channelId = null }) {
  const [newsPosts, setNewsPosts] = useState([]);
  const [notices, setNotices] = useState([]);
  const [tweets, setTweets] = useState([]);
  const [newPost, setNewPost] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const { userProfile, currentUser } = useAuth();
  const [commentingOn, setCommentingOn] = useState(null);
  const [commentText, setCommentText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [fetchError, setFetchError] = useState(null);
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editingCommentText, setEditingCommentText] = useState('');
  const [replyingToCommentId, setReplyingToCommentId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [editingReplyId, setEditingReplyId] = useState(null);
  const [editingReplyText, setEditingReplyText] = useState('');
  const [showForm, setShowForm] = useState(false);
  useEffect(() => {
    const filterByChannel = (docs, type) => {
      let items = docs.map(doc => ({ id: doc.id, type, ...doc.data() }));
      if (channelId) {
        return items.filter(item => item.channelId === channelId);
      }
      return items.filter(item => !item.channelId);
    };

    const qNews = query(collection(db, 'news'), orderBy('createdAt', 'desc'));
    const unsubscribeNews = onSnapshot(qNews, (snapshot) => {
      setNewsPosts(filterByChannel(snapshot.docs, 'news'));
      setFetchError(null);
    }, (err) => {
      console.error("Error fetching news:", err);
      setFetchError(err.message || String(err));
    });
    const qNotices = query(collection(db, 'notices'), orderBy('createdAt', 'desc'));
    const unsubscribeNotices = onSnapshot(qNotices, (snapshot) => {
      setNotices(filterByChannel(snapshot.docs, 'notice'));
      setFetchError(null);
    }, (err) => {
      console.error("Error fetching notices:", err);
      setFetchError(err.message || String(err));
    });
    const qTweets = query(collection(db, 'tweets'), orderBy('createdAt', 'desc'));
    const unsubscribeTweets = onSnapshot(qTweets, (snapshot) => {
      setTweets(filterByChannel(snapshot.docs, 'tweet'));
      setFetchError(null);
    }, (err) => {
      console.error("Error fetching tweets:", err);
      setFetchError(err.message || String(err));
    });
    return () => {
      unsubscribeNews();
      unsubscribeNotices();
      unsubscribeTweets();
    };
  }, [channelId]);
  const handlePost = async (e) => {
    e.preventDefault();
    if (!newPost.trim() && !imageFile) return;
    setUploading(true);
    let finalPhotoUrl = '';
    let publicId = null;
    try {
      if (imageFile) {
        const uploadRes = await uploadImageToCloudinary(imageFile);
        finalPhotoUrl = uploadRes.url;
        publicId = uploadRes.publicId;
      }
      await addDoc(collection(db, 'news'), {
        content: newPost,
        photoUrl: finalPhotoUrl,
        publicId,
        channelId: channelId || null,
        authorId: currentUser.uid,
        authorName: userProfile?.name || 'Anonymous',
        createdAt: serverTimestamp(),
        upvotes: [],
        downvotes: [],
        comments: []
      });
      try {
        await addDoc(collection(db, 'notifications'), {
          type: 'news',
          title: 'New Update',
          message: `${userProfile?.name || 'Anonymous'} shared a new post: "${newPost.substring(0, 30)}${newPost.length > 30 ? '...' : ''}"`,
          senderId: currentUser.uid,
          senderName: userProfile?.name || 'Anonymous',
          createdAt: serverTimestamp(),
          readBy: [],
          target: 'all',
          link: '/'
        });
      } catch (err) {
        console.error("Error creating news notification:", err);
      }
      setNewPost('');
      setImageFile(null);
      setShowForm(false);
      e.target.reset();
    } catch (error) {
      console.error("Error posting news:", error);
      alert(`Failed to post news: ${error.message || error}`);
    } finally {
      setUploading(false);
    }
  };
  const handleVote = async (postId, type, collectionName, currentUpvotes = [], currentDownvotes = []) => {
    const postRef = doc(db, collectionName, postId);
    const userId = currentUser.uid;
    let newUpvotes = [...currentUpvotes];
    let newDownvotes = [...currentDownvotes];
    if (type === 'up') {
      if (newUpvotes.includes(userId)) {
        newUpvotes = newUpvotes.filter(id => id !== userId);
      } else {
        newUpvotes.push(userId);
        newDownvotes = newDownvotes.filter(id => id !== userId);
      }
    } else {
      if (newDownvotes.includes(userId)) {
        newDownvotes = newDownvotes.filter(id => id !== userId);
      } else {
        newDownvotes.push(userId);
        newUpvotes = newUpvotes.filter(id => id !== userId);
      }
    }
    await updateDoc(postRef, {
      upvotes: newUpvotes,
      downvotes: newDownvotes
    });
  };
  const handleComment = async (postId, collectionName, postAuthorId, currentComments = []) => {
    if (!commentText.trim()) return;
    const postRef = doc(db, collectionName, postId);
    const newComment = {
      id: Date.now().toString(),
      authorId: currentUser.uid,
      authorName: userProfile?.name || 'Anonymous',
      text: commentText,
      createdAt: new Date().toISOString(),
      replies: []
    };
    try {
      await updateDoc(postRef, {
        comments: [...currentComments, newComment]
      });
      setCommentText('');
      if (postAuthorId && postAuthorId !== currentUser.uid) {
        await addDoc(collection(db, 'notifications'), {
          type: 'comment',
          title: 'New Comment',
          message: `${userProfile?.name || 'Anonymous'} commented on your post: "${commentText.substring(0, 30)}${commentText.length > 30 ? '...' : ''}"`,
          senderId: currentUser.uid,
          senderName: userProfile?.name || 'Anonymous',
          createdAt: serverTimestamp(),
          readBy: [],
          target: postAuthorId,
          link: collectionName === 'tweets' ? '/tweets' : '/'
        });
      }
    } catch (err) {
      console.error("Error adding comment:", err);
      alert("Failed to add comment: " + err.message);
    }
  };
  const handleEditComment = async (postId, collectionName, commentId, newText, currentComments = []) => {
    if (!newText.trim()) return;
    const postRef = doc(db, collectionName, postId);
    const updatedComments = currentComments.map(c => {
      if (c.id === commentId) {
        return { ...c, text: newText };
      }
      return c;
    });
    try {
      await updateDoc(postRef, {
        comments: updatedComments
      });
      setEditingCommentId(null);
    } catch (err) {
      console.error("Error editing comment:", err);
      alert("Failed to edit comment: " + err.message);
    }
  };
  const handleDeleteComment = async (postId, collectionName, commentId, currentComments = []) => {
    if (!window.confirm("Are you sure you want to delete this comment?")) return;
    const postRef = doc(db, collectionName, postId);
    const updatedComments = currentComments.filter(c => c.id !== commentId);
    try {
      await updateDoc(postRef, {
        comments: updatedComments
      });
    } catch (err) {
      console.error("Error deleting comment:", err);
      alert("Failed to delete comment: " + err.message);
    }
  };
  const handleReply = async (postId, collectionName, commentId, commentAuthorId, textInput, currentComments = []) => {
    if (!textInput.trim()) return;
    const postRef = doc(db, collectionName, postId);
    const newReply = {
      id: Date.now().toString(),
      authorId: currentUser.uid,
      authorName: userProfile?.name || 'Anonymous',
      text: textInput,
      createdAt: new Date().toISOString()
    };
    const updatedComments = currentComments.map(c => {
      if (c.id === commentId) {
        const replies = c.replies || [];
        return {
          ...c,
          replies: [...replies, newReply]
        };
      }
      return c;
    });
    try {
      await updateDoc(postRef, {
        comments: updatedComments
      });
      setReplyingToCommentId(null);
      setReplyText('');
      if (commentAuthorId && commentAuthorId !== currentUser.uid) {
        await addDoc(collection(db, 'notifications'), {
          type: 'reply',
          title: 'New Reply',
          message: `${userProfile?.name || 'Anonymous'} replied to your comment: "${textInput.substring(0, 30)}${textInput.length > 30 ? '...' : ''}"`,
          senderId: currentUser.uid,
          senderName: userProfile?.name || 'Anonymous',
          createdAt: serverTimestamp(),
          readBy: [],
          target: commentAuthorId,
          link: collectionName === 'tweets' ? '/tweets' : '/'
        });
      }
    } catch (err) {
      console.error("Error adding reply:", err);
      alert("Failed to add reply: " + err.message);
    }
  };
  const handleEditReply = async (postId, collectionName, commentId, replyId, newText, currentComments = []) => {
    if (!newText.trim()) return;
    const postRef = doc(db, collectionName, postId);
    const updatedComments = currentComments.map(c => {
      if (c.id === commentId) {
        const replies = c.replies || [];
        const updatedReplies = replies.map(r => {
          if (r.id === replyId) {
            return { ...r, text: newText };
          }
          return r;
        });
        return { ...c, replies: updatedReplies };
      }
      return c;
    });
    try {
      await updateDoc(postRef, {
        comments: updatedComments
      });
      setEditingReplyId(null);
    } catch (err) {
      console.error("Error editing reply:", err);
      alert("Failed to edit reply: " + err.message);
    }
  };
  const handleDeleteReply = async (postId, collectionName, commentId, replyId, currentComments = []) => {
    if (!window.confirm("Are you sure you want to delete this reply?")) return;
    const postRef = doc(db, collectionName, postId);
    const updatedComments = currentComments.map(c => {
      if (c.id === commentId) {
        const replies = c.replies || [];
        const updatedReplies = replies.filter(r => r.id !== replyId);
        return { ...c, replies: updatedReplies };
      }
      return c;
    });
    try {
      await updateDoc(postRef, {
        comments: updatedComments
      });
    } catch (err) {
      console.error("Error deleting reply:", err);
      alert("Failed to delete reply: " + err.message);
    }
  };
  const handleDelete = async (postId, collectionName) => {
    if (window.confirm('Are you sure you want to delete this post?')) {
      await deleteDoc(doc(db, collectionName, postId));
    }
  };
  const combinedFeed = [...newsPosts, ...notices, ...tweets].sort((a, b) => {
    const timeA = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : 0;
    const timeB = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : 0;
    return timeB - timeA;
  });
  const filteredFeed = combinedFeed.filter(post => {
    const matchesCategory = selectedCategory === 'all' || post.type === selectedCategory;
    const contentText = post.content || '';
    const authorNameText = post.authorName || '';
    const titleText = post.title || '';
    const searchLower = searchQuery.toLowerCase();
    const matchesSearch =
      contentText.toLowerCase().includes(searchLower) ||
      authorNameText.toLowerCase().includes(searchLower) ||
      titleText.toLowerCase().includes(searchLower);
    return matchesCategory && matchesSearch;
  });
  return (
    <div className="fade-in nf-container">
      <div className="nf-header-row">
        <h1 className="heading-gradient nf-title">Local News & Updates</h1>
        <button
          onClick={() => setShowForm(!showForm)}
          className={`nf-toggle-form-btn ${showForm ? 'active' : ''}`}
          aria-label="Toggle post form"
        >
          <Plus size={22} className="nf-toggle-icon" />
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
        <div className="glass-panel nf-form-panel fade-in-down">
          <form onSubmit={handlePost} className="nf-form">
            <textarea
              placeholder="Share local news or updates..."
              value={newPost}
              onChange={(e) => setNewPost(e.target.value)}
              rows="3"
              className="input-field nf-textarea"
            />
            <div className="nf-form-actions">
              <div className="nf-file-wrapper">
                <ImageIcon size={20} color="var(--text-secondary)" />
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setImageFile(e.target.files[0])}
                  className="nf-file-input"
                />
              </div>
              <button type="submit" className="btn-primary" disabled={uploading}>
                {uploading ? 'Posting...' : 'Post Update'}
              </button>
            </div>
          </form>
        </div>
      )}
      <div className="glass-panel nf-filter-panel">
        <div className="nf-search-box">
          <Search size={18} className="nf-search-icon" />
          <input
            type="text"
            placeholder="Search news, author or tags..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input-field nf-search-input"
          />
        </div>
        <div className="nf-filter-pills">
          {['all', 'news', 'notices', 'tweets'].map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`nf-filter-pill ${selectedCategory === cat ? 'active' : ''}`}
            >
              {cat.charAt(0).toUpperCase() + cat.slice(1)}
            </button>
          ))}
        </div>
      </div>
      <div className="nf-posts">
        {filteredFeed.map(post => {
          if (post.type === 'notice') {
            return (
              <div key={`notice-${post.id}`} className="glass-panel feed-card notice-card">
                <div className="card-header">
                  <span className="card-author notice-badge">Official Notice</span>
                  <span className="card-date">
                    {post.createdAt?.toDate ? post.createdAt.toDate().toLocaleString() : 'Just now'}
                  </span>
                </div>
                <h3 className="nf-notice-title">{post.title}</h3>
                {(post.publicId || post.photoUrl) && (
                  <CloudinaryImage
                    publicId={post.publicId}
                    imageUrl={post.photoUrl}
                    alt="Notice attachment"
                    className="nf-news-image"
                  />
                )}
                <div className="card-content nf-news-content">
                  {post.content}
                </div>
              </div>
            );
          }
          if (post.type === 'tweet') {
            return (
              <div key={`tweet-${post.id}`} className="glass-panel feed-card">
                <div className="card-header">
                  <span className="card-author">{post.authorName}</span>
                  <span className="card-date">
                    {post.createdAt?.toDate ? post.createdAt.toDate().toLocaleString() : 'Just now'}
                  </span>
                </div>
                <div className="card-content nf-tweet-content">
                  {post.content}
                </div>
                <div className="card-actions">
                  <button
                    className={`action-btn ${post.upvotes?.includes(currentUser.uid) ? 'active-up' : ''}`}
                    onClick={() => handleVote(post.id, 'up', 'tweets', post.upvotes, post.downvotes)}
                  >
                    <ThumbsUp size={18} /> {post.upvotes?.length || 0}
                  </button>
                  <button
                    className={`action-btn ${post.downvotes?.includes(currentUser.uid) ? 'active-down' : ''}`}
                    onClick={() => handleVote(post.id, 'down', 'tweets', post.upvotes, post.downvotes)}
                  >
                    <ThumbsDown size={18} /> {post.downvotes?.length || 0}
                  </button>
                  <button
                    className={`action-btn ${commentingOn === post.id ? 'active-up' : ''}`}
                    onClick={() => setCommentingOn(commentingOn === post.id ? null : post.id)}
                  >
                    <MessageSquare size={18} /> {post.comments?.length || 0} Comments
                  </button>
                  {currentUser.uid === post.authorId && (
                    <button
                      className="action-btn nf-delete-btn"
                      onClick={() => handleDelete(post.id, 'tweets')}
                    >
                      <Trash2 size={18} />
                    </button>
                  )}
                </div>
                {commentingOn === post.id && (
                  <div className="nf-comments-section slide-up">
                    <div className="nf-comments-list">
                      {post.comments && post.comments.map(comment => (
                        <div key={comment.id} className="nf-comment-wrapper">
                          <div className="nf-comment">
                            <div className="nf-comment-header">
                              <span className="nf-comment-author">{comment.authorName}</span>
                              <span className="nf-comment-date">
                                {comment.createdAt ? new Date(comment.createdAt).toLocaleDateString() : ''}
                              </span>
                            </div>
                            {editingCommentId === comment.id ? (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  handleEditComment(post.id, 'tweets', comment.id, editingCommentText, post.comments);
                                }}
                                className="nf-comment-edit-form"
                              >
                                <input
                                  type="text"
                                  value={editingCommentText}
                                  onChange={(e) => setEditingCommentText(e.target.value)}
                                  className="input-field nf-comment-edit-input"
                                  required
                                />
                                <div className="nf-edit-actions">
                                  <button type="submit" className="btn-save">Save</button>
                                  <button type="button" onClick={() => setEditingCommentId(null)} className="btn-cancel">Cancel</button>
                                </div>
                              </form>
                            ) : (
                              <span className="nf-comment-text">{comment.text}</span>
                            )}
                            <div className="nf-comment-actions">
                              <button
                                className="comment-action-link"
                                onClick={() => {
                                  setReplyingToCommentId(replyingToCommentId === comment.id ? null : comment.id);
                                  setReplyText('');
                                }}
                              >
                                Reply
                              </button>
                              {currentUser.uid === comment.authorId && editingCommentId !== comment.id && (
                                <>
                                  <button
                                    className="comment-action-link"
                                    onClick={() => {
                                      setEditingCommentId(comment.id);
                                      setEditingCommentText(comment.text);
                                    }}
                                  >
                                    Edit
                                  </button>
                                  <button
                                    className="comment-action-link delete"
                                    onClick={() => handleDeleteComment(post.id, 'tweets', comment.id, post.comments)}
                                  >
                                    Delete
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                          <div className="nf-replies-list">
                            {comment.replies && comment.replies.map(reply => (
                              <div key={reply.id} className="nf-reply">
                                <div className="nf-reply-header">
                                  <span className="nf-reply-author">{reply.authorName}</span>
                                  <span className="nf-reply-date">
                                    {reply.createdAt ? new Date(reply.createdAt).toLocaleDateString() : ''}
                                  </span>
                                </div>
                                {editingReplyId === reply.id ? (
                                  <form
                                    onSubmit={(e) => {
                                      e.preventDefault();
                                      handleEditReply(post.id, 'tweets', comment.id, reply.id, editingReplyText, post.comments);
                                    }}
                                    className="nf-reply-edit-form"
                                  >
                                    <input
                                      type="text"
                                      value={editingReplyText}
                                      onChange={(e) => setEditingReplyText(e.target.value)}
                                      className="input-field nf-reply-edit-input"
                                      required
                                    />
                                    <div className="nf-edit-actions">
                                      <button type="submit" className="btn-save">Save</button>
                                      <button type="button" onClick={() => setEditingReplyId(null)} className="btn-cancel">Cancel</button>
                                    </div>
                                  </form>
                                ) : (
                                  <span className="nf-reply-text">{reply.text}</span>
                                )}
                                <div className="nf-reply-actions">
                                  {currentUser.uid === reply.authorId && editingReplyId !== reply.id && (
                                    <>
                                      <button
                                        className="comment-action-link"
                                        onClick={() => {
                                          setEditingReplyId(reply.id);
                                          setEditingReplyText(reply.text);
                                        }}
                                      >
                                        Edit
                                      </button>
                                      <button
                                        className="comment-action-link delete"
                                        onClick={() => handleDeleteReply(post.id, 'tweets', comment.id, reply.id, post.comments)}
                                      >
                                        Delete
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                          {}
                          {replyingToCommentId === comment.id && (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                handleReply(post.id, 'tweets', comment.id, comment.authorId, replyText, post.comments);
                              }}
                              className="nf-reply-form slide-up"
                            >
                              <input
                                type="text"
                                placeholder={`Reply to ${comment.authorName}...`}
                                value={replyText}
                                onChange={(e) => setReplyText(e.target.value)}
                                className="input-field nf-reply-input"
                                required
                                autoFocus
                              />
                              <button type="submit" className="btn-primary nf-reply-submit">
                                Reply
                              </button>
                            </form>
                          )}
                        </div>
                      ))}
                      {(!post.comments || post.comments.length === 0) && (
                        <p className="nf-no-comments">No comments yet. Write one below!</p>
                      )}
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleComment(post.id, 'tweets', post.authorId, post.comments);
                      }}
                      className="nf-comment-form"
                    >
                      <input
                        type="text"
                        placeholder="Write a comment..."
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        className="input-field nf-comment-input"
                        required
                      />
                      <button type="submit" className="btn-primary nf-comment-submit">
                        <Send size={12} /> Reply
                      </button>
                    </form>
                  </div>
                )}
              </div>
            );
          }
          return (
            <div key={`news-${post.id}`} className="glass-panel feed-card">
              <div className="card-header">
                <span className="card-author">{post.authorName}</span>
                <span className="card-date">
                  {post.createdAt?.toDate ? post.createdAt.toDate().toLocaleString() : 'Just now'}
                </span>
              </div>
              {(post.publicId || post.photoUrl) && (
                <CloudinaryImage
                  publicId={post.publicId}
                  imageUrl={post.photoUrl}
                  alt="Post attachment"
                  className="nf-news-image"
                />
              )}
              <div className={`card-content nf-news-content ${post.photoUrl ? 'has-image' : 'no-image'}`}>
                {post.content}
              </div>
              <div className="card-actions">
                <button
                  className={`action-btn ${post.upvotes?.includes(currentUser.uid) ? 'active-up' : ''}`}
                  onClick={() => handleVote(post.id, 'up', 'news', post.upvotes, post.downvotes)}
                >
                  <ThumbsUp size={18} /> {post.upvotes?.length || 0}
                </button>
                <button
                  className={`action-btn ${post.downvotes?.includes(currentUser.uid) ? 'active-down' : ''}`}
                  onClick={() => handleVote(post.id, 'down', 'news', post.upvotes, post.downvotes)}
                >
                  <ThumbsDown size={18} /> {post.downvotes?.length || 0}
                </button>
                <button
                  className={`action-btn ${commentingOn === post.id ? 'active-up' : ''}`}
                  onClick={() => setCommentingOn(commentingOn === post.id ? null : post.id)}
                >
                  <MessageSquare size={18} /> {post.comments?.length || 0} Comments
                </button>
                {currentUser.uid === post.authorId && (
                  <button
                    className="action-btn nf-delete-btn"
                    onClick={() => handleDelete(post.id, 'news')}
                  >
                    <Trash2 size={18} />
                  </button>
                )}
              </div>
              {commentingOn === post.id && (
                <div className="nf-comments-section slide-up">
                  <div className="nf-comments-list">
                    {post.comments && post.comments.map(comment => (
                      <div key={comment.id} className="nf-comment-wrapper">
                        <div className="nf-comment">
                          <div className="nf-comment-header">
                            <span className="nf-comment-author">{comment.authorName}</span>
                            <span className="nf-comment-date">
                              {comment.createdAt ? new Date(comment.createdAt).toLocaleDateString() : ''}
                            </span>
                          </div>
                          {editingCommentId === comment.id ? (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                handleEditComment(post.id, 'news', comment.id, editingCommentText, post.comments);
                              }}
                              className="nf-comment-edit-form"
                            >
                              <input
                                type="text"
                                value={editingCommentText}
                                onChange={(e) => setEditingCommentText(e.target.value)}
                                className="input-field nf-comment-edit-input"
                                required
                              />
                              <div className="nf-edit-actions">
                                  <button type="submit" className="btn-save">Save</button>
                                  <button type="button" onClick={() => setEditingCommentId(null)} className="btn-cancel">Cancel</button>
                              </div>
                            </form>
                          ) : (
                            <span className="nf-comment-text">{comment.text}</span>
                          )}
                          <div className="nf-comment-actions">
                            <button
                              className="comment-action-link"
                              onClick={() => {
                                setReplyingToCommentId(replyingToCommentId === comment.id ? null : comment.id);
                                setReplyText('');
                              }}
                            >
                              Reply
                            </button>
                            {currentUser.uid === comment.authorId && editingCommentId !== comment.id && (
                              <>
                                <button
                                  className="comment-action-link"
                                  onClick={() => {
                                    setEditingCommentId(comment.id);
                                    setEditingCommentText(comment.text);
                                  }}
                                >
                                  Edit
                                </button>
                                <button
                                  className="comment-action-link delete"
                                  onClick={() => handleDeleteComment(post.id, 'news', comment.id, post.comments)}
                                >
                                  Delete
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                        {}
                        <div className="nf-replies-list">
                          {comment.replies && comment.replies.map(reply => (
                            <div key={reply.id} className="nf-reply">
                              <div className="nf-reply-header">
                                <span className="nf-reply-author">{reply.authorName}</span>
                                <span className="nf-reply-date">
                                  {reply.createdAt ? new Date(reply.createdAt).toLocaleDateString() : ''}
                                </span>
                              </div>
                              {editingReplyId === reply.id ? (
                                <form
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    handleEditReply(post.id, 'news', comment.id, reply.id, editingReplyText, post.comments);
                                  }}
                                  className="nf-reply-edit-form"
                                >
                                  <input
                                    type="text"
                                    value={editingReplyText}
                                    onChange={(e) => setEditingReplyText(e.target.value)}
                                    className="input-field nf-reply-edit-input"
                                    required
                                  />
                                  <div className="nf-edit-actions">
                                      <button type="submit" className="btn-save">Save</button>
                                      <button type="button" onClick={() => setEditingReplyId(null)} className="btn-cancel">Cancel</button>
                                  </div>
                                </form>
                              ) : (
                                <span className="nf-reply-text">{reply.text}</span>
                              )}
                              <div className="nf-reply-actions">
                                {currentUser.uid === reply.authorId && editingReplyId !== reply.id && (
                                  <>
                                    <button
                                      className="comment-action-link"
                                      onClick={() => {
                                        setEditingReplyId(reply.id);
                                        setEditingReplyText(reply.text);
                                      }}
                                    >
                                      Edit
                                    </button>
                                    <button
                                      className="comment-action-link delete"
                                      onClick={() => handleDeleteReply(post.id, 'news', comment.id, reply.id, post.comments)}
                                    >
                                      Delete
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                        {}
                        {replyingToCommentId === comment.id && (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              handleReply(post.id, 'news', comment.id, comment.authorId, replyText, post.comments);
                            }}
                            className="nf-reply-form slide-up"
                          >
                            <input
                              type="text"
                              placeholder={`Reply to ${comment.authorName}...`}
                              value={replyText}
                              onChange={(e) => setReplyText(e.target.value)}
                              className="input-field nf-reply-input"
                              required
                              autoFocus
                            />
                            <button type="submit" className="btn-primary nf-reply-submit">
                              Reply
                            </button>
                          </form>
                        )}
                      </div>
                    ))}
                    {(!post.comments || post.comments.length === 0) && (
                      <p className="nf-no-comments">No comments yet. Write one below!</p>
                    )}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleComment(post.id, 'news', post.authorId, post.comments);
                    }}
                    className="nf-comment-form"
                  >
                    <input
                      type="text"
                      placeholder="Write a comment..."
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      className="input-field nf-comment-input"
                      required
                    />
                    <button type="submit" className="btn-primary nf-comment-submit">
                      <Send size={12} /> Reply
                    </button>
                  </form>
                </div>
              )}
            </div>
          );
        })}
        {filteredFeed.length === 0 && (
          <p className="nf-empty-state">No matching posts found.</p>
        )}
      </div>
    </div>
  );
}