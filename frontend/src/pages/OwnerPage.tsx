import { useState, type BaseSyntheticEvent } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useForm, type UseFormRegister } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Home as HomeIcon, Pencil } from "lucide-react";
import { api, imageUrl, money, type City, type Listing, type User } from "../lib/api";
import { listingSchema, type ListingFormInput, type ListingFormOutput } from "../lib/listing-form";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { Eyebrow } from "../components/Eyebrow";
import { ListingFormFields } from "../components/ListingFormFields";

const STATUSES = ["ALL", "DRAFT", "PENDING", "PUBLISHED", "REJECTED", "CLOSED", "ARCHIVED"];

const padCount = (count: number) => count.toString().padStart(2, "0");

type CreateListingFormProps = {
  register: UseFormRegister<ListingFormInput>;
  cities: City[] | undefined;
  onPhotosChange: (files: FileList | null) => void;
  onSubmit: (event?: BaseSyntheticEvent) => Promise<void>;
};

function CreateListingForm({ register, cities, onPhotosChange, onSubmit }: CreateListingFormProps) {
  return (
    <Card className="create-listing">
      <h2>Tell us about your place.</h2>
      <form onSubmit={onSubmit} className="listing-form">
        <ListingFormFields mode="create" register={register} cities={cities} onPhotosChange={onPhotosChange} />
        <Button type="submit">Save as draft <ArrowRight size={16} /></Button>
      </form>
    </Card>
  );
}

function OwnerListingRow({ row, onChanged }: { row: Listing; onChanged: () => void }) {
  async function act(path: string, method: "POST" | "DELETE") {
    await api(path, { method });
    onChanged();
  }

  return (
    <div className="owner-row">
      <img src={imageUrl(row.photos?.[0]?.url)} />
      <div>
        <b>{row.title}</b>
        <span>{row.township?.name ?? "Township"} · {money(row.price, row.currency)}</span>
      </div>
      <Badge className={`status-${row.status.toLowerCase()}`}>{row.status.toLowerCase()}</Badge>
      <Link className="text-link" to={`/owner/listings/${row.id}/edit`}><Pencil size={13} /> Edit</Link>
      {["DRAFT", "REJECTED"].includes(row.status) && (
        <Button size="sm" variant="outline" onClick={() => act(`/listings/${row.id}/submit`, "POST")}>Submit</Button>
      )}
      {row.status === "PUBLISHED" && (
        <Button size="sm" variant="outline" onClick={() => act(`/listings/${row.id}/close`, "POST")}>Mark closed</Button>
      )}
      {row.status !== "ARCHIVED" && (
        <Button size="sm" variant="ghost" onClick={() => act(`/listings/${row.id}/archive`, "POST")}>Archive</Button>
      )}
      {row.status !== "PUBLISHED" && (
        <Button
          size="sm"
          variant="ghost"
          onClick={async () => {
            if (window.confirm("Remove this listing permanently?")) await act(`/listings/${row.id}`, "DELETE");
          }}
        >
          Delete
        </Button>
      )}
    </div>
  );
}

export function OwnerPage({ user }: { user: User }) {
  const query = useQuery({ queryKey: ["my-listings"], queryFn: () => api<Listing[]>("/me/listings") });
  const [create, setCreate] = useState(false);
  const [notice, setNotice] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("ALL");
  const [photoFiles, setPhotoFiles] = useState<FileList | null>(null);
  const cities = useQuery({ queryKey: ["cities"], queryFn: () => api<City[]>("/cities") });
  // The form lives here, not in CreateListingForm, so typed values survive closing and reopening the form.
  const form = useForm<ListingFormInput, unknown, ListingFormOutput>({
    resolver: zodResolver(listingSchema),
    defaultValues: { purpose: "SALE", type: "HOUSE", currency: "MMK", rentPeriod: "MONTHLY", furnishing: "SEMI_FURNISHED", amenities: [] },
  });

  const submit = form.handleSubmit(async (values) => {
    try {
      const created = await api<Listing>("/listings", { method: "POST", body: JSON.stringify(values) });
      if (photoFiles?.length) {
        const photos = new FormData();
        Array.from(photoFiles).slice(0, 10).forEach((file) => photos.append("photos", file));
        await api(`/listings/${created.id}/photos`, { method: "POST", body: photos });
      }
      setNotice("Draft created. Submit it for review whenever it is ready.");
      setPhotoFiles(null);
      setCreate(false);
      await query.refetch();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Unable to save listing");
    }
  });

  const rows = query.data ?? [];
  const visibleRows = selectedStatus === "ALL" ? rows : rows.filter((row) => row.status === selectedStatus);

  return (
    <main className="dashboard-page">
      <div className="dashboard-head">
        <div>
          <Eyebrow muted>Your Haven</Eyebrow>
          <h1>Good to see you,<br /><em>{user.name.split(" ")[0]}.</em></h1>
          <p>Your spaces, all in one place.</p>
        </div>
        <Button onClick={() => setCreate(!create)}>{create ? "Close form" : "+ Add a listing"}</Button>
      </div>
      {notice && <div className="success-note dashboard-notice">{notice}</div>}
      {create && <CreateListingForm register={form.register} cities={cities.data} onPhotosChange={setPhotoFiles} onSubmit={submit} />}
      <div className="dashboard-stats">
        <div><b>{padCount(rows.length)}</b><span>Total listings</span></div>
        <div><b>{padCount(rows.filter((r) => r.status === "PUBLISHED").length)}</b><span>Published</span></div>
        <div><b>{padCount(rows.filter((r) => r.status === "PENDING").length)}</b><span>In review</span></div>
        <Link to="/owner/inquiries"><b>→</b><span>Owner inquiries</span></Link>
      </div>
      <div className="status-tabs">
        {STATUSES.map((status) => (
          <button className={selectedStatus === status ? "active" : ""} key={status} onClick={() => setSelectedStatus(status)}>
            {status === "ALL" ? "All places" : `${status[0]}${status.slice(1).toLowerCase()}`}
          </button>
        ))}
      </div>
      <div className="dashboard-section-head">
        <h2>My listings</h2>
        <span>{visibleRows.length} places</span>
      </div>
      <div className="owner-list">
        {visibleRows.map((row) => <OwnerListingRow key={row.id} row={row} onChanged={() => query.refetch()} />)}
      </div>
      {visibleRows.length === 0 && (
        <div className="empty-state">
          <HomeIcon />
          <h3>{rows.length ? "Nothing in this status." : "Your first listing starts here."}</h3>
          <p>{rows.length ? "Choose another listing tab to see more." : "Add a property and we'll help the right people find it."}</p>
        </div>
      )}
    </main>
  );
}
