import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ShieldCheck, Star } from "lucide-react";
import { api, imageUrl, money, type Listing, type User } from "../lib/api";
import { Button } from "../components/ui/button";
import { Eyebrow } from "../components/Eyebrow";

/** The fields this page reads from `/admin/stats`. */
type AdminStats = { users: number; listings: number; inquiriesUnread: number };
/** The fields this page reads from `/admin/users`. */
type CommunityMember = { id: string; name: string; email: string; role: User["role"]; isActive: boolean };
type AdminTab = "review" | "published" | "users";

function ListingSummary({ item, showDescription = false }: { item: Listing; showDescription?: boolean }) {
  return (
    <div className="review-info">
      <b>{item.title}</b>
      <span>{item.township.name}, {item.township.city.name} · {money(item.price, item.currency)}</span>
      {showDescription && <p>{item.description}</p>}
    </div>
  );
}

function CommunityRow({ person, currentUserId, onChanged }: { person: CommunityMember; currentUserId: string; onChanged: () => void }) {
  async function update(changes: Partial<Pick<CommunityMember, "role" | "isActive">>) {
    await api(`/admin/users/${person.id}`, { method: "PATCH", body: JSON.stringify(changes) });
    onChanged();
  }

  return (
    <div className="owner-row">
      <div className="owner-avatar small-avatar">{person.name.slice(0, 1)}</div>
      <div>
        <b>{person.name}</b>
        <span>{person.email}</span>
      </div>
      <select
        className="role-select"
        aria-label={`Role for ${person.name}`}
        value={person.role}
        onChange={(event) => update({ role: event.target.value as User["role"] })}
      >
        <option value="GUEST">Guest</option>
        <option value="OWNER">Owner</option>
        <option value="ADMIN">Admin</option>
      </select>
      <button className="text-link" disabled={person.id === currentUserId} onClick={() => update({ isActive: !person.isActive })}>
        {person.isActive ? "Deactivate" : "Activate"}
      </button>
    </div>
  );
}

export function AdminPage({ user }: { user: User }) {
  const stats = useQuery({ queryKey: ["admin-stats"], queryFn: () => api<AdminStats>("/admin/stats") });
  const items = useQuery({ queryKey: ["admin-pending"], queryFn: () => api<Listing[]>("/admin/listings?status=PENDING") });
  const published = useQuery({ queryKey: ["admin-published"], queryFn: () => api<Listing[]>("/admin/listings?status=PUBLISHED") });
  const [users, setUsers] = useState<CommunityMember[]>([]);
  const [tab, setTab] = useState<AdminTab>("review");

  async function showUsers() {
    setTab("users");
    setUsers(await api<CommunityMember[]>("/admin/users"));
  }

  async function approve(id: string) {
    await api(`/admin/listings/${id}/approve`, { method: "POST" });
    items.refetch();
    stats.refetch();
  }

  async function reject(id: string) {
    const reason = window.prompt("Reason for rejecting this listing:");
    if (!reason) return;
    await api(`/admin/listings/${id}/reject`, { method: "POST", body: JSON.stringify({ reason }) });
    items.refetch();
    stats.refetch();
  }

  async function toggleFeatured(item: Listing) {
    await api(`/admin/listings/${item.id}/feature`, { method: "PATCH", body: JSON.stringify({ isFeatured: !item.isFeatured }) });
    published.refetch();
  }

  return (
    <main className="dashboard-page">
      <Eyebrow muted>Haven administration</Eyebrow>
      <div className="dashboard-head">
        <div>
          <h1>Good homes begin<br />with <em>good care.</em></h1>
          <p>Review new places and keep the community thriving.</p>
        </div>
        <div className="admin-mark"><ShieldCheck size={18} /> Administrator</div>
      </div>
      <div className="dashboard-stats admin-stats">
        <div><b>{stats.data?.users ?? "—"}</b><span>Community members</span></div>
        <div><b>{stats.data?.listings ?? "—"}</b><span>Total places</span></div>
        <div><b>{items.data?.length ?? "—"}</b><span>Waiting review</span></div>
        <div><b>{stats.data?.inquiriesUnread ?? "—"}</b><span>Unread inquiries</span></div>
      </div>
      <div className="admin-tabs">
        <button className={tab === "review" ? "active" : ""} onClick={() => setTab("review")}>
          Moderation queue <span>{items.data?.length ?? 0}</span>
        </button>
        <button className={tab === "published" ? "active" : ""} onClick={() => setTab("published")}>Published places</button>
        <button className={tab === "users" ? "active" : ""} onClick={showUsers}>Community</button>
      </div>
      {tab === "review" && (
        <div className="owner-list">
          {items.data?.map((item) => (
            <div className="admin-review" key={item.id}>
              <img src={imageUrl(item.photos?.[0]?.url)} />
              <ListingSummary item={item} showDescription />
              <Button size="sm" variant="outline" onClick={() => reject(item.id)}>Request changes</Button>
              <Button size="sm" onClick={() => approve(item.id)}>Approve</Button>
            </div>
          ))}
        </div>
      )}
      {tab === "published" && (
        <div className="owner-list">
          {published.data?.map((item) => (
            <div className="admin-review" key={item.id}>
              <img src={imageUrl(item.photos?.[0]?.url)} />
              <ListingSummary item={item} />
              <Button size="sm" variant="outline" onClick={() => toggleFeatured(item)}>
                <Star size={14} fill={item.isFeatured ? "currentColor" : "none"} /> {item.isFeatured ? "Featured" : "Feature"}
              </Button>
            </div>
          ))}
        </div>
      )}
      {tab === "users" && (
        <div className="owner-list">
          {users.map((person) => <CommunityRow key={person.id} person={person} currentUserId={user.id} onChanged={showUsers} />)}
        </div>
      )}
    </main>
  );
}
