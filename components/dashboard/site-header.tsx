"use client"

import { usePathname } from "next/navigation"
import { useLocale, useTranslations } from "next-intl"
import { LanguageSwitcher } from "@/components/shared/language-switcher"

// Top bar for the dashboard shell (shadcn-admin style): current page title,
// derived from the route and translated via navigation.items where available.

function prettify(segment: string): string {
  return segment.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
}

export function SiteHeader() {
  const pathname = usePathname()
  const locale = useLocale()
  const tItems = useTranslations("navigation.items")

  const segments = pathname
    .replace(new RegExp(`^/${locale}(?=/|$)`), "")
    .split("/")
    .filter(Boolean)

  const rawLast = segments[segments.length - 1] ?? "dashboard"
  const last = rawLast === "dashboard" ? "overview" : rawLast
  const title = tItems.has(last) ? tItems(last) : prettify(last)
  const parent =
    segments.length > 1
      ? tItems.has(segments[0])
        ? tItems(segments[0])
        : prettify(segments[0])
      : null

  return (
    <header
      className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 px-6 md:px-8"
      style={{ background: "var(--surface)", borderBottom: "1px solid var(--border)" }}
    >
      <div className="flex min-w-0 items-center gap-1.5">
        {parent && (
          <>
            <span className="truncate text-sm" style={{ color: "var(--foreground-subtle)" }}>{parent}</span>
            <span className="text-sm" style={{ color: "var(--foreground-subtle)" }}>/</span>
          </>
        )}
        <h1 className="truncate text-sm font-semibold" style={{ color: "var(--foreground)" }}>{title}</h1>
      </div>
      <div className="ml-auto flex items-center gap-2">
        <LanguageSwitcher variant="sidebar" />
      </div>
    </header>
  )
}
