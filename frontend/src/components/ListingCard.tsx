import { ArrowUpRight, BedDouble, Heart, MapPin, Ruler } from "lucide-react";
import { Link } from "react-router-dom";
import { api, imageUrl, money, type Listing } from "../lib/api";
import { useState } from "react";
import { t } from "../i18n";

export function ListingCard({ listing, canFavorite = false }: { listing: Listing; canFavorite?: boolean }) {
  const [favorite, setFavorite] = useState(Boolean(listing.isFavorite));
  async function toggleFavorite(event: React.MouseEvent) {
    event.preventDefault(); event.stopPropagation();
    if (!canFavorite) { window.location.href = "/login"; return; }
    try { await api(`/listings/${listing.id}/favorite`, { method: favorite ? "DELETE" : "PUT" }); setFavorite(!favorite); } catch { /* Keep the card responsive when the API is offline. */ }
  }
  const cover = listing.photos?.find((photo) => photo.isCover)?.url ?? listing.photos?.[0]?.url;
  return <article className="listing-card">
    <Link to={`/listings/${listing.id}`} className="listing-card-link">
      <div className="listing-image-wrap"><img className="listing-image" src={imageUrl(cover)} alt={listing.title} loading="lazy" />
        <span className="listing-purpose">{listing.purpose === "SALE" ? t("For sale") : t("For rent")}</span>
        {listing.isFeatured && <span className="featured-label">{t("Featured")}</span>}
        <button onClick={toggleFavorite} className={`favorite-button ${favorite ? "is-favorite" : ""}`} aria-label={favorite ? t("Remove from favorites") : t("Save to favorites")}><Heart size={17} fill={favorite ? "currentColor" : "none"} /></button>
      </div>
      <div className="listing-card-content">
        <div className="listing-price">{money(listing.price, listing.currency, listing.purpose === "RENT" ? listing.rentPeriod : undefined)}</div>
        <h3>{listing.title}</h3>
        <p className="listing-location"><MapPin size={14} /> {listing.township.name}, {listing.township.city.name}</p>
        <div className="listing-facts">{listing.bedrooms != null && <span><BedDouble size={15} /> {listing.bedrooms} {t("beds")}</span>}{listing.areaSqft != null && <span><Ruler size={14} /> {listing.areaSqft.toLocaleString()} {t("sq ft")}</span>}<ArrowUpRight size={16} className="card-arrow" /></div>
      </div>
    </Link>
  </article>;
}
