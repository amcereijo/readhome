import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { PublicRecapView } from "@/app/components/public-recap-view";
import { getPublicRecapByToken } from "@/lib/users";
import { getDictionaryForLocale } from "@/lib/i18n/server";

export default async function PublicRecapPage({
  params,
}: {
  params: Promise<{ token: string; year: string }>;
}) {
  const { token, year: yearRaw } = await params;

  if (!/^\d{4}$/.test(yearRaw)) {
    notFound();
  }
  const year = Number.parseInt(yearRaw, 10);
  if (!Number.isInteger(year)) {
    notFound();
  }

  const snapshot = await getPublicRecapByToken(token, year);
  if (!snapshot) notFound();

  const { userId } = await auth();
  const { dictionary, locale } = await getDictionaryForLocale();

  return (
    <PublicRecapView
      year={year}
      snapshot={snapshot}
      dictionary={dictionary}
      locale={locale}
      showSignUpCta={!userId}
    />
  );
}
