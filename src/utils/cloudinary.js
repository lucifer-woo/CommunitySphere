import { Cloudinary } from '@cloudinary/url-gen';
import { auto } from '@cloudinary/url-gen/actions/resize';
import { autoGravity } from '@cloudinary/url-gen/qualifiers/gravity';

export const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || '';

// Initialize Cloudinary instance with cloudName
export const cld = new Cloudinary({
  cloud: {
    cloudName: CLOUD_NAME
  }
});

/**
 * Generate a transformed Cloudinary Image instance for AdvancedImage component.
 * Uses auto-format, auto-quality, and auto-gravity aspect cropping.
 */
export const getCloudinaryImage = (publicId, width = 500, height = 500) => {
  if (!publicId) return null;
  return cld
    .image(publicId)
    .format('auto')
    .quality('auto')
    .resize(auto().gravity(autoGravity()).width(width).height(height));
};

/**
 * Helper to extract public ID if a full Cloudinary URL is provided
 */
export const extractPublicId = (url) => {
  if (!url || typeof url !== 'string') return null;
  if (url.includes('res.cloudinary.com')) {
    try {
      const parts = url.split('/upload/');
      if (parts.length > 1) {
        let path = parts[1];
        // remove version string like v123456789/
        path = path.replace(/^v\d+\//, '');
        // remove file extension
        return path.substring(0, path.lastIndexOf('.')) || path;
      }
    } catch (e) {
      console.warn("Failed to extract Cloudinary public_id from URL:", e);
    }
  }
  return null;
};

/**
 * Helper to read a File object into a base64 Data URL string
 */
export const fileToDataString = (file) => {
  return new Promise((resolve, reject) => {
    if (!file) {
      resolve(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = (e) => reject(e);
    reader.readAsDataURL(file);
  });
};

/**
 * Upload an image file to Cloudinary.
 * Stores and returns the Cloudinary image URL and publicId.
 */
export const uploadImageToCloudinary = async (file, preset = 'ml_default') => {
  if (!file) return { publicId: null, url: null };

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', preset);

  try {
    const response = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, {
      method: 'POST',
      body: formData
    });

    if (response.ok) {
      const data = await response.json();
      return {
        publicId: data.public_id,
        url: data.secure_url || data.url
      };
    } else {
      const errData = await response.json().catch(() => ({}));
      console.warn("Cloudinary preset notification:", errData?.error?.message || response.statusText);
      if (preset === 'ml_default') {
        const retryRes = await uploadImageToCloudinary(file, 'unsigned');
        if (retryRes.url) return retryRes;
      }
    }
  } catch (err) {
    console.warn("Cloudinary network upload notification, using data string fallback:", err);
  }

  // Fallback to data URL string if Cloudinary preset is unconfigured
  try {
    const dataString = await fileToDataString(file);
    return { publicId: null, url: dataString };
  } catch (err) {
    console.error("Error reading file to data string:", err);
    throw err;
  }
};
