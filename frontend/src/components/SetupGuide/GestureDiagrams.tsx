export type GestureDiagramKind =
  | 'right_pinch_tap'
  | 'left_pinch_tap'
  | 'thumbs_up'
  | 'thumbs_down'
  | 'swipe_left'
  | 'swipe_right'
  | 'swipe_up'
  | 'laser'
  | 'pinch'
  | 'draw'
  | 'erase'
  | 'fist_hold'
  | 'palm_hold'
  | 'double_blink'
  | 'brow_raise'
  | 'head_tilt_right'
  | 'head_tilt_left';

export function GestureDiagram({ kind }: { kind: GestureDiagramKind }) {
  switch (kind) {
    case 'right_pinch_tap':
      return (
        <svg viewBox="0 0 64 48" width="64" height="48" fill="none" aria-hidden="true">
          <path d="M24 34C24 23 28 19 33 21" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M40 34C40 23 37 19 33 21" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M40 20L46 10" stroke="var(--accent)" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="3 2" />
          <circle cx="33" cy="21" r="3.5" fill="var(--accent)" />
          <text x="10" y="14" fill="var(--accent)" fontSize="9" fontWeight="600">R</text>
        </svg>
      );
    case 'left_pinch_tap':
      return (
        <svg viewBox="0 0 64 48" width="64" height="48" fill="none" aria-hidden="true">
          <path d="M24 34C24 23 28 19 33 21" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M40 34C40 23 37 19 33 21" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M24 20L18 10" stroke="var(--accent)" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="3 2" />
          <circle cx="33" cy="21" r="3.5" fill="var(--accent)" />
          <text x="48" y="14" fill="var(--accent)" fontSize="9" fontWeight="600">L</text>
        </svg>
      );
    case 'thumbs_up':
      return (
        <svg viewBox="0 0 64 48" width="64" height="48" fill="none" aria-hidden="true">
          <path d="M26 22L29 10C30 8 33 8 33 11V20H41C43 20 44 22 43 24L41 35C40.5 37 39 38 37 38H25V22Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="31" cy="10" r="3" fill="var(--accent)" />
        </svg>
      );
    case 'thumbs_down':
      return (
        <svg viewBox="0 0 64 48" width="64" height="48" fill="none" aria-hidden="true">
          <path d="M26 26L29 38C30 40 33 40 33 37V28H41C43 28 44 26 43 24L41 13C40.5 11 39 10 37 10H25V26Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="31" cy="38" r="3" fill="var(--accent)" />
        </svg>
      );
    case 'swipe_left':
      return (
        <svg viewBox="0 0 64 48" width="64" height="48" fill="none" aria-hidden="true">
          <path d="M46 24H14" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
          <path d="M21 17L14 24L21 31" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="40" y="13" width="12" height="22" rx="6" stroke="currentColor" strokeWidth="1.5" />
          <path d="M44 13V9M48 13V8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'swipe_right':
      return (
        <svg viewBox="0 0 64 48" width="64" height="48" fill="none" aria-hidden="true">
          <path d="M18 24H50" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
          <path d="M43 17L50 24L43 31" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="12" y="13" width="12" height="22" rx="6" stroke="currentColor" strokeWidth="1.5" />
          <path d="M16 13V9M20 13V8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'swipe_up':
      return (
        <svg viewBox="0 0 64 48" width="64" height="48" fill="none" aria-hidden="true">
          <path d="M32 38V10" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
          <path d="M25 17L32 10L39 17" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M22 36H42" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'laser':
      return (
        <svg viewBox="0 0 64 48" width="64" height="48" fill="none" aria-hidden="true">
          <path d="M24 38V16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <rect x="18" y="25" width="14" height="14" rx="5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M35 8L40 21L43 16L48 14L35 8Z" fill="var(--accent)" stroke="var(--bg-stage)" strokeWidth="1" strokeLinejoin="round" />
        </svg>
      );
    case 'pinch':
      return (
        <svg viewBox="0 0 64 48" width="64" height="48" fill="none" aria-hidden="true">
          {/* Left pinched hand */}
          <path d="M12 32C12 24 15 20 19 22" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M24 32C24 24 22 20 19 22" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          <circle cx="19" cy="22" r="2.8" fill="var(--accent)" />
          {/* Right pinched hand */}
          <path d="M40 32C40 24 42 20 45 22" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M52 32C52 24 49 20 45 22" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          <circle cx="45" cy="22" r="2.8" fill="var(--accent)" />
          {/* Outward/inward zoom arrows */}
          <path d="M26 12H38M29 9L26 12L29 15M35 9L38 12L35 15" stroke="var(--accent)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'draw':
      return (
        <svg viewBox="0 0 64 48" width="64" height="48" fill="none" aria-hidden="true">
          <path d="M26 30L22 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M34 30L37 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <rect x="23" y="28" width="16" height="12" rx="5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M44 16C48 12 52 18 49 24C46 30 53 33 56 28" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'erase':
      return (
        <svg viewBox="0 0 64 48" width="64" height="48" fill="none" aria-hidden="true">
          <path d="M22 28L20 11M29 28V10M36 28L38 12" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          <rect x="20" y="26" width="18" height="12" rx="5" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="48" cy="22" r="5.5" stroke="var(--accent)" strokeWidth="1.5" strokeDasharray="3 2" />
        </svg>
      );
    case 'fist_hold':
      return (
        <svg viewBox="0 0 64 48" width="64" height="48" fill="none" aria-hidden="true">
          <rect x="22" y="16" width="20" height="20" rx="7" stroke="currentColor" strokeWidth="1.8" />
          <path d="M26 22H38" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="32" cy="26" r="17" stroke="var(--accent)" strokeWidth="1.4" strokeDasharray="4 3" />
        </svg>
      );
    case 'palm_hold':
      return (
        <svg viewBox="0 0 64 48" width="64" height="48" fill="none" aria-hidden="true">
          <path d="M24 26V13M29 24V10M34 24V11M39 26V15M20 29L16 23" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          <rect x="22" y="24" width="19" height="14" rx="6" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="32" cy="24" r="19" stroke="var(--accent)" strokeWidth="1.3" strokeDasharray="5 3" />
        </svg>
      );
    case 'double_blink':
      return (
        <svg viewBox="0 0 64 48" width="64" height="48" fill="none" aria-hidden="true">
          <circle cx="32" cy="24" r="17" stroke="currentColor" strokeWidth="1.5" />
          <path d="M20 22C22 25 26 25 28 22" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
          <path d="M36 22C38 25 42 25 44 22" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
          <path d="M27 32H37" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'brow_raise':
      return (
        <svg viewBox="0 0 64 48" width="64" height="48" fill="none" aria-hidden="true">
          <circle cx="32" cy="25" r="17" stroke="currentColor" strokeWidth="1.5" />
          <path d="M20 17C22 14 26 14 28 17" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
          <path d="M36 17C38 14 42 14 44 17" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
          <circle cx="24" cy="23" r="1.8" fill="currentColor" />
          <circle cx="40" cy="23" r="1.8" fill="currentColor" />
          <path d="M27 33H37" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'head_tilt_right':
      return (
        <svg viewBox="0 0 64 48" width="64" height="48" fill="none" aria-hidden="true">
          <g transform="rotate(16 32 24)">
            <circle cx="32" cy="24" r="15" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="26" cy="21" r="1.8" fill="var(--accent)" />
            <circle cx="38" cy="21" r="1.8" fill="var(--accent)" />
            <path d="M27 30H37" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </g>
          <path d="M46 10C51 14 53 19 52 24" stroke="var(--accent)" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'head_tilt_left':
      return (
        <svg viewBox="0 0 64 48" width="64" height="48" fill="none" aria-hidden="true">
          <g transform="rotate(-16 32 24)">
            <circle cx="32" cy="24" r="15" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="26" cy="21" r="1.8" fill="var(--accent)" />
            <circle cx="38" cy="21" r="1.8" fill="var(--accent)" />
            <path d="M27 30H37" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </g>
          <path d="M18 10C13 14 11 19 12 24" stroke="var(--accent)" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
  }
}
