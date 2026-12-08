import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowRight, ArrowUpRight, Check, ChevronDown, MapPin, Search, Sparkles } from "lucide-react";
import { api, imageUrl, type City, type ListingResult, type User } from "../lib/api";
import { Button } from "../components/ui/button";
import { Eyebrow } from "../components/Eyebrow";
import { ListingCard } from "../components/ListingCard";
import { t } from "../i18n";

const AREAS = [
  { name: "Yangon", tag: "The city, its neighborhoods", image: "property-2.svg", count: "23 townships" },
  { name: "Mandalay", tag: "Culture, calm and connection", image: "property-5.svg", count: "6 townships" },
];

function HeroSearch() {
  const [purpose, setPurpose] = useState("SALE");
  const [city, setCity] = useState("");
  const [type, setType] = useState("");
  const cities = useQuery({ queryKey: ["cities"], queryFn: () => api<City[]>("/cities") });

  function search() {
    const query = new URLSearchParams();
    if (city) query.set("city", city);
    if (type) query.set("type", type);
    window.location.href = `/${purpose === "SALE" ? "buy" : "rent"}${query.size ? `?${query}` : ""}`;
  }

  return (
    <div className="hero-search">
      <div className="search-tabs">
        <button onClick={() => setPurpose("SALE")} className={purpose === "SALE" ? "active" : ""}>{t("Buy a home")}</button>
        <button onClick={() => setPurpose("RENT")} className={purpose === "RENT" ? "active" : ""}>{t("Find a rental")}</button>
      </div>
      <div className="search-row">
        <label className="search-city">
          <MapPin size={19} />
          <span>
            <small>{t("Where")}</small>
            <select aria-label="Choose a city" value={city} onChange={(event) => setCity(event.target.value)}>
              <option value="">{t("City or township")}</option>
              {(cities.data ?? []).map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
            </select>
          </span>
          <ChevronDown size={15} />
        </label>
        <div className="search-divider" />
        <label className="search-type">
          <span>
            <small>{t("Property type")}</small>
            <select value={type} onChange={(event) => setType(event.target.value)}>
              <option value="">Any type</option>
              <option value="HOUSE">House</option>
              <option value="CONDO">Condo</option>
              <option value="APARTMENT">Apartment</option>
              <option value="LAND">Land</option>
              <option value="COMMERCIAL">Commercial</option>
              <option value="WAREHOUSE">Warehouse</option>
              <option value="ROOM">Room</option>
            </select>
          </span>
          <ChevronDown size={15} />
        </label>
        <Button onClick={search} className="search-submit"><Search size={17} /> {t("Search homes")}</Button>
      </div>
    </div>
  );
}

function Hero() {
  return (
    <section className="hero">
      <div className="hero-content">
        <Eyebrow>{t("A place for what comes next")}</Eyebrow>
        <h1>{t("Find your place")}<br />{t("in Myanmar.")}</h1>
        <p className="hero-copy">{t("Thoughtfully chosen homes and spaces in Yangon and Mandalay. Your next chapter starts here.")}</p>
        <HeroSearch />
        <div className="hero-note">
          <span>01</span>
          <span>{t("Curated homes, local knowledge")}</span>
          <span className="hero-note-line"></span>
          <span>Yangon · Mandalay</span>
        </div>
      </div>
      <div className="hero-visual">
        <div
          className="hero-image"
          role="img"
          aria-label="Example property photo of a tropical modern home"
          style={{ backgroundImage: `url(${imageUrl("/uploads/seed/listing-sale-house.jpg")})` }}
        ></div>
        <div className="hero-image-shade"></div>
        <div className="hero-image-caption">
          <span>{t("A PLACE TO CALL HOME")}</span>
          <span>{t("A thoughtful place to begin.")}</span>
        </div>
        <div className="hero-stamp">
          <span>Find<br />your<br />haven</span>
          <ArrowDown size={15} />
        </div>
      </div>
    </section>
  );
}

function TrustStrip() {
  return (
    <section className="trust-strip">
      <div><span className="trust-num">29</span><span>townships,<br />two cities</span></div>
      <div><span className="trust-num">01</span><span>thoughtful way<br />to find a home</span></div>
      <div><span className="trust-num"><Sparkles size={25} /></span><span>local listings,<br />real people</span></div>
      <div className="trust-quote">“A home should feel like<br />the beginning of something.”</div>
    </section>
  );
}

function ListingsSection({ user }: { user: User | null }) {
  const featured = useQuery({ queryKey: ["featured"], queryFn: () => api<ListingResult>("/listings?featured=true&limit=3") });
  const latest = useQuery({ queryKey: ["latest"], queryFn: () => api<ListingResult>("/listings?limit=4") });
  const highlighted = featured.data?.data.length ? featured.data.data : latest.data?.data.slice(0, 3) ?? [];
  return (
    <>
      <section className="section listings-section">
        <div className="section-heading">
          <div>
            <Eyebrow muted>{t("A considered collection")}</Eyebrow>
            <h2>{t("Places with")} <em>{t("possibility.")}</em></h2>
          </div>
          <Link className="text-link" to="/buy">{t("Explore all homes")} <ArrowRight size={16} /></Link>
        </div>
        <div className="listing-grid">
          {highlighted.map((listing) => <ListingCard key={listing.id} listing={listing} canFavorite={Boolean(user)} />)}
        </div>
      </section>
      <section className="section latest-section">
        <div className="section-heading">
          <div>
            <Eyebrow muted>{t("Newly arrived")}</Eyebrow>
            <h2>{t("Fresh places,")} <em>{t("just listed.")}</em></h2>
          </div>
          <Link className="text-link" to="/buy">{t("See every listing")} <ArrowRight size={16} /></Link>
        </div>
        <div className="listing-grid">
          {(latest.data?.data ?? []).map((listing) => <ListingCard key={listing.id} listing={listing} canFavorite={Boolean(user)} />)}
        </div>
      </section>
    </>
  );
}

function Interlude() {
  return (
    <section className="interlude" id="about">
      <div className="interlude-art">
        <div className="art-circle"></div>
        <span className="art-caption">A SLOWER, BETTER SEARCH</span>
        <div className="art-pill"><Check size={15} /> Locally listed</div>
      </div>
      <div className="interlude-copy">
        <Eyebrow muted>More than an address</Eyebrow>
        <h2>{t("Good homes.")}<br /><em>{t("Good beginnings.")}</em></h2>
        <p>
          Finding a home is a feeling as much as a decision. We bring together local listings and the details that
          matter, so you can look forward to where life might take you.
        </p>
        <Link className="text-link" to="/buy">A little more about Haven <ArrowRight size={16} /></Link>
      </div>
    </section>
  );
}

function CitiesSection() {
  return (
    <section className="section cities-section" id="cities">
      <div className="section-heading">
        <div>
          <Eyebrow muted>Explore your way</Eyebrow>
          <h2>{t("Two cities,")} <em>{t("many stories.")}</em></h2>
        </div>
        <span className="section-side-note">Start with a city. Stay for the neighborhood.</span>
      </div>
      <div className="city-grid">
        {AREAS.map((area, index) => (
          <Link className={`city-card city-card-${index + 1}`} to={`/buy?city=${area.name.toLowerCase()}`} key={area.name}>
            <img src={imageUrl(`/uploads/seed/${area.image}`)} alt="" />
            <span className="city-wash"></span>
            <span className="city-count">{area.count}</span>
            <div className="city-info">
              <span>{area.tag}</span>
              <h3>{area.name}<ArrowUpRight size={20} /></h3>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function OwnerBanner() {
  return (
    <section className="owner-banner">
      <div>
        <Eyebrow>{t("Have a place to share?")}</Eyebrow>
        <h2>{t("Let the right people")}<br /><em>{t("find their way home.")}</em></h2>
      </div>
      <Link to="/register" className="button-link button-light">List your property <ArrowUpRight size={16} /></Link>
      <div className="banner-decoration">H</div>
    </section>
  );
}

export function HomePage({ user }: { user: User | null }) {
  return (
    <main>
      <Hero />
      <TrustStrip />
      <ListingsSection user={user} />
      <Interlude />
      <CitiesSection />
      <OwnerBanner />
    </main>
  );
}
