import type { ReactNode } from "react";

/** Small section label with the leading rule used throughout the site. */
export function Eyebrow({ children, muted = false }: { children: ReactNode; muted?: boolean }) {
  return (
    <div className={muted ? "eyebrow muted" : "eyebrow"}>
      <span></span> {children}
    </div>
  );
}
