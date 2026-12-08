import { useEffect, useState } from "react";
import { Route, Routes } from "react-router-dom";
import { api, clearSession, storedUser, type User } from "./lib/api";
import { Frame } from "./components/layout/Frame";
import { Protected } from "./components/Protected";
import { useLanguage } from "./i18n";
import { HomePage } from "./pages/HomePage";
import { BrowsePage } from "./pages/BrowsePage";
import { DetailPage } from "./pages/DetailPage";
import { AuthPage } from "./pages/AuthPage";
import { FavoritesPage } from "./pages/FavoritesPage";
import { AccountPage } from "./pages/AccountPage";
import { InquiriesPage } from "./pages/InquiriesPage";
import { OwnerPage } from "./pages/OwnerPage";
import { EditListingPage } from "./pages/EditListingPage";
import { AdminPage } from "./pages/AdminPage";
import { NotFoundPage } from "./pages/NotFoundPage";

export default function App() {
  useLanguage();
  const [user, setUser] = useState<User | null>(storedUser());
  const [dark, setDark] = useState(localStorage.getItem("theme") === "dark");

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("theme", dark ? "dark" : "light");
  }, [dark]);

  async function logout() {
    const refreshToken = localStorage.getItem("refreshToken");
    if (refreshToken) {
      await api("/auth/logout", { method: "POST", body: JSON.stringify({ refreshToken }) }).catch(() => undefined);
    }
    clearSession();
    setUser(null);
    location.href = "/";
  }

  return (
    <Frame user={user} onLogout={logout} dark={dark} onToggleTheme={() => setDark(!dark)}>
      <Routes>
        <Route path="/" element={<HomePage user={user} />} />
        <Route path="/buy" element={<BrowsePage user={user} />} />
        <Route path="/rent" element={<BrowsePage user={user} />} />
        <Route path="/listings/:id" element={<DetailPage user={user} />} />
        <Route path="/login" element={<AuthPage onLogin={setUser} />} />
        <Route path="/register" element={<AuthPage register onLogin={setUser} />} />
        <Route path="/favorites" element={<Protected user={user}><FavoritesPage /></Protected>} />
        <Route path="/account" element={<Protected user={user}><AccountPage user={user!} /></Protected>} />
        <Route path="/account/inquiries" element={<Protected user={user}><InquiriesPage /></Protected>} />
        <Route path="/owner/listings" element={<Protected user={user} role="OWNER"><OwnerPage user={user!} /></Protected>} />
        <Route path="/owner/listings/new" element={<Protected user={user} role="OWNER"><OwnerPage user={user!} /></Protected>} />
        <Route path="/owner/listings/:id/edit" element={<Protected user={user} role="OWNER"><EditListingPage /></Protected>} />
        <Route path="/owner/inquiries" element={<Protected user={user} role="OWNER"><InquiriesPage received /></Protected>} />
        <Route path="/admin/*" element={<Protected user={user} role="ADMIN"><AdminPage user={user!} /></Protected>} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Frame>
  );
}
