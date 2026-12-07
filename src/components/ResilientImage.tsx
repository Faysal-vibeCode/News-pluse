import React, { useState } from 'react';
import { normalizeImageSrc } from '../utils/renderUrls';

interface ResilientImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'srcSet'> {
  fallbackLabel?: string;
}

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  className = '',
  fallbackLabel,
  onError,
  ...rest
}) => {
  const safeSrc = normalizeImageSrc(src);
  const [failedSrc, setFailedSrc] = useState<string>();

  if (!safeSrc || failedSrc === safeSrc) {
    return (
      <div
        role="img"
        aria-label={alt || fallbackLabel || 'Editorial visual'}
        className={`flex items-center justify-center bg-light-surface-container text-light-on-surface-variant border border-light-outline-variant/60 ${className}`}
      >
        <div className="flex flex-col items-center gap-1 p-2 text-center">
          <i className="fa-regular fa-image text-base text-light-primary" aria-hidden="true" />
          {fallbackLabel ? (
            <span className="font-label text-label-sm text-light-on-surface-variant truncate max-w-full">
              {fallbackLabel}
            </span>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <img
      {...rest}
      src={safeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={(event) => {
        setFailedSrc(safeSrc);
        onError?.(event);
      }}
      className={className}
    />
  );
};
