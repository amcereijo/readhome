import Link from "next/link";
import { StatisticsCards } from "@/app/components/statistics-cards";
import { PageSubtitle, PageTitle } from "@/app/components/ui";
import { requireAppUser } from "@/lib/auth";
import { getReadingStats, listFinishedYears, parsePeriod } from "@/lib/statistics";
import { getDictionaryForLocale } from "@/lib/i18n/server";

export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; month?: string }>;
}) {
  const user = await requireAppUser();
  const { dictionary, locale, t } = await getDictionaryForLocale();
  const params = await searchParams;
  const period = parsePeriod(params);
  const [stats, availableYears] = await Promise.all([
    getReadingStats(user.id, period),
    listFinishedYears(user.id),
  ]);

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <PageTitle>{t("statistics.title")}</PageTitle>
          <PageSubtitle>{t("statistics.subtitle")}</PageSubtitle>
        </div>
        <Link
          href="/stats/recap"
          className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-sm font-medium text-zinc-900 ring-1 ring-zinc-200 transition hover:bg-zinc-50 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:ring-offset-1"
        >
          {dictionary.recap.buttonLabel}
        </Link>
      </div>
      <div className="mt-6">
        <StatisticsCards
          dictionary={dictionary}
          locale={locale}
          stats={stats}
          period={period}
          availableYears={availableYears}
        />
      </div>
    </div>
  );
}
