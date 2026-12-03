import { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import Logo from './Logo';
import {
  Home,
  MessageSquare,
  MessageCircle,
  Bell,
  Package,
  Wrench,
  User,
  LogOut,
  Users
} from 'lucide-react';
import { collection, query, orderBy, limit, onSnapshot, updateDoc, doc, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';
import AuthPage from '../pages/AuthPage';
import './Layout.css';
export default function Layout() {
  const { currentUser, logout, userProfile } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  useEffect(() => {
    if (!currentUser) return;
    const q = query(
      collection(db, 'notifications'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const allNotifs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      const filtered = allNotifs.filter(n => n.target === 'all' || n.target === currentUser.uid);
      setNotifications(filtered);
    }, (err) => {
      console.error("Error fetching notifications:", err);
    });
    return unsubscribe;
  }, [currentUser]);
  useEffect(() => {
    if (!showNotifications) return;
    const handleOutsideClick = (e) => {
      if (!e.target.closest('.ly-notifications-wrapper')) {
        setShowNotifications(false);
      }
    };
    document.addEventListener('click', handleOutsideClick);
    return () => {
      document.removeEventListener('click', handleOutsideClick);
    };
  }, [showNotifications]);

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/');
    } catch (error) {
      console.error('Failed to log out', error);
    }
  };
  const handleNotificationClick = async (notif) => {
    setShowNotifications(false);
    if (currentUser && !notif.readBy?.includes(currentUser.uid)) {
      try {
        const notifRef = doc(db, 'notifications', notif.id);
        const currentReadBy = notif.readBy || [];
        await updateDoc(notifRef, {
          readBy: [...currentReadBy, currentUser.uid]
        });
      } catch (err) {
        console.error("Error marking notification as read:", err);
      }
    }
    if (notif.link) {
      navigate(notif.link);
    }
  };
  const handleMarkAllAsRead = async () => {
    if (!currentUser) return;
    const unreadNotifications = notifications.filter(n => !n.readBy?.includes(currentUser.uid));
    if (unreadNotifications.length === 0) return;
    const batch = writeBatch(db);
    unreadNotifications.forEach(notif => {
      const notifRef = doc(db, 'notifications', notif.id);
      const currentReadBy = notif.readBy || [];
      batch.update(notifRef, {
        readBy: [...currentReadBy, currentUser.uid]
      });
    });
    try {
      await batch.commit();
    } catch (err) {
      console.error("Error marking all notifications as read:", err);
    }
  };
  const getNotifIcon = (type) => {
    switch (type) {
      case 'notice':
        return <Bell size={16} className="notif-icon notice" />;
      case 'tweet':
        return <MessageSquare size={16} className="notif-icon tweet" />;
      case 'news':
        return <MessageSquare size={16} className="notif-icon news" />;
      case 'comment':
        return <MessageCircle size={16} className="notif-icon comment" />;
      case 'reply':
        return <MessageCircle size={16} className="notif-icon reply" />;
      default:
        return <Bell size={16} className="notif-icon" />;
    }
  };
  const formatNotifTime = (timestamp) => {
    if (!timestamp) return 'Just now';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return 'Yesterday';
    return date.toLocaleDateString();
  };
  const unreadCount = currentUser ? notifications.filter(n => !n.readBy?.includes(currentUser.uid)).length : 0;
  if (!currentUser) {
    return (
      <div className="ly-app">
        <AuthPage />
      </div>
    );
  }
  return (
    <div className="ly-app">
      <nav className="top-nav glass-container ly-nav">
        <div className="ly-brand" onClick={() => navigate('/')} style={{ cursor: 'pointer' }}>
          <Logo size={36} className="ly-brand-logo" />
          <div className="ly-brand-text-wrapper">
            <h2 className="ly-brand-title">CommunitySphere</h2>
            <span className="ly-brand-tagline">
              One Community. One Circle.
            </span>
          </div>
        </div>
        <div className="nav-links-container">
          <NavLink to="/channels" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Users size={20} /> Community
          </NavLink>
          <NavLink to="/" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <MessageSquare size={20} /> News Feed
          </NavLink>
          <NavLink to="/notices" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Bell size={20} /> Notices
          </NavLink>
          <NavLink to="/tweets" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <MessageSquare size={20} /> Tweets
          </NavLink>
          <NavLink to="/lendmart" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Package size={20} /> LendMart
          </NavLink>
          <NavLink to="/directory" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Wrench size={20} /> Directory
          </NavLink>
        </div>
        <div className="ly-user-actions">
          {userProfile && (
            <span className="ly-greeting">
              Hello, {userProfile.name}
            </span>
          )}
          <div className="ly-notifications-wrapper">
            <button
              className={`ly-bell-btn ${showNotifications ? 'active' : ''}`}
              onClick={() => setShowNotifications(!showNotifications)}
              title="Notifications"
            >
              <Bell size={20} />
              {unreadCount > 0 && (
                <span className="ly-bell-badge">{unreadCount}</span>
              )}
            </button>
            {showNotifications && (
              <div className="ly-notifications-dropdown glass-panel slide-up">
                <div className="ly-notif-header">
                  <h3>Notifications</h3>
                  {unreadCount > 0 && (
                    <button onClick={handleMarkAllAsRead} className="ly-mark-read-btn">
                      Mark all as read
                    </button>
                  )}
                </div>
                <div className="ly-notif-list">
                  {notifications.length === 0 ? (
                    <div className="ly-notif-empty">No updates yet.</div>
                  ) : (
                    notifications.map(notif => {
                      const isUnread = !notif.readBy?.includes(currentUser.uid);
                      return (
                        <div
                          key={notif.id}
                          className={`ly-notif-item ${isUnread ? 'unread' : ''}`}
                          onClick={() => handleNotificationClick(notif)}
                        >
                          <div className="ly-notif-icon-wrapper">
                            {getNotifIcon(notif.type)}
                          </div>
                          <div className="ly-notif-content">
                            <p className="ly-notif-message">{notif.message}</p>
                            <span className="ly-notif-time">
                              {formatNotifTime(notif.createdAt)}
                            </span>
                          </div>
                          {isUnread && <span className="ly-notif-unread-dot" />}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
          <NavLink to="/profile" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <User size={20} /> Profile
          </NavLink>
          <button onClick={handleLogout} className="btn-secondary ly-logout-btn">
            <LogOut size={18} /> Logout
          </button>
        </div>
      </nav>
      <main className="main-content slide-up">
        <Outlet />
      </main>
    </div>
  );
}