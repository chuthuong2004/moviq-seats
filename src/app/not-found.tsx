import Link from "next/link";

export default function NotFound() {
  return (
    <main className="space-y-4">
      <h1 className="text-2xl font-semibold">Not found</h1>
      <p className="text-neutral-600">This event or link does not exist.</p>
      <Link href="/" className="btn-secondary">
        Back to events
      </Link>
    </main>
  );
}
