import { notFound, redirect } from "next/navigation";
import { BookDetailView } from "@/app/components/clubs/book-detail-view";
import { requireAppUser } from "@/lib/auth";
import { ClubError, getClubBookForMember } from "@/lib/book-clubs";
import { getDictionaryForLocale } from "@/lib/i18n/server";

export default async function ClubBookPage({
  params,
}: {
  params: Promise<{ id: string; bookId: string }>;
}) {
  const { id, bookId } = await params;
  const user = await requireAppUser();
  const { dictionary, locale } = await getDictionaryForLocale();

  let detail;
  try {
    detail = await getClubBookForMember(id, bookId, user.id);
  } catch (error) {
    if (error instanceof ClubError) {
      redirect(`/clubs/${id}`);
    }
    throw error;
  }

  if (!detail) notFound();

  return (
    <BookDetailView
      clubId={id}
      detail={detail}
      currentUserId={user.id}
      dictionary={dictionary}
      locale={locale}
    />
  );
}
