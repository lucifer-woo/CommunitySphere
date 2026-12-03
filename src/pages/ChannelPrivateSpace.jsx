import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useChannels } from '../contexts/ChannelContext';
import CloudinaryImage from '../components/CloudinaryImage';
import NewsFeed from './NewsFeed';
import NoticeBoard from './NoticeBoard';
import LocalTweets from './LocalTweets';
import LendMart from './LendMart';
import SupporterDirectory from './SupporterDirectory';
import {
  MessageSquare,
  Bell,
  Package,
  Wrench,
  Lock,
  ArrowLeft,
  ShieldCheck,
  LogOut
} from 'lucide-react';
import './ChannelPrivateSpace.css';

export default function ChannelPrivateSpace() {
  const { channelId } = useParams();
  const navigate = useNavigate();
  const { channels, isChannelUnlocked, selectChannel } = useChannels();

  const [activeTab, setActiveTab] = useState('news'); // 'news', 'notices', 'tweets', 'lendmart', 'directory'

  const channel = channels.find((c) => c.id === channelId);
  const unlocked = isChannelUnlocked(channelId);

  useEffect(() => {
    if (channel) {
      selectChannel(channel.id);
    }
  }, [channel]);

  if (!channel) {
    return (
      <div className="fade-in cps-container">
        <div className="glass-panel cps-error-card">
          <h2>Channel Not Found</h2>
          <p>The channel you are looking for does not exist or has been removed.</p>
          <button onClick={() => navigate('/channels')} className="btn-primary" style={{ marginTop: '16px' }}>
            <ArrowLeft size={18} /> Back to Channels
          </button>
        </div>
      </div>
    );
  }

  if (!unlocked) {
    return (
      <div className="fade-in cps-container">
        <div className="glass-panel cps-error-card">
          <Lock size={48} color="var(--primary)" style={{ marginBottom: '12px' }} />
          <h2>Private Community Locked</h2>
          <p>You must enter the community password on the Community page to access this private space.</p>
          <button onClick={() => navigate('/channels')} className="btn-primary" style={{ marginTop: '16px' }}>
            <ArrowLeft size={18} /> Go to Communities to Unlock
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fade-in cps-container">
      {/* Channel Private Header */}
      <div className="glass-panel cps-header">
        <div className="cps-header-left">
          <button onClick={() => navigate('/channels')} className="cps-back-btn" title="Back to All Communities">
            <ArrowLeft size={20} />
          </button>
          <div className="cps-avatar-wrapper">
            {channel.imageUrl || channel.publicId ? (
              <CloudinaryImage
                publicId={channel.publicId}
                imageUrl={channel.imageUrl}
                alt={channel.name}
                className="cps-avatar-img"
                width={120}
                height={120}
              />
            ) : (
              <div className="cps-avatar-fallback">
                <MessageSquare size={28} />
              </div>
            )}
          </div>
          <div className="cps-title-info">
            <div className="cps-title-row">
              <h1 className="cps-channel-name">{channel.name}</h1>
              <span className="cps-private-badge">
                <ShieldCheck size={14} /> PRIVATE COMMUNITY SPACE
              </span>
            </div>
            <p className="cps-channel-desc">
              {channel.description || 'Welcome to this private community space. Share notices, tweets, LendMart items, and directory services scoped to this community.'}
            </p>
          </div>
        </div>

        <button onClick={() => navigate('/channels')} className="btn-secondary cps-exit-btn">
          <LogOut size={16} /> Exit Space
        </button>
      </div>

      {/* Private Space Navigation Tabs */}
      <div className="cps-tabs">
        <button
          onClick={() => setActiveTab('news')}
          className={`cps-tab-btn ${activeTab === 'news' ? 'active' : ''}`}
        >
          <MessageSquare size={18} /> News Feed
        </button>
        <button
          onClick={() => setActiveTab('notices')}
          className={`cps-tab-btn ${activeTab === 'notices' ? 'active' : ''}`}
        >
          <Bell size={18} /> Notices
        </button>
        <button
          onClick={() => setActiveTab('tweets')}
          className={`cps-tab-btn ${activeTab === 'tweets' ? 'active' : ''}`}
        >
          <MessageSquare size={18} /> Tweets
        </button>
        <button
          onClick={() => setActiveTab('lendmart')}
          className={`cps-tab-btn ${activeTab === 'lendmart' ? 'active' : ''}`}
        >
          <Package size={18} /> LendMart
        </button>
        <button
          onClick={() => setActiveTab('directory')}
          className={`cps-tab-btn ${activeTab === 'directory' ? 'active' : ''}`}
        >
          <Wrench size={18} /> Directory
        </button>
      </div>

      {/* Private Space Content */}
      <div className="cps-content-view">
        {activeTab === 'news' && <NewsFeed channelId={channel.id} />}
        {activeTab === 'notices' && <NoticeBoard channelId={channel.id} />}
        {activeTab === 'tweets' && <LocalTweets channelId={channel.id} />}
        {activeTab === 'lendmart' && <LendMart channelId={channel.id} />}
        {activeTab === 'directory' && <SupporterDirectory channelId={channel.id} />}
      </div>
    </div>
  );
}
