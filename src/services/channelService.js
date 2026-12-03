import {
  collection,
  query,
  orderBy,
  onSnapshot,
  addDoc,
  serverTimestamp,
  doc,
  updateDoc,
  getDoc
} from 'firebase/firestore';
import { db } from '../firebase';
import { uploadImageToCloudinary } from '../utils/cloudinary';

const COLLECTION_NAME = 'channels';

/**
 * Hash raw passwords with Web Crypto SHA-256 to ensure no plaintext secrets are stored
 */
export const hashPassword = async (rawPassword) => {
  if (!rawPassword) return '';
  const encoder = new TextEncoder();
  const data = encoder.encode(rawPassword.trim());
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
};

/**
 * Create a new Forum Channel with Cloudinary profile photo and password
 */
export const createChannel = async ({
  name,
  description = '',
  password,
  photoFile,
  currentUser,
  userProfile
}) => {
  if (!name.trim() || !password.trim()) {
    throw new Error('Channel name and password are required.');
  }

  let imageUrl = null;
  let publicId = null;

  // Upload channel profile photo to Cloudinary
  if (photoFile) {
    const uploadRes = await uploadImageToCloudinary(photoFile);
    imageUrl = uploadRes.url;
    publicId = uploadRes.publicId;
  }

  const hashedPassword = await hashPassword(password);

  const docRef = await addDoc(collection(db, COLLECTION_NAME), {
    name: name.trim(),
    description: description.trim(),
    password: hashedPassword, // Store one-way cryptographic hash
    imageUrl,
    publicId,
    creatorId: currentUser.uid,
    creatorName: userProfile?.name || 'Anonymous',
    createdAt: serverTimestamp(),
    membersCount: 1,
    unlockedUsers: [currentUser.uid]
  });

  return {
    id: docRef.id,
    name: name.trim(),
    description: description.trim(),
    imageUrl,
    publicId,
    creatorId: currentUser.uid,
    creatorName: userProfile?.name || 'Anonymous'
  };
};

/**
 * Subscribe to all channels in real-time
 */
export const subscribeChannels = (onData, onError) => {
  const q = query(
    collection(db, COLLECTION_NAME),
    orderBy('createdAt', 'desc')
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const channels = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data()
      }));
      onData(channels);
    },
    (err) => {
      console.error("Firebase Channels read error:", err);
      if (onError) onError(err);
    }
  );
};

/**
 * Verify password for a channel (supports both SHA-256 hash and legacy plaintext)
 */
export const verifyChannelPassword = async (channel, inputPassword) => {
  if (!channel || !channel.password) return false;
  const trimmed = (inputPassword || '').trim();
  if (channel.password === trimmed) return true;
  const hashedInput = await hashPassword(trimmed);
  return channel.password === hashedInput;
};
