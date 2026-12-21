"use client";

import { usePathname } from "next/navigation";

type Option = { locale: string; name: string };

type Props = {
  current: string;
  label: string;
  options: readonly Option[];
};

/**
 * Changes the display language and keeps the studied country and page (F01).
 * A native disclosure: usable with keyboard, touch and without JavaScript.
 */
export function LocaleSwitcher({ current, label, options }: Props) {
  const pathname = usePathname();
  const rest = pathname.replace(/^\/[^/]+/, "");
  const currentName = options.find((o) => o.locale === current)?.name;

  return (
    <details className="relative -mr-3">
      <summary className="flex min-h-11 min-w-11 cursor-pointer list-none items-center gap-2 rounded-lg px-3 hover:bg-surface [&::-webkit-details-marker]:hidden">
        <span className="sr-only text-muted sm:not-sr-only">{label}</span>
        <span className="font-medium" lang={current}>
          {currentName}
        </span>
      </summary>
      <ul className="absolute right-0 z-10 mt-2 min-w-48 rounded-xl border border-line bg-bg p-1 shadow-lg">
        {options.map((option) => (
          <li key={option.locale}>
            <a
              href={`/${option.locale}${rest}`}
              hrefLang={option.locale}
              lang={option.locale}
              aria-current={option.locale === current ? "true" : undefined}
              className="flex min-h-11 items-center rounded-lg px-3 hover:bg-surface aria-[current=true]:font-semibold aria-[current=true]:text-accent"
            >
              {option.name}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
