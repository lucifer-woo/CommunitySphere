import { 
  collection, 
  query, 
  orderBy, 
  onSnapshot, 
  addDoc, 
  serverTimestamp, 
  doc, 
  updateDoc, 
  deleteDoc 
} from 'firebase/firestore';
import { db } from '../firebase';
import { uploadImageToCloudinary } from '../utils/cloudinary';

const COLLECTION_NAME = 'lendmart';

/**
 * Store a new LendMart item with Cloudinary image data string into Firebase Firestore database
 */
export const postLendMartItem = async ({
  type,
  title,
  description,
  contactPhone,
  imageFile,
  currentUser,
  userProfile,
  channelId = null
}) => {
  let imageUrl = null;
  let publicId = null;

  // Upload image to Cloudinary to obtain secure URL string and public ID
  if (imageFile) {
    const uploadRes = await uploadImageToCloudinary(imageFile);
    imageUrl = uploadRes.url;
    publicId = uploadRes.publicId;
  }

  // Update user profile phone in Firebase database if missing
  if (!userProfile?.phone && contactPhone) {
    try {
      await updateDoc(doc(db, 'users', currentUser.uid), { phone: contactPhone });
    } catch (profileErr) {
      console.warn("Could not update user profile phone number in Firebase:", profileErr);
    }
  }

  // Add document containing image string and metadata to Firebase database
  const docRef = await addDoc(collection(db, COLLECTION_NAME), {
    type,
    title,
    description,
    imageUrl,
    publicId,
    channelId: channelId || null,
    authorId: currentUser.uid,
    authorName: userProfile?.name || 'Anonymous',
    authorPhone: contactPhone,
    authorEmail: currentUser.email,
    createdAt: serverTimestamp(),
    status: 'available'
  });

  return docRef.id;
};

/**
 * Retrieve LendMart item data strings from Firebase database in real-time.
 * Supports optional channelId filtering for private channel spaces.
 */
export const subscribeLendMartItems = (onData, onError, channelId = null) => {
  const q = query(
    collection(db, COLLECTION_NAME),
    orderBy('createdAt', 'desc')
  );

  return onSnapshot(
    q,
    (snapshot) => {
      let items = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data()
      }));

      if (channelId) {
        items = items.filter((item) => item.channelId === channelId);
      } else {
        // Main general feed shows items not associated with private channels
        items = items.filter((item) => !item.channelId);
      }

      onData(items);
    },
    (err) => {
      console.error("Firebase Database read error:", err);
      if (onError) onError(err);
    }
  );
};

/**
 * Delete a LendMart item from Firebase database
 */
export const deleteLendMartItem = async (id) => {
  await deleteDoc(doc(db, COLLECTION_NAME, id));
};

/**
 * Update LendMart item description in Firebase database
 */
export const updateLendMartDescription = async (id, description) => {
  await updateDoc(doc(db, COLLECTION_NAME, id), {
    description
  });
};

/**
 * Toggle item availability status in Firebase database
 */
export const toggleLendMartStatus = async (id, currentStatus) => {
  const newStatus = currentStatus === 'available' ? 'unavailable' : 'available';
  await updateDoc(doc(db, COLLECTION_NAME, id), {
    status: newStatus
  });
};
