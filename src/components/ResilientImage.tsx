import React, { useState } from 'react';

interface ResilientImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  fallbackLabel?: string;
}

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  className = '',
  fallbackLabel,
  ...rest
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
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
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      {...rest}
    />
  );
};
