import Link from "next/link";
import { acceptInviteAction, declineInviteAction } from "@/app/actions/book-clubs";
import { CreateClubForm } from "@/app/components/clubs/create-club-form";
import { Button, Card, EmptyState, PageSubtitle, PageTitle, SectionTitle } from "@/app/components/ui";
import { requireAppUser } from "@/lib/auth";
import { listMyClubs, listMyPendingInvites } from "@/lib/book-clubs";
import { getDictionaryForLocale } from "@/lib/i18n/server";

export default async function ClubsPage() {
  const user = await requireAppUser();
  const { dictionary, t } = await getDictionaryForLocale();
  const [clubs, pendingInvites] = await Promise.all([
    listMyClubs(user.id),
    listMyPendingInvites(user.id),
  ]);

  return (
    <div className="space-y-10">
      <div>
        <PageTitle>{t("bookClubs.title")}</PageTitle>
        <PageSubtitle>{t("bookClubs.subtitle")}</PageSubtitle>
      </div>

      {pendingInvites.length > 0 ? (
        <section className="space-y-4">
          <SectionTitle>{t("bookClubs.pendingInvites")}</SectionTitle>
          <ul className="grid gap-4 sm:grid-cols-2">
            {pendingInvites.map((invite) => (
              <li key={invite.id}>
                <Card className="flex flex-col gap-3">
                  <div className="text-sm">
                    <p className="font-medium text-zinc-900">{invite.clubName}</p>
                    <p className="text-zinc-600">
                      {t("bookClubs.inviteFrom", { username: invite.invitedByUsername ?? "unknown" })}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <form action={acceptInviteAction}>
                      <input type="hidden" name="clubId" value={invite.clubId} />
                      <Button type="submit">{t("bookClubs.accept")}</Button>
                    </form>
                    <form action={declineInviteAction}>
                      <input type="hidden" name="clubId" value={invite.clubId} />
                      <Button type="submit" variant="secondary">{t("bookClubs.decline")}</Button>
                    </form>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="space-y-4">
        <SectionTitle>{t("bookClubs.myClubs")}</SectionTitle>
        {clubs.length === 0 ? (
          <EmptyState>{t("bookClubs.noClubs")}</EmptyState>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {clubs.map((club) => (
              <li key={club.id}>
                <Link href={`/clubs/${club.id}`}>
                  <Card className="transition hover:border-teal-300">
                    <p className="font-medium text-zinc-900">{club.name}</p>
                    {club.description ? <p className="text-sm text-zinc-600">{club.description}</p> : null}
                    <p className="text-xs text-zinc-500">
                      {t("bookClubs.owner")}: @{club.ownerUsername ?? "unknown"}
                    </p>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-4">
        <CreateClubForm dictionary={dictionary} />
      </section>
    </div>
  );
}
