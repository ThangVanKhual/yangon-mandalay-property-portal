import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

export function NotFoundPage() {
  return (
    <main className="empty-state">
      <h1>That page isn't here.</h1>
      <Link to="/" className="text-link">Back to Haven <ArrowRight size={16} /></Link>
    </main>
  );
}
