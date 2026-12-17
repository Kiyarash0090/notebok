import React from 'react';

interface IconProps {
  className?: string;
}

/** Pilcrow with right-pointing arrow (>¶): Left-to-Right / Left-align */
export const DirectionLtrIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M3.3 7.2L6.3 10L3.3 12.8"
      stroke="currentColor"
      className="text-[#0284C7] dark:text-[#38BDF8]"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M12.2 4.3H10.1C8.35 4.3 7.1 5.5 7.1 7.15C7.1 8.8 8.35 10 10.1 10H12.2V4.3Z"
      fill="currentColor"
    />
    <path
      d="M12.2 4.3V15.7M15.1 4.3V15.7M10.4 4.3H16.6"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
    />
  </svg>
);

/** Pilcrow with left-pointing arrow (¶<): Right-to-Left / Right-align */
export const DirectionRtlIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M8.5 4.3H6.4C4.65 4.3 3.4 5.5 3.4 7.15C3.4 8.8 4.65 10 6.4 10H8.5V4.3Z"
      fill="currentColor"
    />
    <path
      d="M8.5 4.3V15.7M11.4 4.3V15.7M6.7 4.3H12.9"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
    />
    <path
      d="M16.7 7.2L13.7 10L16.7 12.8"
      stroke="currentColor"
      className="text-[#0284C7] dark:text-[#38BDF8]"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
