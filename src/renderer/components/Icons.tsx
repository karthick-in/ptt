import React from 'react';

interface IconProps {
  size?: number;
  className?: string;
}

export const GripIcon: React.FC<IconProps> = ({ size = 13, className }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
    <circle cx="5.5" cy="3.5" r="1.25" />
    <circle cx="10.5" cy="3.5" r="1.25" />
    <circle cx="5.5" cy="8" r="1.25" />
    <circle cx="10.5" cy="8" r="1.25" />
    <circle cx="5.5" cy="12.5" r="1.25" />
    <circle cx="10.5" cy="12.5" r="1.25" />
  </svg>
);

export const CopyIcon: React.FC<IconProps> = ({ size = 12, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <rect x="5.5" y="5.5" width="8" height="8" rx="1.4" />
    <path d="M10.5 5.5V3.9a1.4 1.4 0 0 0-1.4-1.4H3.9a1.4 1.4 0 0 0-1.4 1.4v5.2a1.4 1.4 0 0 0 1.4 1.4h1.6" />
  </svg>
);

export const PlayIcon: React.FC<IconProps> = ({ size = 11, className }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
    <path d="M4.2 2.8a.6.6 0 0 1 .9-.52l8.4 5.2a.6.6 0 0 1 0 1.04l-8.4 5.2a.6.6 0 0 1-.9-.52V2.8z" />
  </svg>
);

export const PauseIcon: React.FC<IconProps> = ({ size = 11, className }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
    <rect x="3.5" y="2.5" width="3.2" height="11" rx="0.8" />
    <rect x="9.3" y="2.5" width="3.2" height="11" rx="0.8" />
  </svg>
);

export const StopIcon: React.FC<IconProps> = ({ size = 10, className }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
    <rect x="3" y="3" width="10" height="10" rx="1.4" />
  </svg>
);

export const PlusIcon: React.FC<IconProps> = ({ size = 12, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M8 3v10M3 8h10" />
  </svg>
);

export const SettingsIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <circle cx="8" cy="8" r="2.2" />
    <path d="M13.1 9.6a1.1 1.1 0 0 0 .22 1.2l.04.04a1.3 1.3 0 1 1-1.84 1.84l-.04-.04a1.1 1.1 0 0 0-1.2-.22 1.1 1.1 0 0 0-.67 1v.12a1.3 1.3 0 1 1-2.6 0v-.06a1.1 1.1 0 0 0-.72-1 1.1 1.1 0 0 0-1.2.22l-.04.04a1.3 1.3 0 1 1-1.84-1.84l.04-.04a1.1 1.1 0 0 0 .22-1.2 1.1 1.1 0 0 0-1-.67H2.4a1.3 1.3 0 1 1 0-2.6h.06a1.1 1.1 0 0 0 1-.72 1.1 1.1 0 0 0-.22-1.2l-.04-.04a1.3 1.3 0 1 1 1.84-1.84l.04.04a1.1 1.1 0 0 0 1.2.22h.05a1.1 1.1 0 0 0 .67-1V2.4a1.3 1.3 0 1 1 2.6 0v.06a1.1 1.1 0 0 0 .67 1 1.1 1.1 0 0 0 1.2-.22l.04-.04a1.3 1.3 0 1 1 1.84 1.84l-.04.04a1.1 1.1 0 0 0-.22 1.2v.05a1.1 1.1 0 0 0 1 .67h.12a1.3 1.3 0 1 1 0 2.6h-.06a1.1 1.1 0 0 0-1 .67z" />
  </svg>
);

export const DownloadIcon: React.FC<IconProps> = ({ size = 13, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M8 2.5v7.5M5 7.5 8 10.5l3-3M2.5 12.5h11" />
  </svg>
);

export const ChevronDownIcon: React.FC<IconProps> = ({ size = 12, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M4 6l4 4 4-4" />
  </svg>
);

export const CloseIcon: React.FC<IconProps> = ({ size = 13, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M4 4l8 8M12 4l-8 8" />
  </svg>
);

export const ChevronLeftIcon: React.FC<IconProps> = ({ size = 13, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M10 4l-4 4 4 4" />
  </svg>
);

export const ChevronRightIcon: React.FC<IconProps> = ({ size = 13, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M6 4l4 4-4 4" />
  </svg>
);

export const SortIcon: React.FC<IconProps> = ({ size = 12, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M5 3v10M2.8 5.2 5 3l2.2 2.2" />
    <path d="M11 13V3M8.8 10.8 11 13l2.2-2.2" />
  </svg>
);

export const ChartIcon: React.FC<IconProps> = ({ size = 13, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M2.5 13.5h11" />
    <rect x="3.5" y="8" width="2.2" height="5.5" rx="0.5" fill="currentColor" stroke="none" />
    <rect x="6.9" y="5" width="2.2" height="8.5" rx="0.5" fill="currentColor" stroke="none" />
    <rect x="10.3" y="2.8" width="2.2" height="10.7" rx="0.5" fill="currentColor" stroke="none" />
  </svg>
);

export const FreshIcon: React.FC<IconProps> = ({ size = 11, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M8 2.2l1.35 3.65L13 7.2l-3.65 1.35L8 12.2 6.65 8.55 3 7.2l3.65-1.35L8 2.2z" />
  </svg>
);

export const RepeatIcon: React.FC<IconProps> = ({ size = 11, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M11.5 2.5l2 2-2 2" />
    <path d="M2.5 7.5V6a1.5 1.5 0 0 1 1.5-1.5h9.5" />
    <path d="M4.5 13.5l-2-2 2-2" />
    <path d="M13.5 8.5V10a1.5 1.5 0 0 1-1.5 1.5H2.5" />
  </svg>
);
