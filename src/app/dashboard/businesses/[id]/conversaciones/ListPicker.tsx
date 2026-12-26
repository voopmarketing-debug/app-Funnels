"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

export type PickerOption = { value: string; label: string; href?: string };

/** A drop-down that looks like plain text (or an icon): what is drawn is `children`, with the device's own list on top. */
export function ListPicker({
  label,
  value,
  options,
  onPick,
  className,
  children,
}: {
  label: string;
  value: string;
  options: PickerOption[];
  /** Without it, the option's `href` is opened. */
  onPick?: (value: string) => void;
  className: string;
  children: ReactNode;
}) {
  const router = useRouter();
  return (
    <span className={`ch-elige ${className}`} title={label}>
      {children}
      <select
        aria-label={label}
        value={value}
        className="appearance-none"
        onChange={(e) => {
          const picked = options.find((o) => o.value === e.target.value);
          if (!picked) return;
          if (onPick) onPick(picked.value);
          else if (picked.href) router.push(picked.href);
        }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </span>
  );
}

export const PickerArrow = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="flex-none" aria-hidden="true">
    <path d="M6 9.5l6 6 6-6" />
  </svg>
);
