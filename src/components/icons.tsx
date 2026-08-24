/**
 * One inline SVG sprite-by-component set. Every icon inherits `currentColor`
 * and sizes off the CSS (`.tool svg`, `.btn svg`), so callers never pass props.
 */
type IconProps = { className?: string };

const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
  focusable: false,
};

export function BoldIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <path d="M7 5h6.5a3.5 3.5 0 0 1 0 7H7z" />
      <path d="M7 12h7.5a3.5 3.5 0 0 1 0 7H7z" />
    </svg>
  );
}

export function ItalicIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <path d="M15 5h-5M14 19H9M14.5 5 10 19" />
    </svg>
  );
}

export function UnderlineIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <path d="M7 5v6a5 5 0 0 0 10 0V5M6 20h12" />
    </svg>
  );
}

export function StrikeIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <path d="M5 12h14" />
      <path d="M16.5 7.5C15.7 6 14 5.2 12 5.2c-2.5 0-4.3 1.2-4.3 3s1.6 2.6 4.3 3.3" />
      <path d="M8 16.4c.8 1.5 2.3 2.4 4.4 2.4 2.6 0 4.3-1.2 4.3-3 0-1-.4-1.8-1.2-2.3" />
    </svg>
  );
}

export function BulletListIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <path d="M9 6h11M9 12h11M9 18h11" />
      <circle cx="4.5" cy="6" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="4.5" cy="12" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="4.5" cy="18" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function OrderedListIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <path d="M10 6h10M10 12h10M10 18h10" />
      <path d="M4 5.4 5.2 4.8V8M3.6 15.2c0-1.4 2.4-1.3 2.4 0 0 .9-2.4 1.7-2.4 3.2H6" strokeWidth="1.4" />
    </svg>
  );
}

export function QuoteIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <path d="M9.5 7.5C7.5 8.4 6.2 10.1 6.2 12.3c0 .3 0 .6.1.9M6.3 13.2a2.4 2.4 0 1 0 2.4 2.4" />
      <path d="M18.3 7.5c-2 .9-3.3 2.6-3.3 4.8 0 .3 0 .6.1.9M15.1 13.2a2.4 2.4 0 1 0 2.4 2.4" />
    </svg>
  );
}

export function UndoIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <path d="M4 8h9a5 5 0 0 1 0 10H8" />
      <path d="M7.5 4.5 4 8l3.5 3.5" />
    </svg>
  );
}

export function RedoIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <path d="M20 8h-9a5 5 0 0 0 0 10h5" />
      <path d="m16.5 4.5 3.5 3.5-3.5 3.5" />
    </svg>
  );
}

export function ParagraphIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <path d="M13 5v14M17 5v14M13 5h-2.5a3.5 3.5 0 0 0 0 7H13" />
    </svg>
  );
}

export function DocIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <path d="M13.5 3.5H7a1.5 1.5 0 0 0-1.5 1.5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8.5z" />
      <path d="M13.5 3.5v5h5M9 13h6M9 16.5h4" />
    </svg>
  );
}

export function UploadIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <path d="M12 15.5V4.5M8.5 8 12 4.5 15.5 8" />
      <path d="M4.5 14.5v3A2.5 2.5 0 0 0 7 20h10a2.5 2.5 0 0 0 2.5-2.5v-3" />
    </svg>
  );
}

export function PlusIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <path d="M12 5.5v13M5.5 12h13" />
    </svg>
  );
}

export function ShareIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <circle cx="17.5" cy="6" r="2.5" />
      <circle cx="6.5" cy="12" r="2.5" />
      <circle cx="17.5" cy="18" r="2.5" />
      <path d="m8.8 10.8 6.4-3.6M8.8 13.2l6.4 3.6" />
    </svg>
  );
}

export function TrashIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <path d="M4.5 6.5h15M9.5 6.5V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 14.5 5v1.5" />
      <path d="M6.5 6.5 7.4 19a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4l.9-12.5" />
    </svg>
  );
}

export function BackIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </svg>
  );
}

export function EyeIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.75" />
    </svg>
  );
}

export function InboxIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <path d="M3.5 13.5h4l1.5 3h6l1.5-3h4" />
      <path d="M5.6 4.5h12.8l2.1 9v4a2 2 0 0 1-2 2H5.5a2 2 0 0 1-2-2v-4z" />
    </svg>
  );
}

export function AlertIcon(p: IconProps) {
  return (
    <svg {...base} {...p}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.75v4.75M12 16.1h.01" />
    </svg>
  );
}
