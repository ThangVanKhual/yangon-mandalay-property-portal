import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Check, Heart, MapPin, Share2 } from "lucide-react";
import { api, imageUrl, money, type Listing, type User } from "../lib/api";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Eyebrow } from "../components/Eyebrow";
import { t } from "../i18n";

function KeyFacts({ listing }: { listing: Listing }) {
  const facts = [
    [listing.bedrooms, "Bedrooms"],
    [listing.bathrooms, t("Bathrooms")],
    [listing.areaSqft?.toLocaleString(), t("Square feet")],
    [listing.type[0] + listing.type.slice(1).toLowerCase(), "Property type"],
  ];
  return (
    <div className="key-facts">
      {facts
        .filter(([value]) => value != null)
        .map(([value, label]) => (
          <div key={String(label)}>
            <b>{value}</b>
            <span>{label}</span>
          </div>
        ))}
    </div>
  );
}

function ContactCard({ listingId, listing, user }: { listingId: string; listing: Listing; user: User | null }) {
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);

  async function sendInquiry(event: FormEvent) {
    event.preventDefault();
    if (!user) {
      location.href = "/login";
      return;
    }
    try {
      await api(`/listings/${listingId}/inquiries`, { method: "POST", body: JSON.stringify({ message }) });
      setSent(true);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not send inquiry");
    }
  }

  const initials = listing.owner.name.split(" ").map((part) => part[0]).join("").slice(0, 2);
  return (
    <aside className="contact-card">
      <div className="owner-avatar">{initials}</div>
      <span className="contact-kicker">{t("A note to the owner")}</span>
      <h3>{t("Ask about this home.")}</h3>
      <p>{t("Send a message to")} {listing.owner.name} {t("to arrange a visit or ask a question.")}</p>
      {sent ? (
        <div className="success-note"><Check size={18} /> {t("Your note has been sent. The owner will be in touch.")}</div>
      ) : (
        <form onSubmit={sendInquiry}>
          <textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder={t("Hi, I'm interested in this home…")} minLength={10} required />
          <Button type="submit">{t("Send an inquiry")} <ArrowRight size={16} /></Button>
        </form>
      )}
      <div className="contact-rule"></div>
      <small>{t("Owner contact details are shared after you get in touch.")}</small>
    </aside>
  );
}

export function DetailPage({ user }: { user: User | null }) {
  const { id = "" } = useParams();
  const query = useQuery({ queryKey: ["listing", id], queryFn: () => api<Listing>(`/listings/${id}`) });
  const [favorite, setFavorite] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => setFavorite(Boolean(query.data?.isFavorite)), [query.data?.isFavorite]);
  const listing = query.data;

  async function save() {
    if (!user) {
      location.href = "/login";
      return;
    }
    await api(`/listings/${id}/favorite`, { method: favorite ? "DELETE" : "PUT" });
    setFavorite(!favorite);
  }

  async function share() {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
  }

  if (query.isLoading) return <main className="loading-state">{t("Finding the details…")}</main>;
  if (!listing) {
    return (
      <main className="empty-state">
        <h2>{t("We couldn't find that place.")}</h2>
        <Link to="/buy" className="text-link">{t("Back to all homes")} <ArrowRight size={16} /></Link>
      </main>
    );
  }

  const photos = listing.photos?.length ? listing.photos : [];
  const { township } = listing;
  return (
    <main className="detail-page">
      <div className="detail-crumb">
        <Link to="/buy">{t("Homes")}</Link>
        <span>/</span>
        <span>{township.city.name}</span>
        <span>/</span>
        <span>{township.name}</span>
      </div>
      <div className="detail-heading">
        <div>
          <Badge>{listing.purpose === "SALE" ? t("For sale") : t("For rent")}</Badge>
          <h1>{listing.title}</h1>
          <p><MapPin size={15} /> {listing.address || `${township.name}, ${township.city.name}`}</p>
        </div>
        <div className="detail-price">
          {money(listing.price, listing.currency, listing.purpose === "RENT" ? listing.rentPeriod : undefined)}
          <button className={`detail-heart ${favorite ? "is-favorite" : ""}`} onClick={save}>
            <Heart size={18} fill={favorite ? "currentColor" : "none"} /> {t("Save")}
          </button>
          <button className="detail-heart" onClick={share}>
            <Share2 size={16} /> {t(copied ? "Link copied" : "Share")}
          </button>
        </div>
      </div>
      <div className="photo-gallery">
        {photos.slice(0, 5).map((photo, i) => (
          <img key={photo.id} src={imageUrl(photo.url)} alt={`${listing.title} view ${i + 1}`} className={`gallery-photo gallery-photo-${i + 1}`} />
        ))}
      </div>
      <div className="detail-columns">
        <div className="detail-main">
          <KeyFacts listing={listing} />
          <section className="detail-section">
            <Eyebrow muted>{t("The property")}</Eyebrow>
            <h2>{t("A home with room")}<br />{t("to")} <em>{t("make your own.")}</em></h2>
            <p>{listing.description}</p>
          </section>
          <section className="detail-section">
            <Eyebrow muted>{t("Around the neighborhood")}</Eyebrow>
            <h3>{township.name}, {township.city.name}</h3>
            <p>Set in one of {township.city.name}'s welcoming neighborhoods, with the everyday essentials close by.</p>
          </section>
        </div>
        <ContactCard listingId={id} listing={listing} user={user} />
      </div>
    </main>
  );
}
