import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDown, ArrowRight, ArrowUp, Star, Trash2 } from "lucide-react";
import { api, imageUrl, type City, type Listing } from "../lib/api";
import { listingSchema, type ListingFormInput, type ListingFormOutput } from "../lib/listing-form";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { Eyebrow } from "../components/Eyebrow";
import { ListingFormFields } from "../components/ListingFormFields";

function PhotoManager({ listingId, photos, onChanged }: { listingId: string; photos: Listing["photos"]; onChanged: () => void }) {
  async function swap(index: number, otherIndex: number) {
    const ids = photos.map((row) => row.id);
    [ids[otherIndex], ids[index]] = [ids[index]!, ids[otherIndex]!];
    await api(`/listings/${listingId}/photos/order`, { method: "PATCH", body: JSON.stringify({ photoIds: ids }) });
    onChanged();
  }

  async function setCover(photoId: string) {
    await api(`/listings/${listingId}/photos/${photoId}/cover`, { method: "PATCH" });
    onChanged();
  }

  async function remove(photoId: string) {
    await api(`/listings/${listingId}/photos/${photoId}`, { method: "DELETE" });
    onChanged();
  }

  return (
    <div className="photo-manager">
      {photos.map((photo, index) => (
        <div key={photo.id}>
          <img src={imageUrl(photo.url)} alt="Listing" />
          <div>
            <button type="button" disabled={index === 0} onClick={() => swap(index, index - 1)}>
              <ArrowUp size={14} /> Move earlier
            </button>
            <button type="button" disabled={index === photos.length - 1} onClick={() => swap(index, index + 1)}>
              <ArrowDown size={14} /> Move later
            </button>
            <button type="button" onClick={() => setCover(photo.id)}>
              <Star size={14} fill={photo.isCover ? "currentColor" : "none"} /> {photo.isCover ? "Cover photo" : "Set cover"}
            </button>
            <button type="button" onClick={() => remove(photo.id)}>
              <Trash2 size={14} /> Remove
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function formValuesFrom(listing: Listing): ListingFormInput {
  return {
    title: listing.title,
    description: listing.description,
    purpose: listing.purpose,
    type: listing.type as ListingFormOutput["type"],
    price: listing.price,
    currency: listing.currency,
    rentPeriod: listing.rentPeriod as "MONTHLY" | "YEARLY" | undefined,
    bedrooms: listing.bedrooms,
    bathrooms: listing.bathrooms,
    areaSqft: listing.areaSqft,
    floorLevel: listing.floorLevel,
    furnishing: listing.furnishing as ListingFormOutput["furnishing"],
    ownershipType: listing.ownershipType as ListingFormOutput["ownershipType"],
    amenities: listing.amenities?.split(",").filter(Boolean),
    address: listing.address ?? "",
    townshipId: listing.townshipId ?? listing.township.id,
  };
}

export function EditListingPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [notice, setNotice] = useState("");
  const [photoFiles, setPhotoFiles] = useState<FileList | null>(null);
  const query = useQuery({ queryKey: ["edit-listing", id], queryFn: () => api<Listing>(`/listings/${id}`) });
  const cities = useQuery({ queryKey: ["cities"], queryFn: () => api<City[]>("/cities") });
  const form = useForm<ListingFormInput, unknown, ListingFormOutput>({ resolver: zodResolver(listingSchema) });

  useEffect(() => {
    if (query.data) form.reset(formValuesFrom(query.data));
  }, [query.data, form]);

  const submit = form.handleSubmit(async (values) => {
    try {
      await api(`/listings/${id}`, { method: "PATCH", body: JSON.stringify(values) });
      if (photoFiles?.length) {
        const photos = new FormData();
        Array.from(photoFiles).slice(0, 10 - (query.data?.photos.length ?? 0)).forEach((file) => photos.append("photos", file));
        await api(`/listings/${id}/photos`, { method: "POST", body: photos });
      }
      navigate("/owner/listings");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to update listing");
    }
  });

  if (!query.data) return <main className="loading-state">Loading your listing…</main>;
  const listing = query.data;

  return (
    <main className="dashboard-page">
      <Eyebrow muted>Edit your place</Eyebrow>
      <div className="dashboard-head">
        <div>
          <h1>Make it feel<br /><em>like yours.</em></h1>
          <p>Update the listing details and photos.</p>
        </div>
        <Badge className={`status-${listing.status.toLowerCase()}`}>{listing.status.toLowerCase()}</Badge>
      </div>
      {notice && <div className="form-error">{notice}</div>}
      <Card className="create-listing">
        <form onSubmit={submit} className="listing-form">
          <ListingFormFields mode="edit" register={form.register} cities={cities.data} onPhotosChange={setPhotoFiles} />
          <PhotoManager listingId={id} photos={listing.photos} onChanged={() => query.refetch()} />
          <Button type="submit">Save changes <ArrowRight size={16} /></Button>
        </form>
      </Card>
    </main>
  );
}
