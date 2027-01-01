import Link from "next/link";

export default function NotFound() {
  return (
    <div className="prose">
      <h1>Page not found</h1>
      <p>We couldn&apos;t find that page or country.</p>
      <p>
        <Link href="/">Search for a country</Link>
      </p>
    </div>
  );
}
