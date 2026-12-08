import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Eyebrow } from "../components/Eyebrow";

/** The fields this page reads from `/me/inquiries/sent` and `/me/inquiries/received`. */
type Inquiry = { id: string; message: string; name: string; phone: string | null; isRead: boolean; createdAt: string; listing: { title: string } };

export function InquiriesPage({ received = false }: { received?: boolean }) {
  const query = useQuery({
    queryKey: ["inquiries", received],
    queryFn: () => api<Inquiry[]>(received ? "/me/inquiries/received" : "/me/inquiries/sent"),
  });

  async function markRead(id: string) {
    await api(`/inquiries/${id}/read`, { method: "PATCH", body: JSON.stringify({}) });
    await query.refetch();
  }

  return (
    <main className="dashboard-page">
      <Eyebrow muted>Your conversations</Eyebrow>
      <h1>{received ? "Notes about your places." : "Your notes, sent."}</h1>
      <div className="owner-list">
        {query.data?.map((item) => (
          <Card className="inquiry-card" key={item.id}>
            <div>
              <b>{item.listing.title}</b>
              <span>{received ? `${item.name} · ${item.phone ?? "No phone shared"}` : new Date(item.createdAt).toLocaleDateString()}</span>
            </div>
            <p>{item.message}</p>
            {received && !item.isRead && <Button size="sm" variant="outline" onClick={() => markRead(item.id)}>Mark as read</Button>}
          </Card>
        ))}
      </div>
      {query.data?.length === 0 && (
        <div className="empty-state">
          <h3>No notes just yet.</h3>
          <p>When there's something to share, you'll find it here.</p>
        </div>
      )}
    </main>
  );
}
