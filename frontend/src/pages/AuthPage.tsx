import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { api, imageUrl, setSession, type Session, type User } from "../lib/api";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Eyebrow } from "../components/Eyebrow";
import { t } from "../i18n";

const authSchema = z.object({
  name: z.string().optional(),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "Use at least 8 characters"),
});

const DEMO_ACCOUNTS = [
  { role: "Guest", email: "guest@propertyportal.test", password: "Guest@12345" },
  { role: "Owner", email: "owner1@propertyportal.test", password: "Owner@12345" },
  { role: "Admin", email: "admin@propertyportal.test", password: "Admin@12345" },
];

function homePathFor(user: User) {
  if (user.role === "OWNER") return "/owner/listings";
  if (user.role === "ADMIN") return "/admin";
  return "/account";
}

function AuthPicture() {
  return (
    <div className="auth-picture" style={{ backgroundImage: `url(${imageUrl("/uploads/seed/property-6.svg")})` }}>
      <div className="auth-picture-overlay"></div>
      <div className="auth-picture-caption">
        <span>YOUR NEXT CHAPTER</span>
        <h2>There's a place<br />for <em>your story.</em></h2>
        <p>Discover a home that feels like the beginning.</p>
      </div>
    </div>
  );
}

function DemoLogins({ selected, onSelect }: { selected: string; onSelect: (role: string, email: string, password: string) => void }) {
  return (
    <div className="demo-logins">
      <span>{t("Testing? Choose a role, then press Sign in.")}</span>
      <div>
        {DEMO_ACCOUNTS.map(({ role, email, password }) => (
          <button key={role} type="button" aria-pressed={selected === role} onClick={() => onSelect(role, email, password)}>
            {t(role)}
          </button>
        ))}
      </div>
    </div>
  );
}

export function AuthPage({ register, onLogin }: { register?: boolean; onLogin: (user: User) => void }) {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [demoRole, setDemoRole] = useState("");
  const form = useForm<z.infer<typeof authSchema>>({ resolver: zodResolver(authSchema), defaultValues: { name: "", email: "", password: "" } });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    setError("");
    if (register && !values.name?.trim()) {
      setError("Please enter your name.");
      return;
    }
    try {
      const session = await api<Session>(register ? "/auth/register" : "/auth/login", { method: "POST", body: JSON.stringify(values) });
      setSession(session);
      onLogin(session.user);
      navigate(homePathFor(session.user));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again");
    }
  });

  function quick(role: string, email: string, password: string) {
    form.setValue("email", email);
    form.setValue("password", password);
    setDemoRole(role);
    setError("");
  }

  return (
    <main className="auth-layout">
      <AuthPicture />
      <div className="auth-panel">
        <div className="auth-panel-inner">
          <Eyebrow muted>Welcome to Haven</Eyebrow>
          <h1>{t(register ? "A place to begin." : "Welcome back.")}</h1>
          <p className="auth-subtitle">{t(register ? "Create your account and start exploring." : "Sign in to continue where you left off.")}</p>
          <form className="auth-form" onSubmit={submit}>
            {register && (
              <label>
                {t("Your name")}
                <Input {...form.register("name")} placeholder={t("Name as you'd like to be known")} />
                {errors.name && <small className="field-error">{errors.name.message}</small>}
              </label>
            )}
            <label>
              {t("Email address")}
              <Input {...form.register("email")} type="email" placeholder="you@example.com" autoComplete="email" />
              {errors.email && <small className="field-error">{errors.email.message}</small>}
            </label>
            <label>
              {t("Password")}
              <Input
                {...form.register("password")}
                type="password"
                placeholder={t(register ? "At least 8 characters" : "Your password")}
                autoComplete={register ? "new-password" : "current-password"}
              />
              {errors.password && <small className="field-error">{errors.password.message}</small>}
            </label>
            {error && <div className="form-error">{error}</div>}
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? t("One moment…") : register ? t("Create your account") : t("Sign in")} <ArrowRight size={16} />
            </Button>
          </form>
          {!register && <DemoLogins selected={demoRole} onSelect={quick} />}
          <p className="auth-switch">
            {register ? t("Already have a Haven account?") : t("New to Haven?")}{" "}
            <Link to={register ? "/login" : "/register"}>{t(register ? "Sign in" : "Create an account")}</Link>
          </p>
          <div className="auth-security"><ShieldCheck size={15} /> {t("Your details are kept private and secure.")}</div>
        </div>
      </div>
    </main>
  );
}
