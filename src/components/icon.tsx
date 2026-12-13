import type { CSSProperties } from "react";

const paths = {
  shield: "M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6l-8-3Z M9 12l2 2 4-4",
  ticket: "M4 5h16v5a2 2 0 0 0 0 4v5H4v-5a2 2 0 0 0 0-4V5Z M9 5v2m0 3v4m0 3v2",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  check: "m5 12 4 4L19 6",
  clock: "M12 8v5l3 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",
  lock: "M7 11V7a5 5 0 0 1 10 0v4 M5 11h14v10H5V11Z M12 15v2",
  chevron: "m9 5 7 7-7 7",
  refresh:
    "M20 5v5h-5 M4 19v-5h5 M6 7a7 7 0 0 1 12-1l2 4 M4 14l2 4a7 7 0 0 0 12-1",
  info: "M12 11v6m0-10v.01 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",
  terminal: "M3 5h18v14H3V5Z m4 4 3 3-3 3m6 0h4",
  menu: "M4 6h16M4 12h16M4 18h16",
  close: "m6 6 12 12M6 18 18 6",
  pause: "M9 5v14M15 5v14",
  play: "m8 4 12 8-12 8V4Z",
  globe:
    "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M3 12h18 M12 3c-5 5-5 13 0 18 5-5 5-13 0-18Z",
  calendar: "M4 5h16v16H4V5Z M8 3v4m8-4v4M4 11h16",
  eye: "m3 3 18 18 M10 10a3 3 0 0 0 4 4 M9 5a12 12 0 0 1 12 7l-3 4M6 6a16 16 0 0 0-3 6c4 7 11 9 16 4",
  layers: "m12 3 10 5-10 5L2 8l10-5Z M2 12l10 5 10-5M2 16l10 5 10-5",
} as const;

export type IconName = keyof typeof paths;
export function Icon({
  name,
  className = "",
  style,
}: {
  name: IconName;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      className={`icon ${className}`}
      style={style}
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
