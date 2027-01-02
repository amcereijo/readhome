import { notFound, redirect } from "next/navigation";
import { ClubDetailView } from "@/app/components/clubs/club-detail-view";
import { requireAppUser } from "@/lib/auth";
import { getClubDetailForMember, ClubError } from "@/lib/book-clubs";
import { getDictionaryForLocale } from "@/lib/i18n/server";

export default async function ClubPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireAppUser();
  const { dictionary, locale } = await getDictionaryForLocale();

  let detail;
  try {
    detail = await getClubDetailForMember(id, user.id);
  } catch (error) {
    if (error instanceof ClubError) {
      redirect("/clubs");
    }
    throw error;
  }

  if (!detail) notFound();

  return (
    <ClubDetailView
      detail={detail}
      currentUserId={user.id}
      dictionary={dictionary}
      locale={locale}
    />
  );
}
