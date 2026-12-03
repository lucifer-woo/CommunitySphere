import React, { useEffect } from 'react';
import { X, Download, ZoomIn, Eye } from 'lucide-react';
import CloudinaryImage from './CloudinaryImage';
import { extractPublicId, CLOUD_NAME } from '../utils/cloudinary';
import './ImagePreviewModal.css';

export default function ImagePreviewModal({
  publicId = null,
  imageUrl = null,
  altTitle = 'Image Preview',
  onClose
}) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!publicId && !imageUrl) return null;

  const effectivePublicId = publicId || extractPublicId(imageUrl);
  const targetUrl = imageUrl || (effectivePublicId && CLOUD_NAME ? `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/${effectivePublicId}.jpg` : '');

  const handleDownload = async (e) => {
    e.stopPropagation();
    const filename = `${altTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'photo'}-preview.jpg`;
    if (!targetUrl) return;

    try {
      const response = await fetch(targetUrl);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.warn("Direct blob download failed, opening URL:", err);
      window.open(targetUrl, '_blank');
    }
  };

  return (
    <div className="ipm-overlay" onClick={onClose}>
      <div className="ipm-container" onClick={(e) => e.stopPropagation()}>
        {/* Top Header Bar */}
        <div className="ipm-header">
          <div className="ipm-title-wrap">
            <Eye size={18} className="ipm-icon" />
            <span className="ipm-title">{altTitle}</span>
          </div>

          <div className="ipm-actions">
            <button
              onClick={handleDownload}
              className="btn-primary ipm-download-btn"
              title="Download Photo"
            >
              <Download size={16} /> Download
            </button>
            <button
              onClick={onClose}
              className="ipm-close-btn"
              title="Close Preview"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Image Preview Box */}
        <div className="ipm-image-wrapper">
          <CloudinaryImage
            publicId={effectivePublicId}
            imageUrl={imageUrl}
            alt={altTitle}
            className="ipm-image"
            width={1200}
            height={1200}
          />
        </div>
      </div>
    </div>
  );
}
