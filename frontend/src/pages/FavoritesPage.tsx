import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Heart } from "lucide-react";
import { api, type Listing } from "../lib/api";
import { Eyebrow } from "../components/Eyebrow";
import { ListingCard } from "../components/ListingCard";

export function FavoritesPage() {
  const query = useQuery({ queryKey: ["favorites"], queryFn: () => api<{ listing: Listing }[]>("/me/favorites") });
  return (
    <main className="browse-page">
      <Eyebrow muted>Kept close</Eyebrow>
      <div className="section-heading">
        <h1>Your saved <em>places.</em></h1>
      </div>
      <div className="listing-grid browse-grid">
        {query.data?.map(({ listing }) => <ListingCard key={listing.id} listing={{ ...listing, isFavorite: true }} canFavorite />)}
      </div>
      {query.data?.length === 0 && (
        <div className="empty-state">
          <Heart />
          <h3>Your saved places will be here.</h3>
          <p>Tap the heart on a home that catches your eye.</p>
          <Link className="text-link" to="/buy">Explore homes <ArrowRight size={16} /></Link>
        </div>
      )}
    </main>
  );
}
