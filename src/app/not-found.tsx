import "./globals.css";
import Link from "next/link";

/** Only reached for paths outside any locale; localized 404s live in [locale]. */
export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body className="bg-bg font-sans text-fg">
        <main className="mx-auto max-w-3xl px-5 py-16">
          <h1 className="text-3xl font-semibold">Page not found</h1>
          <p className="mt-6">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center underline underline-offset-4"
            >
              Home
            </Link>
          </p>
        </main>
      </body>
    </html>
  );
}
