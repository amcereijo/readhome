import { requireAppUser } from "@/lib/auth";
import { defaultRecapYear, listFinishedYears } from "@/lib/statistics";
import { getMyRecapForYearAction } from "@/app/actions/recap";
import { getDictionaryForLocale } from "@/lib/i18n/server";
import { RecapPageClient } from "./components/recap-page-client";

export default async function RecapPage() {
  const user = await requireAppUser();
  const { dictionary, locale } = await getDictionaryForLocale();
  const year = defaultRecapYear();
  const [availableYears, initialSnapshot] = await Promise.all([
    listFinishedYears(user.id),
    getMyRecapForYearAction(year),
  ]);

  return (
    <RecapPageClient
      availableYears={availableYears}
      enabled={user.publicRecapEnabled}
      token={user.publicRecapToken}
      initialYear={year}
      initialSnapshot={initialSnapshot}
      dictionary={dictionary}
      locale={locale}
    />
  );
}
