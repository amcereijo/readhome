import { LinkButton, PageSubtitle, PageTitle } from "@/app/components/ui";
import { BookCover } from "@/app/components/book-cover";
import { createT, type Dictionary } from "@/lib/i18n/dictionaries";
import { formatBookDate } from "@/lib/i18n/format-date";
import type { Locale } from "@/lib/i18n/locales";
import type { BookRecord } from "@/lib/types";

function getSynopsis(book: BookRecord): string | null {
  const description = book.metadata.description;
  return typeof description === "string" && description.trim().length > 0
    ? description.trim()
    : null;
}

type Props = {
  year: number;
  snapshot: { owner: { id: string; username: string }; books: BookRecord[] };
  dictionary: Dictionary;
  locale: Locale;
  showSignUpCta: boolean;
};

export function PublicRecapView({
  year,
  snapshot,
  dictionary,
  locale,
  showSignUpCta,
}: Props) {
  const t = createT(dictionary);
  const { owner, books } = snapshot;

  return (
    <div>
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <PageTitle>{t("recap.title", { year: String(year), username: owner.username })}</PageTitle>
          <PageSubtitle>{t("recap.subtitle", { count: books.length })}</PageSubtitle>
        </div>
      </div>

      {books.length === 0 ? (
        <p className="text-sm text-zinc-500">{dictionary.recap.empty}</p>
      ) : (
        <ul className="space-y-6">
          {books.map((book) => {
            const synopsis = getSynopsis(book);
            const started = formatBookDate(book.startedAt, locale);
            const finished = formatBookDate(book.finishedAt, locale);

            return (
              <li
                key={book.id}
                className="flex gap-4 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm"
              >
                <BookCover
                  url={typeof book.metadata.coverUrl === "string" ? book.metadata.coverUrl : null}
                  bookTitle={book.title}
                  dictionary={dictionary}
                  width={80}
                  height={112}
                />
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-semibold text-zinc-900">{book.title}</h2>
                  {book.author ? (
                    <p className="text-sm text-zinc-600">{t("recap.by", { author: book.author })}</p>
                  ) : null}

                  {synopsis ? (
                    <div className="mt-2">
                      <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                        {dictionary.recap.synopsis}
                      </p>
                      <p className="mt-1 text-sm text-zinc-700">{synopsis}</p>
                    </div>
                  ) : null}

                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-zinc-600">
                    {started ? (
                      <p>{t("recap.startedOn", { date: started })}</p>
                    ) : null}
                    {finished ? (
                      <p>{t("recap.finishedOn", { date: finished })}</p>
                    ) : null}
                  </div>

                  {book.note ? (
                    <div className="mt-3 rounded-lg bg-zinc-50 p-3">
                      <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                        {dictionary.recap.note}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-zinc-700">{book.note}</p>
                    </div>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {showSignUpCta ? (
        <div className="mt-10 flex flex-col items-center gap-2 rounded-xl border border-teal-100 bg-teal-50 px-6 py-5 text-center">
          <p className="text-sm font-medium text-teal-900">{dictionary.recap.signUpPrompt}</p>
          <LinkButton href="/sign-up" variant="primary">{dictionary.recap.signUpCta}</LinkButton>
        </div>
      ) : null}
    </div>
  );
}
