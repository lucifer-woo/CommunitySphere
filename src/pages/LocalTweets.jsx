import { useState, useEffect } from 'react';
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  addDoc,
  updateDoc,
  doc,
  serverTimestamp,
  deleteDoc,
  limit
} from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { uploadImageToCloudinary } from '../utils/cloudinary';
import CloudinaryImage from '../components/CloudinaryImage';
import ImagePreviewModal from '../components/ImagePreviewModal';
import {
  ThumbsUp,
  ThumbsDown,
  MessageCircle,
  Send,
  Trash2,
  AlertCircle,
  Search,
  Users,
  TrendingUp,
  Share2,
  Check,
  Phone,
  Mail,
  UserCheck,
  Image as ImageIcon,
  X,
  Eye,
  Plus,
  Flame
} from 'lucide-react';
import './LocalTweets.css';

export default function LocalTweets({ channelId = null }) {
  const [tweets, setTweets] = useState([]);
  const [newTweet, setNewTweet] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const { userProfile, currentUser } = useAuth();
  const [commentingOn, setCommentingOn] = useState(null);
  const [commentText, setCommentText] = useState('');
  const [fetchError, setFetchError] = useState(null);
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editingCommentText, setEditingCommentText] = useState('');
  const [replyingToCommentId, setReplyingToCommentId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [editingReplyText, setEditingReplyText] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Community members state for X-style right sidebar
  const [communityMembers, setCommunityMembers] = useState([]);

  // Fetch tweets in real-time
  useEffect(() => {
    const q = query(collection(db, 'tweets'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        let docs = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        if (channelId) {
          docs = docs.filter((item) => item.channelId === channelId);
        } else {
          docs = docs.filter((item) => !item.channelId);
        }
        setTweets(docs);
        setFetchError(null);
      },
      (err) => {
        console.error("Error fetching tweets:", err);
        setFetchError(err.message || String(err));
      }
    );
    return unsubscribe;
  }, [channelId]);

  // Fetch users from Firestore for right sidebar
  useEffect(() => {
    const qUsers = query(collection(db, 'users'), limit(15));
    const unsubscribeUsers = onSnapshot(
      qUsers,
      (snapshot) => {
        const usersList = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data()
        }));
        setCommunityMembers(usersList);
      },
      (err) => {
        console.warn("Notice: Using fallback member list derived from posts:", err);
      }
    );
    return unsubscribeUsers;
  }, []);

  // Derive unique active members if communityMembers is empty
  const activeMembersList =
    communityMembers.length > 0
      ? communityMembers
      : Array.from(
          new Map(
            tweets.map((t) => [
              t.authorId,
              {
                id: t.authorId,
                name: t.authorName || 'Community Member',
                email: t.authorEmail || 'member@community.com',
                phone: t.authorPhone || ''
              }
            ])
          ).values()
        );

  const filteredTweets = tweets.filter(
    (t) =>
      t.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.authorName && t.authorName.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  // Dynamic Trending Calculation based on real Likes (Upvotes) & Comments Count
  const getTrendingItems = () => {
    const hashtagMap = new Map();

    tweets.forEach((tweet) => {
      const likesCount = tweet.upvotes?.length || 0;
      const commentsCount = tweet.comments?.length || 0;
      const totalScore = likesCount * 2 + commentsCount * 3 + 1;

      // Extract explicit hashtags if any
      const matches = tweet.content ? tweet.content.match(/#[a-zA-Z0-9_]+/g) : null;
      if (matches) {
        matches.forEach((tag) => {
          const lowerTag = tag.toLowerCase();
          const existing = hashtagMap.get(lowerTag) || {
            tag,
            likes: 0,
            comments: 0,
            posts: 0,
            score: 0
          };
          existing.likes += likesCount;
          existing.comments += commentsCount;
          existing.posts += 1;
          existing.score += totalScore;
          hashtagMap.set(lowerTag, existing);
        });
      }
    });

    const hashtagList = Array.from(hashtagMap.values()).sort((a, b) => b.score - a.score);

    // Top Engaged Posts sorted by Likes & Comments Count
    const topPosts = [...tweets]
      .map((t) => ({
        ...t,
        likesCount: t.upvotes?.length || 0,
        commentsCount: t.comments?.length || 0,
        score: (t.upvotes?.length || 0) * 3 + (t.comments?.length || 0) * 2
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);

    return { hashtagList, topPosts };
  };

  const { hashtagList, topPosts } = getTrendingItems();

  const handleTweet = async (e) => {
    e.preventDefault();
    if (!newTweet.trim() && !imageFile) return;
    if (newTweet.length > 600) {
      alert("Tweets must be 600 characters or less.");
      return;
    }
    setUploading(true);
    let photoUrl = '';
    let publicId = null;
    try {
      if (imageFile) {
        const uploadRes = await uploadImageToCloudinary(imageFile);
        photoUrl = uploadRes.url;
        publicId = uploadRes.publicId;
      }

      await addDoc(collection(db, 'tweets'), {
        content: newTweet,
        photoUrl,
        publicId,
        channelId: channelId || null,
        authorId: currentUser.uid,
        authorName: userProfile?.name || 'Anonymous',
        authorEmail: currentUser.email || '',
        createdAt: serverTimestamp(),
        upvotes: [],
        downvotes: [],
        comments: []
      });

      try {
        await addDoc(collection(db, 'notifications'), {
          type: 'tweet',
          title: 'New Tweet',
          message: `${userProfile?.name || 'Anonymous'} posted: "${newTweet.substring(0, 30)}${newTweet.length > 30 ? '...' : ''}"`,
          senderId: currentUser.uid,
          senderName: userProfile?.name || 'Anonymous',
          createdAt: serverTimestamp(),
          readBy: [],
          target: 'all',
          link: '/tweets'
        });
      } catch (err) {
        console.warn("Notification notice:", err);
      }

      setNewTweet('');
      setImageFile(null);
      setShowCreateModal(false);
    } catch (err) {
      console.error("Error posting tweet:", err);
      alert("Failed to post tweet: " + err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleVote = async (tweetId, type, currentUpvotes = [], currentDownvotes = []) => {
    const tweetRef = doc(db, 'tweets', tweetId);
    const userId = currentUser.uid;
    let newUpvotes = [...currentUpvotes];
    let newDownvotes = [...currentDownvotes];

    if (type === 'up') {
      if (newUpvotes.includes(userId)) {
        newUpvotes = newUpvotes.filter((id) => id !== userId);
      } else {
        newUpvotes.push(userId);
        newDownvotes = newDownvotes.filter((id) => id !== userId);
      }
    } else {
      if (newDownvotes.includes(userId)) {
        newDownvotes = newDownvotes.filter((id) => id !== userId);
      } else {
        newDownvotes.push(userId);
        newUpvotes = newUpvotes.filter((id) => id !== userId);
      }
    }

    try {
      await updateDoc(tweetRef, {
        upvotes: newUpvotes,
        downvotes: newDownvotes
      });
    } catch (err) {
      console.error("Error voting:", err);
    }
  };

  const handleComment = async (tweetId, tweetAuthorId, currentComments = []) => {
    if (!commentText.trim()) return;
    const tweetRef = doc(db, 'tweets', tweetId);
    const newComment = {
      id: Date.now().toString(),
      authorId: currentUser.uid,
      authorName: userProfile?.name || 'Anonymous',
      text: commentText,
      createdAt: new Date().toISOString(),
      replies: []
    };

    try {
      await updateDoc(tweetRef, {
        comments: [...currentComments, newComment]
      });
      setCommentText('');
    } catch (err) {
      console.error("Error adding comment:", err);
    }
  };

  const handleEditComment = async (tweetId, commentId, newText, currentComments = []) => {
    if (!newText.trim()) return;
    const tweetRef = doc(db, 'tweets', tweetId);
    const updatedComments = currentComments.map((c) => {
      if (c.id === commentId) {
        return { ...c, text: newText };
      }
      return c;
    });

    try {
      await updateDoc(tweetRef, { comments: updatedComments });
      setEditingCommentId(null);
    } catch (err) {
      console.error("Error editing comment:", err);
    }
  };

  const handleDeleteComment = async (tweetId, commentId, currentComments = []) => {
    if (!window.confirm("Delete this comment?")) return;
    const tweetRef = doc(db, 'tweets', tweetId);
    const updatedComments = currentComments.filter((c) => c.id !== commentId);

    try {
      await updateDoc(tweetRef, { comments: updatedComments });
    } catch (err) {
      console.error("Error deleting comment:", err);
    }
  };

  const handleReply = async (tweetId, commentId, textInput, currentComments = []) => {
    if (!textInput.trim()) return;
    const tweetRef = doc(db, 'tweets', tweetId);
    const newReply = {
      id: Date.now().toString(),
      authorId: currentUser.uid,
      authorName: userProfile?.name || 'Anonymous',
      text: textInput,
      createdAt: new Date().toISOString()
    };

    const updatedComments = currentComments.map((c) => {
      if (c.id === commentId) {
        const replies = c.replies || [];
        return { ...c, replies: [...replies, newReply] };
      }
      return c;
    });

    try {
      await updateDoc(tweetRef, { comments: updatedComments });
      setReplyingToCommentId(null);
      setReplyText('');
    } catch (err) {
      console.error("Error adding reply:", err);
    }
  };

  const handleDelete = async (tweetId) => {
    if (window.confirm('Delete this tweet?')) {
      try {
        await deleteDoc(doc(db, 'tweets', tweetId));
      } catch (err) {
        console.error("Error deleting tweet:", err);
      }
    }
  };

  const handleCopyLink = (tweetId) => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedId(tweetId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getInitials = (name) => {
    if (!name) return 'U';
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase();
  };

  return (
    <div className="fade-in lt-x-wrapper">
      {/* Main Timeline Feed (Left Column) */}
      <div className="lt-x-main">
        {/* Sticky Header */}
        <div className="glass-panel lt-x-top-header">
          <div className="lt-x-header-title-row">
            <h1 className="heading-gradient lt-x-title">Community Feed</h1>
            <span className="lt-x-live-badge">LIVE</span>
          </div>

          <div className="lt-x-header-right-tools">
            <div className="lt-x-search-box">
              <Search size={16} className="lt-x-search-icon" />
              <input
                type="text"
                placeholder="Search tweets or members..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input-field lt-x-search-input"
              />
            </div>

            <button
              onClick={() => setShowCreateModal(true)}
              className="btn-primary lt-x-header-post-btn"
            >
              <Plus size={18} /> Create Post
            </button>
          </div>
        </div>

        {fetchError && (
          <div className="firebase-diagnostic-banner">
            <AlertCircle size={20} className="banner-icon" />
            <div className="banner-content">
              <h3>Database Connection Issue</h3>
              <p className="error-msg">{fetchError}</p>
            </div>
          </div>
        )}

        {/* Quick Post Prompt Card */}
        <div
          className="glass-panel lt-x-prompt-box"
          onClick={() => setShowCreateModal(true)}
          title="Click to Create Post"
        >
          <div className="lt-x-compose-avatar">
            {getInitials(userProfile?.name)}
          </div>
          <div className="lt-x-prompt-input-fake">
            What's happening in the community?!
          </div>
          <button className="btn-primary lt-x-prompt-btn">
            <Plus size={16} /> Post
          </button>
        </div>

        {/* X-Style Tweets List */}
        <div className="lt-x-feed">
          {filteredTweets.map((tweet) => (
            <div key={tweet.id} className="glass-panel lt-x-card">
              <div className="lt-x-card-avatar">
                {getInitials(tweet.authorName)}
              </div>

              <div className="lt-x-card-content-col">
                <div className="lt-x-card-header">
                  <div className="lt-x-author-info">
                    <span className="lt-x-author-name">{tweet.authorName || 'Anonymous'}</span>
                    <span className="lt-x-author-handle">
                      @{tweet.authorName ? tweet.authorName.toLowerCase().replace(/\s+/g, '') : 'user'}
                    </span>
                    <span className="lt-x-dot">•</span>
                    <span className="lt-x-time">
                      {tweet.createdAt?.toDate ? tweet.createdAt.toDate().toLocaleString() : 'Just now'}
                    </span>
                  </div>
                  {currentUser && currentUser.uid === tweet.authorId && (
                    <button
                      className="lt-x-delete-icon"
                      onClick={() => handleDelete(tweet.id)}
                      title="Delete Tweet"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>

                <div className="lt-x-body-text">{tweet.content}</div>

                {(tweet.publicId || tweet.photoUrl) && (
                  <div
                    className="lt-x-tweet-photo-container"
                    onClick={() =>
                      setPreviewImage({
                        publicId: tweet.publicId,
                        imageUrl: tweet.photoUrl,
                        title: tweet.content ? tweet.content.substring(0, 35) : 'Tweet Photo'
                      })
                    }
                    style={{ cursor: 'pointer' }}
                    title="Click to Fullscreen Preview & Download Photo"
                  >
                    <CloudinaryImage
                      publicId={tweet.publicId}
                      imageUrl={tweet.photoUrl}
                      alt="Tweet attachment"
                      className="lt-x-tweet-photo"
                    />
                    <div className="lt-x-photo-overlay-badge">
                      <Eye size={13} /> Full Preview & Download
                    </div>
                  </div>
                )}

                {/* X Action Bar */}
                <div className="lt-x-action-bar">
                  <button
                    className={`lt-x-act-btn ${commentingOn === tweet.id ? 'active' : ''}`}
                    onClick={() => setCommentingOn(commentingOn === tweet.id ? null : tweet.id)}
                    title="Reply / Comment"
                  >
                    <MessageCircle size={17} />
                    <span>{tweet.comments?.length || 0}</span>
                  </button>

                  <button
                    className={`lt-x-act-btn ${tweet.upvotes?.includes(currentUser?.uid) ? 'active-like' : ''}`}
                    onClick={() => handleVote(tweet.id, 'up', tweet.upvotes, tweet.downvotes)}
                    title="Like / Upvote"
                  >
                    <ThumbsUp size={17} />
                    <span>{tweet.upvotes?.length || 0}</span>
                  </button>

                  <button
                    className={`lt-x-act-btn ${tweet.downvotes?.includes(currentUser?.uid) ? 'active-dislike' : ''}`}
                    onClick={() => handleVote(tweet.id, 'down', tweet.upvotes, tweet.downvotes)}
                    title="Dislike"
                  >
                    <ThumbsDown size={17} />
                    <span>{tweet.downvotes?.length || 0}</span>
                  </button>

                  <button
                    className="lt-x-act-btn"
                    onClick={() => handleCopyLink(tweet.id)}
                    title="Share Link"
                  >
                    {copiedId === tweet.id ? (
                      <Check size={17} color="var(--success)" />
                    ) : (
                      <Share2 size={17} />
                    )}
                  </button>
                </div>

                {/* Comments Section */}
                {commentingOn === tweet.id && (
                  <div className="lt-x-comments-section slide-up">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleComment(tweet.id, tweet.authorId, tweet.comments);
                      }}
                      className="lt-x-comment-form"
                    >
                      <input
                        type="text"
                        placeholder="Post your reply..."
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        className="input-field lt-x-comment-input"
                        required
                      />
                      <button type="submit" className="btn-primary lt-x-reply-btn">
                        Reply
                      </button>
                    </form>

                    <div className="lt-x-comments-list">
                      {tweet.comments &&
                        tweet.comments.map((comment) => (
                          <div key={comment.id} className="lt-x-comment-item">
                            <div className="lt-x-comment-avatar">
                              {getInitials(comment.authorName)}
                            </div>
                            <div className="lt-x-comment-body">
                              <div className="lt-x-comment-author-row">
                                <span className="lt-x-comment-name">{comment.authorName}</span>
                                <span className="lt-x-comment-time">
                                  {comment.createdAt ? new Date(comment.createdAt).toLocaleDateString() : ''}
                                </span>
                              </div>

                              {editingCommentId === comment.id ? (
                                <form
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    handleEditComment(
                                      tweet.id,
                                      comment.id,
                                      editingCommentText,
                                      tweet.comments
                                    );
                                  }}
                                  className="lt-x-edit-form"
                                >
                                  <input
                                    type="text"
                                    value={editingCommentText}
                                    onChange={(e) => setEditingCommentText(e.target.value)}
                                    className="input-field"
                                    required
                                  />
                                  <div className="lt-x-edit-btns">
                                    <button type="submit" className="btn-primary">Save</button>
                                    <button type="button" onClick={() => setEditingCommentId(null)} className="btn-secondary">Cancel</button>
                                  </div>
                                </form>
                              ) : (
                                <p className="lt-x-comment-text">{comment.text}</p>
                              )}

                              <div className="lt-x-comment-actions">
                                <button
                                  className="lt-x-sub-link"
                                  onClick={() => {
                                    setReplyingToCommentId(
                                      replyingToCommentId === comment.id ? null : comment.id
                                    );
                                    setReplyText('');
                                  }}
                                >
                                  Reply
                                </button>
                                {currentUser && currentUser.uid === comment.authorId && (
                                  <>
                                    <button
                                      className="lt-x-sub-link"
                                      onClick={() => {
                                        setEditingCommentId(comment.id);
                                        setEditingCommentText(comment.text);
                                      }}
                                    >
                                      Edit
                                    </button>
                                    <button
                                      className="lt-x-sub-link delete"
                                      onClick={() =>
                                        handleDeleteComment(tweet.id, comment.id, tweet.comments)
                                      }
                                    >
                                      Delete
                                    </button>
                                  </>
                                )}
                              </div>

                              {/* Nested Replies */}
                              {comment.replies && comment.replies.length > 0 && (
                                <div className="lt-x-nested-replies">
                                  {comment.replies.map((reply) => (
                                    <div key={reply.id} className="lt-x-reply-item">
                                      <span className="lt-x-reply-name">{reply.authorName}</span>: {reply.text}
                                    </div>
                                  ))}
                                </div>
                              )}

                              {replyingToCommentId === comment.id && (
                                <form
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    handleReply(
                                      tweet.id,
                                      comment.id,
                                      replyText,
                                      tweet.comments
                                    );
                                  }}
                                  className="lt-x-reply-input-row"
                                >
                                  <input
                                    type="text"
                                    placeholder={`Reply to ${comment.authorName}...`}
                                    value={replyText}
                                    onChange={(e) => setReplyText(e.target.value)}
                                    className="input-field"
                                    required
                                    autoFocus
                                  />
                                  <button type="submit" className="btn-primary">
                                    Send
                                  </button>
                                </form>
                              )}
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}

          {filteredTweets.length === 0 && (
            <div className="glass-panel lt-x-empty-box">
              <MessageCircle size={42} className="lt-x-empty-icon" />
              <h3>No Tweets Yet</h3>
              <p>Be the first to start a conversation in the community feed!</p>
            </div>
          )}
        </div>
      </div>

      {/* Right Sidebar (X-Style People in Forum & Trends) */}
      <div className="lt-x-sidebar">
        {/* Widget 1: Forum Members / People List */}
        <div className="glass-panel lt-x-widget">
          <div className="lt-x-widget-header">
            <Users size={20} className="lt-x-widget-icon" />
            <h3 className="lt-x-widget-title">People in Forum</h3>
          </div>

          <div className="lt-x-members-list">
            {activeMembersList.map((member) => (
              <div key={member.id} className="lt-x-member-item">
                <div className="lt-x-member-avatar-wrap">
                  <div className="lt-x-member-avatar">
                    {getInitials(member.name)}
                  </div>
                  <span className="lt-x-online-dot" title="Online Member" />
                </div>

                <div className="lt-x-member-info">
                  <div className="lt-x-member-name">{member.name}</div>
                  <div className="lt-x-member-sub">
                    @{member.name ? member.name.toLowerCase().replace(/\s+/g, '') : 'member'}
                  </div>
                </div>

                <div className="lt-x-member-badge">
                  <UserCheck size={14} /> Active
                </div>
              </div>
            ))}

            {activeMembersList.length === 0 && (
              <p className="lt-x-no-members">No active members found.</p>
            )}
          </div>
        </div>

        {/* Widget 2: Trending Topics by Likes & Engagement Counts */}
        <div className="glass-panel lt-x-widget">
          <div className="lt-x-widget-header">
            <TrendingUp size={20} className="lt-x-widget-icon" />
            <h3 className="lt-x-widget-title">Trending in Community</h3>
          </div>

          <div className="lt-x-trends-list">
            {/* Display Hashtags if present */}
            {hashtagList.map((item, idx) => (
              <div
                key={item.tag}
                className="lt-x-trend-item"
                onClick={() => setSearchQuery(item.tag)}
                title={`Filter by ${item.tag}`}
              >
                <div className="lt-x-trend-rank-row">
                  <span className="lt-x-trend-cat">#{idx + 1} Trending Hashtag</span>
                  <Flame size={14} className="lt-x-flame-icon" />
                </div>
                <span className="lt-x-trend-tag">{item.tag}</span>
                <span className="lt-x-trend-count">
                  👍 {item.likes} likes • 💬 {item.comments} comments ({item.posts} posts)
                </span>
              </div>
            ))}

            {/* Display Top Posts by Likes & Comments Counts */}
            {topPosts.map((post, idx) => (
              <div
                key={post.id}
                className="lt-x-trend-item"
                onClick={() => setSearchQuery(post.authorName || post.content.substring(0, 15))}
                title="Click to view post"
              >
                <div className="lt-x-trend-header-row">
                  <span className="lt-x-rank-num">#{idx + 1}</span>
                  <span className="lt-x-trend-author">{post.authorName}</span>
                </div>
                <p className="lt-x-trend-snippet">
                  {post.content.length > 60 ? post.content.substring(0, 60) + '...' : post.content}
                </p>
                <div className="lt-x-trend-stats-pill">
                  <span className="lt-x-stat-badge">👍 {post.likesCount}</span>
                  <span className="lt-x-stat-badge">💬 {post.commentsCount}</span>
                </div>
              </div>
            ))}

            {topPosts.length === 0 && (
              <p className="lt-x-no-members">No trending posts yet. Like or comment on posts to boost them!</p>
            )}
          </div>
        </div>
      </div>
      {/* Floating Action + Button */}
      <button
        className="lt-x-fab"
        onClick={() => setShowCreateModal(true)}
        title="Create New Post"
      >
        <Plus size={26} />
      </button>

      {/* Create Tweet / Post Popup Modal */}
      {showCreateModal && (
        <div
          className="lt-x-modal-overlay"
          onClick={() => setShowCreateModal(false)}
        >
          <div
            className="glass-panel lt-x-modal-content"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="lt-x-modal-header">
              <div className="lt-x-modal-title-row">
                <div className="lt-x-compose-avatar">
                  {getInitials(userProfile?.name)}
                </div>
                <div>
                  <h3 className="lt-x-modal-title">Create Community Post</h3>
                  <span className="lt-x-modal-sub">
                    Share news, thoughts, or photos with the forum
                  </span>
                </div>
              </div>
              <button
                className="lt-x-modal-close"
                onClick={() => setShowCreateModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleTweet} className="lt-x-modal-form">
              <textarea
                placeholder="What's happening in the community?!"
                value={newTweet}
                onChange={(e) => setNewTweet(e.target.value)}
                rows="4"
                className="input-field lt-x-modal-textarea"
                autoFocus
              />

              {imageFile && (
                <div className="lt-x-image-preview-bar">
                  <ImageIcon size={16} color="var(--primary-color)" />
                  <span className="lt-x-image-preview-name">{imageFile.name}</span>
                  <button
                    type="button"
                    onClick={() => setImageFile(null)}
                    className="lt-x-image-remove-btn"
                    title="Remove image"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}

              <div className="lt-x-modal-footer">
                <div className="lt-x-compose-media-tools">
                  <label className="lt-x-media-label" title="Attach Photo to Post">
                    <ImageIcon size={19} />
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setImageFile(e.target.files[0])}
                      className="lt-x-hidden-file-input"
                    />
                  </label>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    {imageFile ? 'Photo attached' : 'Add Photo'}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <span className={`lt-char-count ${newTweet.length > 600 ? 'over-limit' : ''}`}>
                    {newTweet.length}/600
                  </span>
                  <button
                    type="submit"
                    className="btn-primary lt-x-post-btn"
                    disabled={uploading || newTweet.length > 600 || (!newTweet.trim() && !imageFile)}
                  >
                    <Send size={15} /> {uploading ? 'Posting...' : 'Post Tweet'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Fullscreen Photo Preview Lightbox Modal */}
      {previewImage && (
        <ImagePreviewModal
          publicId={previewImage.publicId}
          imageUrl={previewImage.imageUrl}
          altTitle={previewImage.title || 'Tweet Attachment'}
          onClose={() => setPreviewImage(null)}
        />
      )}
    </div>
  );
}