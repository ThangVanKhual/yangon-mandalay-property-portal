import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Heart, KeyRound } from "lucide-react";
import { api, setSession, type Session, type User } from "../lib/api";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Eyebrow } from "../components/Eyebrow";

function ProfileForm({ user }: { user: User }) {
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [message, setMessage] = useState("");

  async function save(event: FormEvent) {
    event.preventDefault();
    try {
      await api("/auth/me", { method: "PATCH", body: JSON.stringify({ name, phone }) });
      setMessage("Your profile has been updated.");
    } catch {
      setMessage("Unable to update profile right now.");
    }
  }

  return (
    <form className="account-form" onSubmit={save}>
      <label>Name<Input value={name} onChange={(e) => setName(e.target.value)} /></label>
      <label>Email<Input value={user.email} disabled /></label>
      <label>Phone<Input value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
      <Button>Save details</Button>
      {message && <span>{message}</span>}
    </form>
  );
}

export function AccountPage({ user }: { user: User }) {
  async function becomeOwner() {
    const session = await api<Session>("/auth/become-owner", { method: "POST" });
    setSession(session);
    location.href = "/owner/listings";
  }

  return (
    <main className="account-page">
      <Eyebrow muted>Your account</Eyebrow>
      <h1>Your place<br />in <em>Haven.</em></h1>
      <ProfileForm user={user} />
      <div className="account-links">
        <Link to="/favorites"><Heart size={18} /> Saved homes <ArrowRight size={16} /></Link>
        <Link to="/account/inquiries"><KeyRound size={18} /> My inquiries <ArrowRight size={16} /></Link>
        {user.role === "GUEST" && <button onClick={becomeOwner}>Become a property owner <ArrowRight size={16} /></button>}
      </div>
    </main>
  );
}
