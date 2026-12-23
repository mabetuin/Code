import { serializeJsonLd } from "@/domains/contenus/domain/json-ld";

/** A data block, not a script: the browser never runs it, the CSP does not apply. */
export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
