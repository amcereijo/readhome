import { notFound } from "next/navigation";
import { PublicClubView } from "@/app/components/clubs/public-club-view";
import { getPublicClubByToken } from "@/lib/book-clubs";
import { getDictionaryForLocale } from "@/lib/i18n/server";

export default async function PublicClubPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const detail = await getPublicClubByToken(token);
  if (!detail) notFound();

  const { dictionary, locale } = await getDictionaryForLocale();
  return (
    <PublicClubView
      detail={detail}
      token={token}
      dictionary={dictionary}
      locale={locale}
    />
  );
}
