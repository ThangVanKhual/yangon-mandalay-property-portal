import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, CircleUserRound, Home as HomeIcon, Menu, Moon, Sun, X } from "lucide-react";
import type { User } from "../../lib/api";
import { t, useLanguage } from "../../i18n";

export type ThemeProps = { dark: boolean; onToggleTheme: () => void };
type HeaderProps = ThemeProps & { user: User | null; onLogout: () => void };

function accountPath(user: User) {
  if (user.role === "ADMIN") return "/admin";
  if (user.role === "OWNER") return "/owner/listings";
  return "/account";
}

function LanguagePicker() {
  const { language, setLanguage } = useLanguage();
  return (
    <label className="language-picker">
      <span className="sr-only">{t("Choose language")}</span>
      <select
        aria-label={t("Choose language")}
        value={language}
        onChange={(event) => setLanguage(event.target.value as "en" | "my" | "zo")}
      >
        <option value="en">English</option>
        <option value="my">မြန်မာ</option>
        <option value="zo">Zomi</option>
      </select>
    </label>
  );
}

function AccountActions({ user, onLogout }: { user: User | null; onLogout: () => void }) {
  if (user) {
    return (
      <>
        <Link className="nav-account" to={accountPath(user)}>
          <CircleUserRound size={17} /> {user.name.split(" ")[0]}
        </Link>
        <button className="header-login" onClick={onLogout}>{t("Sign out")}</button>
      </>
    );
  }
  return (
    <>
      <Link className="header-login" to="/login">{t("Log in")}</Link>
      <Link className="button-link" to="/register">
        {t("List your property")} <ArrowUpRight size={15} />
      </Link>
    </>
  );
}

export function Header({ user, onLogout, dark, onToggleTheme }: HeaderProps) {
  const [menu, setMenu] = useState(false);
  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="brand" to="/">
          <span className="brand-mark"><HomeIcon size={19} strokeWidth={1.8} /></span>
          <span>haven<span className="brand-dot">.</span></span>
        </Link>
        <nav className={`main-nav ${menu ? "nav-open" : ""}`}>
          <Link to="/buy">{t("Buy")}</Link>
          <Link to="/rent">{t("Rent")}</Link>
          <a href="/#cities">{t("Explore areas")}</a>
          <a href="/#about">{t("About")}</a>
        </nav>
        <div className="header-actions">
          <LanguagePicker />
          <AccountActions user={user} onLogout={onLogout} />
          <button className="theme-toggle" aria-label={dark ? "Use light theme" : "Use dark theme"} onClick={onToggleTheme}>
            {dark ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <button className="mobile-menu" aria-label="Open navigation" onClick={() => setMenu(!menu)}>
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}
