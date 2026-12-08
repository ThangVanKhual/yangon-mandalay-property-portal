import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Home as HomeIcon, Search, SlidersHorizontal } from "lucide-react";
import { api, type ListingResult, type User } from "../lib/api";
import { PROPERTY_TYPES } from "../lib/listing-form";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Eyebrow } from "../components/Eyebrow";
import { ListingCard } from "../components/ListingCard";
import { t } from "../i18n";

const FILTER_KEYS = ["q", "city", "type", "sort", "minPrice", "maxPrice", "beds", "baths", "minArea", "maxArea", "currency"] as const;
type FilterKey = (typeof FILTER_KEYS)[number];
type Filters = Record<FilterKey, string>;
type FilterProps = { filters: Filters; update: (next: Filters) => void };

function filtersFromParams(params: URLSearchParams): Filters {
  return {
    q: params.get("q") ?? "",
    city: params.get("city") ?? "",
    type: params.get("type") ?? "",
    sort: params.get("sort") ?? "newest",
    minPrice: params.get("minPrice") ?? "",
    maxPrice: params.get("maxPrice") ?? "",
    beds: params.get("beds") ?? "",
    baths: params.get("baths") ?? "",
    minArea: params.get("minArea") ?? "",
    maxArea: params.get("maxArea") ?? "",
    currency: params.get("currency") ?? "",
  };
}

function BrowseToolbar({ filters, update, more, onToggleMore }: FilterProps & { more: boolean; onToggleMore: () => void }) {
  return (
    <div className="browse-toolbar">
      <label className="filter-search">
        <Search size={17} />
        <Input value={filters.q} placeholder={t("Search by neighborhood or keyword")} onChange={(e) => update({ ...filters, q: e.target.value })} />
      </label>
      <label>
        <span>{t("City")}</span>
        <select value={filters.city} onChange={(e) => update({ ...filters, city: e.target.value })}>
          <option value="">{t("All cities")}</option>
          <option value="yangon">Yangon</option>
          <option value="mandalay">Mandalay</option>
        </select>
      </label>
      <label>
        <span>Property type</span>
        <select value={filters.type} onChange={(e) => update({ ...filters, type: e.target.value })}>
          <option value="">Any type</option>
          {PROPERTY_TYPES.map((type) => <option key={type} value={type}>{type[0] + type.slice(1).toLowerCase()}</option>)}
        </select>
      </label>
      <label>
        <span>{t("Sort by")}</span>
        <select value={filters.sort} onChange={(e) => update({ ...filters, sort: e.target.value })}>
          <option value="newest">{t("Newest")}</option>
          <option value="price-asc">{t("Price: low to high")}</option>
          <option value="price-desc">{t("Price: high to low")}</option>
          <option value="area">{t("Largest area")}</option>
        </select>
      </label>
      <Button variant="outline" size="sm" onClick={onToggleMore}>
        <SlidersHorizontal size={15} /> {t(more ? "Fewer filters" : "More filters")}
      </Button>
    </div>
  );
}

function AdvancedFilters({ filters, update }: FilterProps) {
  return (
    <div className="advanced-filters">
      <label>{t("Minimum price")}<Input type="number" min="0" value={filters.minPrice} onChange={(e) => update({ ...filters, minPrice: e.target.value })} /></label>
      <label>{t("Maximum price")}<Input type="number" min="0" value={filters.maxPrice} onChange={(e) => update({ ...filters, maxPrice: e.target.value })} /></label>
      <label>
        {t("Currency")}
        <select value={filters.currency} onChange={(e) => update({ ...filters, currency: e.target.value })}>
          <option value="">{t("Any currency")}</option>
          <option value="MMK">MMK</option>
          <option value="USD">USD</option>
        </select>
      </label>
      <label>
        {t("Bedrooms")}
        <select value={filters.beds} onChange={(e) => update({ ...filters, beds: e.target.value })}>
          <option value="">Any</option>
          {[1, 2, 3, 4, 5].map((beds) => <option key={beds} value={beds}>{beds}{beds === 5 ? "+" : ""}</option>)}
        </select>
      </label>
      <label>
        {t("Bathrooms")}
        <select value={filters.baths} onChange={(e) => update({ ...filters, baths: e.target.value })}>
          <option value="">Any</option>
          {[1, 2, 3, 4].map((baths) => <option key={baths} value={baths}>{baths}{baths === 4 ? "+" : ""}</option>)}
        </select>
      </label>
      <label>{t("Minimum area (sq ft)")}<Input type="number" min="0" value={filters.minArea} onChange={(e) => update({ ...filters, minArea: e.target.value })} /></label>
      <label>{t("Maximum area (sq ft)")}<Input type="number" min="0" value={filters.maxArea} onChange={(e) => update({ ...filters, maxArea: e.target.value })} /></label>
    </div>
  );
}

export function BrowsePage({ user }: { user: User | null }) {
  const [params, setParams] = useSearchParams();
  const purpose = params.get("purpose") ?? (location.pathname === "/rent" ? "RENT" : "SALE");
  const [more, setMore] = useState(false);
  const [filters, setFilters] = useState(() => filtersFromParams(params));
  const page = Math.max(1, Number(params.get("page")) || 1);
  const query = useMemo(() => {
    const search = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => value && value !== "newest" && search.set(key, value));
    search.set("purpose", purpose);
    search.set("sort", filters.sort);
    search.set("page", String(page));
    return search.toString();
  }, [filters, purpose, page]);
  const result = useQuery({ queryKey: ["browse", query], queryFn: () => api<ListingResult>(`/listings?${query}`) });
  const totalPages = result.data?.meta.totalPages ?? 0;

  function update(next: Filters) {
    setFilters(next);
    const url = new URLSearchParams();
    Object.entries(next).forEach(([key, value]) => value && url.set(key, value));
    url.set("page", "1");
    setParams(url, { replace: true });
  }

  function goToPage(nextPage: number) {
    setParams((current) => {
      current.set("page", String(nextPage));
      return current;
    });
  }

  return (
    <main className="browse-page">
      <div className="browse-top">
        <div>
          <Eyebrow muted>{t("Find your next place")}</Eyebrow>
          <h1>
            {t(purpose === "SALE" ? "Homes for sale" : "Homes for rent")}
            <span className="result-count">{result.data?.meta.total ?? "—"} {t("places")}</span>
          </h1>
          <p>{t("Explore thoughtfully listed homes across Yangon and Mandalay.")}</p>
        </div>
        <div className="browse-art">
          <span>FIND A PLACE</span>
          <span>THAT FEELS<br /><em>LIKE YOU.</em></span>
        </div>
      </div>
      <BrowseToolbar filters={filters} update={update} more={more} onToggleMore={() => setMore(!more)} />
      {more && <AdvancedFilters filters={filters} update={update} />}
      {result.isError ? (
        <div className="empty-state">
          <HomeIcon size={28} />
          <h3>Listings are taking a moment</h3>
          <p>Please check that the property service is running, then refresh.</p>
        </div>
      ) : (
        <>
          <div className="browse-meta">
            {t("Showing")} <b>{result.data?.data.length ?? 0}</b> {t("of")} {result.data?.meta.total ?? 0} {t("homes")}{" "}
            <span><span className="live-dot"></span>{t("Updated just now")}</span>
          </div>
          <div className="listing-grid browse-grid">
            {(result.data?.data ?? []).map((listing) => <ListingCard key={listing.id} listing={listing} canFavorite={Boolean(user)} />)}
          </div>
          {result.data?.meta.total === 0 && (
            <div className="empty-state">
              <Search size={28} />
              <h3>{t("No homes found just yet")}</h3>
              <p>Try broadening your search or choosing another neighborhood.</p>
            </div>
          )}
          {totalPages > 1 && (
            <div className="pagination">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => goToPage(page - 1)}>{t("Previous")}</Button>
              <span>Page {page} of {result.data?.meta.totalPages}</span>
              <Button variant="outline" size="sm" disabled={page >= (result.data?.meta.totalPages ?? 1)} onClick={() => goToPage(page + 1)}>{t("Next")}</Button>
            </div>
          )}
        </>
      )}
    </main>
  );
}
