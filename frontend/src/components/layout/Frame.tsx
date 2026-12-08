import type { ReactNode } from "react";
import type { User } from "../../lib/api";
import { Footer } from "./Footer";
import { Header, type ThemeProps } from "./Header";

type FrameProps = ThemeProps & { children: ReactNode; user: User | null; onLogout: () => void };

export function Frame({ children, user, onLogout, dark, onToggleTheme }: FrameProps) {
  return (
    <>
      <Header user={user} onLogout={onLogout} dark={dark} onToggleTheme={onToggleTheme} />
      {children}
      <Footer />
    </>
  );
}
