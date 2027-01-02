"use client";

import { useEffect, useState, useTransition } from "react";
import { Copy, Link as LinkIcon, RotateCw, X } from "lucide-react";
import {
  disableExternalCommentingAction,
  disablePublicViewAction,
  enableExternalCommentingAction,
  enablePublicViewAction,
  rotatePublicTokenAction,
} from "@/app/actions/book-clubs";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { Button, Card, cn } from "@/app/components/ui";

type Props = {
  clubId: string;
  enabled: boolean;
  externalEnabled: boolean;
  token: string | null;
  dictionary: Dictionary;
  /** Render without the Card frame and header (e.g. inside a Modal). */
  bare?: boolean;
};

type Action = "idle" | "mint" | "rotate" | "disable" | "enableComments" | "disableComments";

export function ClubSharePanel({ clubId, enabled, externalEnabled, token, dictionary, bare = false }: Props) {
  const t = dictionary.bookClubs.share;
  const [url, setUrl] = useState<string | null>(enabled && token ? `/share/club/${token}` : null);
  const [pending, startTransition] = useTransition();
  const [action, setAction] = useState<Action>("idle");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!copied) return;
    const timeout = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timeout);
  }, [copied]);

  function run(next: Exclude<Action, "idle">, work: () => Promise<{ url?: string } | { error: string } | void>) {
    setAction(next);
    setError(null);
    startTransition(async () => {
      const result = await work();
      if (result && "url" in result && result.url) {
        setUrl(result.url);
      } else if (result && "error" in result) {
        setError(resolve(dictionary, result.error));
      } else if (next === "disable") {
        setUrl(null);
      }
      setAction("idle");
    });
  }

  const onCopy = async () => {
    if (!url) return;
    const absolute = url.startsWith("http") ? url : `${window.location.origin}${url}`;
    try {
      await navigator.clipboard.writeText(absolute);
      setCopied(true);
    } catch {
      // ignore
    }
  };

  const content = (
    <>
      {url ? (
        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">{t.linkLabel}</p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="min-w-0 flex-1 break-all rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-teal-700 hover:border-zinc-300"
            >
              {url}
            </a>
            <Button
              type="button"
              variant="secondary"
              onClick={onCopy}
              loading={false}
              disabled={pending}
              className="shrink-0"
            >
              <Copy aria-hidden="true" className="h-4 w-4" />
              {copied ? t.copied : t.copyLink}
            </Button>
          </div>
          <p className="text-xs text-zinc-500">{t.enabledNotice}</p>
          {error ? <p className="text-sm text-red-700">{error}</p> : null}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              loading={pending && action === "rotate"}
              loadingText={t.rotating}
              disabled={pending}
              onClick={() => run("rotate", rotatePublicTokenAction.bind(null, clubId))}
            >
              <RotateCw aria-hidden="true" className="h-4 w-4" />
              {t.rotate}
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={pending && action === "disable"}
              loadingText={t.disabling}
              disabled={pending}
              onClick={() => run("disable", disablePublicViewAction.bind(null, clubId))}
            >
              <X aria-hidden="true" className="h-4 w-4" />
              {t.disable}
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2">
            <span className="text-sm text-zinc-700">{t.externalComments}</span>
            {externalEnabled ? (
              <Button
                type="button"
                variant="secondary"
                loading={pending && action === "disableComments"}
                disabled={pending}
                onClick={() => run("disableComments", disableExternalCommentingAction.bind(null, clubId))}
              >
                {t.disable}
              </Button>
            ) : (
              <Button
                type="button"
                loading={pending && action === "enableComments"}
                disabled={pending}
                onClick={() => run("enableComments", enableExternalCommentingAction.bind(null, clubId))}
              >
                {t.enable}
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <Button
            type="button"
            loading={pending && action === "mint"}
            loadingText={t.creating}
            disabled={pending}
            onClick={() => run("mint", enablePublicViewAction.bind(null, clubId))}
            className={cn(pending && action === "mint" && "opacity-100")}
          >
            {t.create}
          </Button>
          {error ? <p className="text-sm text-red-700">{error}</p> : null}
        </div>
      )}
    </>
  );

  if (bare) {
    return <div className="flex flex-col gap-3">{content}</div>;
  }

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start gap-2">
        <LinkIcon aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
        <div>
          <h2 className="text-base font-semibold text-zinc-900">{t.title}</h2>
          <p className="text-sm text-zinc-600">{t.description}</p>
        </div>
      </div>
      {content}
    </Card>
  );
}

function resolve(dictionary: Dictionary, key: string): string {
  const parts = key.split(".");
  let current: unknown = dictionary;
  for (const part of parts) {
    if (current && typeof current === "object" && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return key;
    }
  }
  return typeof current === "string" ? current : key;
}
