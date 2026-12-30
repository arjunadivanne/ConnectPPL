import React from 'react';

interface AvatarProps {
  name: string;
  src?: string | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  isOnline?: boolean;
  isGroup?: boolean;
}

const sizeClasses: Record<NonNullable<AvatarProps['size']>, string> = {
  sm: 'h-8 w-8 text-[10px]',
  md: 'h-10 w-10 text-xs',
  lg: 'h-12 w-12 text-sm',
  xl: 'h-20 w-20 text-xl',
};

const dotClasses: Record<NonNullable<AvatarProps['size']>, string> = {
  sm: 'h-2.5 w-2.5 border',
  md: 'h-3 w-3 border',
  lg: 'h-3.5 w-3.5 border',
  xl: 'h-4 w-4 border-2',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const Avatar: React.FC<AvatarProps> = ({
  name,
  src,
  size = 'md',
  isOnline,
  isGroup,
}) => {
  return (
    <div className="relative inline-flex shrink-0">
      {src ? (
        <img
          src={src}
          alt={name}
          className={`${sizeClasses[size]} border border-[#ff1a14] object-cover grayscale contrast-125`}
        />
      ) : (
        <div
          className={`${sizeClasses[size]} flex items-center justify-center border border-[#ff1a14] font-mono-ui font-bold select-none ${
            isGroup
              ? 'bg-[#ff1a14] text-[#0a0000]'
              : 'bg-[#1a0303] text-[#ff1a14]'
          }`}
        >
          {getInitials(name)}
        </div>
      )}
      {typeof isOnline === 'boolean' && !isGroup && (
        <span
          className={`absolute -bottom-0.5 -right-0.5 block border-[#0c0000] ${
            dotClasses[size]
          } ${isOnline ? 'bg-[#ff1a14]' : 'bg-[#3d0a0a]'}`}
        />
      )}
    </div>
  );
};
