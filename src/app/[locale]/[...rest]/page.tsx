import { notFound } from "next/navigation";

// Any unknown path under /en or /ru ends up here and renders the localized 404.
export default function CatchAllPage() {
  notFound();
}
