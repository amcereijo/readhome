import "./smoke-env";
import { createBook } from "../lib/books";
import { db } from "../lib/db";
import { books, users } from "../lib/db/schema";
import { eq } from "drizzle-orm";
import {
  disablePublicRecap,
  disablePublicShelf,
  getPublicRecapByToken,
  mintPublicRecapToken,
  mintPublicShelfToken,
  rotatePublicRecapToken,
  rotatePublicShelfToken,
} from "../lib/users";
import { listBooksFinishedInYear } from "../lib/statistics";

async function insertUser(username: string) {
  const user = {
    id: crypto.randomUUID(),
    clerkId: `clerk_${crypto.randomUUID()}`,
    username,
    pendingInviteToken: null,
    publicShelfToken: null,
    publicShelfEnabled: "0",
    publicRecapToken: null,
    publicRecapEnabled: "0",
    createdAt: new Date().toISOString(),
  };
  await db.insert(users).values(user);
  return user;
}

async function main() {
  const owner = await insertUser(`recap-owner-${crypto.randomUUID().slice(0, 8)}`);

  // Create books: two finished in 2025, one in 2024, one reading, one read without finishedAt
  const book2025A = await createBook({
    ownerId: owner.id,
    title: "Dune",
    author: "Frank Herbert",
    status: "to-read",
    formats: ["paperback"],
    startedAt: null,
    finishedAt: null,
    abandonedAt: null,
    note: "Still thinking about the spice.",
    metadata: { description: "Epic sci-fi on Arrakis.", coverUrl: "https://example.com/dune.jpg", pageCount: 412 },
  });

  const book2025B = await createBook({
    ownerId: owner.id,
    title: "Project Hail Mary",
    author: "Andy Weir",
    status: "to-read",
    formats: ["ebook"],
    startedAt: null,
    finishedAt: null,
    abandonedAt: null,
    note: "Rocky!",
    metadata: { description: "An astronaut must save Earth.", pageCount: 496 },
  });

  const book2024 = await createBook({
    ownerId: owner.id,
    title: "The Martian",
    author: "Andy Weir",
    status: "to-read",
    formats: ["paperback"],
    startedAt: null,
    finishedAt: null,
    abandonedAt: null,
    note: null,
    metadata: { description: "Survival on Mars.", pageCount: 369 },
  });

  const readingBook = await createBook({
    ownerId: owner.id,
    title: "Currently Reading Book",
    author: "Some Author",
    status: "to-read",
    formats: ["paperback"],
    startedAt: null,
    finishedAt: null,
    abandonedAt: null,
    note: null,
    metadata: { description: "Not finished yet." },
  });

  const readNoDate = await createBook({
    ownerId: owner.id,
    title: "Read Without Date",
    author: "Unknown",
    status: "to-read",
    formats: ["paperback"],
    startedAt: null,
    finishedAt: null,
    abandonedAt: null,
    note: null,
    metadata: { description: "Missing finished date." },
  });

  // Set explicit dates by updating the books
  const { updateBook } = await import("../lib/books");
  for (const [id, startedAt, finishedAt, status] of [
    [book2025A, "2025-01-10", "2025-03-15", "read"],
    [book2025B, "2025-06-01", "2025-11-20", "read"],
    [book2024, "2024-02-01", "2024-04-10", "read"],
    [readingBook, "2025-09-01", null, "reading"],
    [readNoDate, null, null, "read"],
  ] as const) {
    const existing = await (await import("../lib/books")).getBook(id);
    if (!existing) throw new Error("book not found");
    await updateBook(id, {
      title: existing.title,
      author: existing.author,
      status,
      formats: existing.formats,
      startedAt,
      finishedAt,
      abandonedAt: existing.abandonedAt,
      note: existing.note,
      metadata: existing.metadata,
    });
  }

  // Test listBooksFinishedInYear
  const recap2025 = await listBooksFinishedInYear(owner.id, 2025);
  if (recap2025.length !== 2) throw new Error(`expected 2 books in 2025, got ${recap2025.length}`);
  if (recap2025[0].id !== book2025B) throw new Error("expected newest-first order");
  if (recap2025[1].id !== book2025A) throw new Error("expected second book to be Dune");

  const recap2024 = await listBooksFinishedInYear(owner.id, 2024);
  if (recap2024.length !== 1) throw new Error(`expected 1 book in 2024, got ${recap2024.length}`);

  const recap2026 = await listBooksFinishedInYear(owner.id, 2026);
  if (recap2026.length !== 0) throw new Error("expected 0 books in 2026");

  // Test getPublicRecapByToken
  if (await getPublicRecapByToken("nonexistent", 2025) !== null) {
    throw new Error("unknown token should return null");
  }

  const token = await mintPublicRecapToken(owner.id);
  const snapshot = await getPublicRecapByToken(token, 2025);
  if (!snapshot) throw new Error("valid token should return snapshot");
  if (snapshot.books.length !== 2) throw new Error("snapshot should contain 2 books");

  // Synopsis and metadata: first book should have description and pageCount in metadata but pageCount not surfaced in view
  const dune = snapshot.books.find((b) => b.id === book2025A);
  if (!dune) throw new Error("Dune not found");
  console.log("dune metadata:", dune.metadata);
  if (typeof dune.metadata.description !== "string") throw new Error("description missing");
  if (dune.note !== "Still thinking about the spice.") throw new Error("note missing");

  // Rotation: old token invalid, new token works
  const newToken = await rotatePublicRecapToken(owner.id);
  if ((await getPublicRecapByToken(token, 2025)) !== null) throw new Error("old token should stop working");
  if ((await getPublicRecapByToken(newToken, 2025)) === null) throw new Error("new token should work");

  // Disable: no token works
  await disablePublicRecap(owner.id);
  if ((await getPublicRecapByToken(newToken, 2025)) !== null) throw new Error("disabled recap should return null");

  // Re-enable
  const reenabledToken = await mintPublicRecapToken(owner.id);
  if ((await getPublicRecapByToken(reenabledToken, 2025)) === null) throw new Error("re-enabled token should work");

  // Independence from shelf token
  await mintPublicShelfToken(owner.id);
  await rotatePublicShelfToken(owner.id);
  if ((await getPublicRecapByToken(reenabledToken, 2025)) === null) {
    throw new Error("rotating shelf token should not break recap");
  }
  await disablePublicShelf(owner.id);
  if ((await getPublicRecapByToken(reenabledToken, 2025)) === null) {
    throw new Error("disabling shelf should not break recap");
  }

  // Cleanup
  await db.delete(books).where(eq(books.ownerId, owner.id));
  await db.delete(users).where(eq(users.id, owner.id));

  console.log("All recap smoke tests passed.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
