import { useState } from 'react';
import { PlayCircleOutlined } from '@ant-design/icons';

interface CoverThumbProps {
  src?: string;
  alt?: string;
  width?: number;
  height?: number;
  radius?: number;
}

export function CoverThumb({ src, alt = '封面', width = 104, height = 59, radius = 8 }: CoverThumbProps) {
  const [failed, setFailed] = useState(false);
  const style = { width, height, borderRadius: radius };

  if (!src || failed) {
    return (
      <div className="cover-fallback" style={style}>
        <PlayCircleOutlined />
      </div>
    );
  }
  return (
    <img
      className="cover-thumb"
      style={style}
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}
