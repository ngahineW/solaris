type Props = {
  size?: number;
  /** When true, renders the centered dot — the "lit" star. */
  lit?: boolean;
  className?: string;
};

/** Tirea brand glyph. The only Tirea-original mark; everything else is Lucide. */
export default function Star({ size = 18, lit, className }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M24 4 V44 M4 24 H44 M10 10 L38 38 M38 10 L10 38" />
      {lit && <circle cx="24" cy="24" r="3.2" fill="currentColor" stroke="none" />}
    </svg>
  );
}
