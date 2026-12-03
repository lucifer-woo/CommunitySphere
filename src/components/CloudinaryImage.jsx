import React from 'react';
import { AdvancedImage } from '@cloudinary/react';
import { getCloudinaryImage, extractPublicId } from '../utils/cloudinary';

/**
 * Reusable Cloudinary Image component.
 * Uses AdvancedImage with auto format, auto quality, and auto gravity resizing if publicId is available.
 * Falls back gracefully to standard <img> for direct URLs or base64 data.
 */
export default function CloudinaryImage({
  publicId,
  imageUrl,
  alt = 'Uploaded media',
  className = '',
  width = 500,
  height = 500,
  fallbackPlaceholder = null
}) {
  const effectivePublicId = publicId || extractPublicId(imageUrl);

  if (effectivePublicId) {
    const cldImg = getCloudinaryImage(effectivePublicId, width, height);
    if (cldImg) {
      return <AdvancedImage cldImg={cldImg} className={className} alt={alt} />;
    }
  }

  if (imageUrl) {
    return <img src={imageUrl} alt={alt} className={className} />;
  }

  return fallbackPlaceholder;
}
