"use client";

import Link from "next/link";
import { Gem, Watch } from "lucide-react";
import type { Lang } from "@/lib/config-schema";

export function ProductSwitcher({
  current,
  lang,
  labels,
}: {
  current: "watch" | "ring";
  lang: Lang;
  labels: { watch: string; ring: string };
}) {
  const items = [
    { key: "watch" as const, href: `/?lang=${lang}`, Icon: Watch },
    { key: "ring" as const, href: `/ring?lang=${lang}`, Icon: Gem },
  ];
  return (
    <nav aria-label="Product" className="glass pointer-events-auto inline-flex h-9 items-center gap-1 rounded-full p-1">
      {items.map(({ key, href, Icon }) => {
        const active = key === current;
        return (
          <Link
            key={key}
            href={href}
            aria-current={active ? "page" : undefined}
            data-testid={`product-${key}`}
            className={`inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs transition ${
              active ? "bg-champagne-300 text-ink-950" : "text-champagne-100/70 hover:text-champagne-50"
            }`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden />
            {labels[key]}
          </Link>
        );
      })}
    </nav>
  );
}
