import { createContext, useContext, useState, useEffect } from 'react';
import { useAuth } from './AuthContext';
import {
  subscribeChannels,
  createChannel as createChannelApi,
  verifyChannelPassword
} from '../services/channelService';

const ChannelContext = createContext();

export function useChannels() {
  return useContext(ChannelContext);
}

export function ChannelProvider({ children }) {
  const [channels, setChannels] = useState([]);
  const [activeChannel, setActiveChannel] = useState(null);
  const [unlockedChannelIds, setUnlockedChannelIds] = useState(() => {
    try {
      const saved = localStorage.getItem('unlocked_channels');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);
  const { currentUser, userProfile } = useAuth();

  useEffect(() => {
    localStorage.setItem('unlocked_channels', JSON.stringify(unlockedChannelIds));
  }, [unlockedChannelIds]);

  useEffect(() => {
    const unsubscribe = subscribeChannels(
      (data) => {
        setChannels(data);
        setLoading(false);
        setFetchError(null);
      },
      (err) => {
        console.error("Channel context error:", err);
        setFetchError(err.message || String(err));
        setLoading(false);
      }
    );
    return unsubscribe;
  }, []);

  const createChannel = async ({ name, description, password, photoFile }) => {
    if (!currentUser) throw new Error("Must be logged in to create a channel.");
    const newChan = await createChannelApi({
      name,
      description,
      password,
      photoFile,
      currentUser,
      userProfile
    });

    // Creator automatically unlocks their channel
    setUnlockedChannelIds((prev) => Array.from(new Set([...prev, newChan.id])));
    setActiveChannel(newChan);
    return newChan;
  };

  const unlockChannel = async (channelId, passwordInput) => {
    const target = channels.find((c) => c.id === channelId);
    if (!target) {
      throw new Error("Channel not found.");
    }
    const isCorrect = await verifyChannelPassword(target, passwordInput);
    if (!isCorrect) {
      throw new Error("Incorrect channel password. Access denied.");
    }

    setUnlockedChannelIds((prev) => Array.from(new Set([...prev, channelId])));
    setActiveChannel(target);
    return true;
  };

  const isChannelUnlocked = (channelId) => {
    if (!channelId) return false;
    const target = channels.find((c) => c.id === channelId);
    // If creator is current user, automatically unlocked
    if (target && currentUser && target.creatorId === currentUser.uid) {
      return true;
    }
    return unlockedChannelIds.includes(channelId);
  };

  const selectChannel = (channelId) => {
    const target = channels.find((c) => c.id === channelId);
    if (target) {
      setActiveChannel(target);
    }
  };

  const leaveActiveChannel = () => {
    setActiveChannel(null);
  };

  const value = {
    channels,
    activeChannel,
    unlockedChannelIds,
    loading,
    fetchError,
    createChannel,
    unlockChannel,
    isChannelUnlocked,
    selectChannel,
    leaveActiveChannel,
    setActiveChannel
  };

  return (
    <ChannelContext.Provider value={value}>
      {children}
    </ChannelContext.Provider>
  );
}
