"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Copy, RotateCw, X } from "lucide-react";
import { PublicRecapView } from "@/app/components/public-recap-view";
import {
  disableRecapAction,
  getMyRecapForYearAction,
  mintRecapTokenAction,
  rotateRecapTokenAction,
} from "@/app/actions/recap";
import { Button, Select, cn } from "@/app/components/ui";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/locales";
import type { BookRecord } from "@/lib/types";

type Props = {
  availableYears: number[];
  enabled: boolean;
  token: string | null;
  initialYear: number;
  initialSnapshot: { owner: { id: string; username: string }; books: BookRecord[] };
  dictionary: Dictionary;
  locale: Locale;
};

type ActionState = "idle" | "mint" | "rotate" | "disable";

export function RecapPageClient({
  availableYears,
  enabled,
  token,
  initialYear,
  initialSnapshot,
  dictionary,
  locale,
}: Props) {
  const [year, setYear] = useState(initialYear);
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [isPending, startTransition] = useTransition();
  const [actionState, setActionState] = useState<ActionState>("idle");
  const [copied, setCopied] = useState(false);
  const [sharePending, startShareTransition] = useTransition();

  const shareUrl = enabled && token ? `/share/recap/${token}/${year}` : null;

  const handleYearChange = (nextYear: number) => {
    if (nextYear === year) return;
    setYear(nextYear);
    startTransition(() => {
      getMyRecapForYearAction(nextYear).then((result) => {
        setSnapshot(result);
      });
    });
  };

  const runShareAction = (
    next: Exclude<ActionState, "idle">,
    work: () => Promise<{ url?: string } | void>,
  ) => {
    setActionState(next);
    startShareTransition(async () => {
      await work();
      setActionState("idle");
    });
  };

  const onCopy = async () => {
    if (!shareUrl) return;
    const absolute = shareUrl.startsWith("http")
      ? shareUrl
      : `${window.location.origin}${shareUrl}`;
    try {
      await navigator.clipboard.writeText(absolute);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard API unavailable; the link is still visible and selectable.
    }
  };

  const yearOptions = Array.from(new Set([...availableYears, initialYear])).sort(
    (a, b) => b - a,
  );
  const loading = isPending || !snapshot;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <Link
          href="/stats"
          className="inline-flex items-center gap-1 text-sm font-medium text-zinc-600 hover:text-zinc-900 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:ring-offset-1"
        >
          {dictionary.back}
        </Link>

        <div className="flex items-center gap-2">
          <label htmlFor="recap-year" className="text-sm text-zinc-600">
            {dictionary.recap.yearLabel}
          </label>
          <Select
            id="recap-year"
            value={String(year)}
            onChange={(e) => handleYearChange(Number(e.target.value))}
            aria-label={dictionary.recap.yearSelectorAria}
            className="w-auto min-w-[6rem]"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {shareUrl ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                {dictionary.recap.linkLabel}
              </p>
              <p className="text-xs text-zinc-500">{dictionary.recap.enabledNotice}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                loading={sharePending && actionState === "rotate"}
                loadingText={dictionary.recap.rotating}
                disabled={sharePending}
                onClick={() => runShareAction("rotate", () => rotateRecapTokenAction(year))}
              >
                <RotateCw aria-hidden="true" className="h-4 w-4" />
                {dictionary.recap.rotate}
              </Button>
              <Button
                type="button"
                variant="danger"
                loading={sharePending && actionState === "disable"}
                loadingText={dictionary.recap.disabling}
                disabled={sharePending}
                onClick={() => runShareAction("disable", disableRecapAction)}
              >
                <X aria-hidden="true" className="h-4 w-4" />
                {dictionary.recap.disable}
              </Button>
            </div>
          </div>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
            <a
              href={shareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-w-0 flex-1 break-all rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-teal-700 hover:border-zinc-300"
            >
              {shareUrl}
            </a>
            <Button
              type="button"
              variant="secondary"
              onClick={onCopy}
              disabled={sharePending}
              className="shrink-0"
            >
              <Copy aria-hidden="true" className="h-4 w-4" />
              {copied ? dictionary.recap.copied : dictionary.recap.copyLink}
            </Button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <p className="text-sm text-zinc-600">{dictionary.recap.noShareLink}</p>
            </div>
            <Button
              type="button"
              loading={sharePending && actionState === "mint"}
              loadingText={dictionary.recap.creating}
              disabled={sharePending}
              onClick={() => runShareAction("mint", () => mintRecapTokenAction(year))}
              className={cn(sharePending && actionState === "mint" && "opacity-100")}
            >
              {dictionary.recap.create}
            </Button>
          </div>
        </div>
      )}

      <div>
        {loading ? (
          <p className="text-sm text-zinc-500">{dictionary.loading}</p>
        ) : snapshot.books.length === 0 ? (
          <p className="text-sm text-zinc-500">{dictionary.recap.empty}</p>
        ) : (
          <PublicRecapView
            year={year}
            snapshot={snapshot}
            dictionary={dictionary}
            locale={locale}
            showSignUpCta={false}
          />
        )}
      </div>
    </div>
  );
}
