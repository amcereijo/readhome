import "./smoke-env";
import { db } from "../lib/db";
import { users } from "../lib/db/schema";
import {
  acceptInvite,
  addComment,
  addExternalComment,
  completeBook,
  createClub,
  deleteClub,
  disablePublicView,
  enableExternalCommenting,
  enablePublicView,
  getClubDetailForMember,
  getPublicClubByToken,
  inviteByUsername,
  leaveClub,
  listMyPendingInvites,
  proposeBook,
  rotatePublicToken,
  startBook,
  transferOwnership,
  withdrawProposal,
} from "../lib/book-clubs";

function isExpected(error: unknown, code: string): boolean {
  return error instanceof Error && error.message.includes(code);
}

async function insertUser(username: string | null) {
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

const volume = {
  id: "gb_1",
  title: "The Three-Body Problem",
  authors: ["Cixin Liu"],
  publishedDate: "2014",
  publisher: "Tor",
  pageCount: 400,
  description: "A science fiction novel.",
  categories: ["Fiction"],
  averageRating: 4.5,
  imageLinks: { thumbnail: "http://example.com/cover.jpg" },
  industryIdentifiers: [{ type: "ISBN_13", identifier: "9780765377067" }],
};

async function main() {
  const owner = await insertUser("clubowner");
  const member = await insertUser("clubmember");
  const stranger = await insertUser("clubstranger");

  // Create club
  const clubId = await createClub(owner.id, { name: "Sci-Fi Club", description: "We read sci-fi" });
  let detail = await getClubDetailForMember(clubId, owner.id);
  if (!detail || detail.myRole !== "owner") throw new Error("owner should be owner");
  if (detail.members.length !== 1) throw new Error("owner should be only member");

  // Invite member
  await inviteByUsername(clubId, owner.id, "clubmember");
  const invites = await listMyPendingInvites(member.id);
  if (invites.length !== 1) throw new Error("member should have pending invite");

  // Accept invite
  await acceptInvite(clubId, member.id);
  detail = (await getClubDetailForMember(clubId, member.id))!;
  if (!detail || detail.members.length !== 2) throw new Error("member count should be 2");

  // Member proposes a book
  const bookId = await proposeBook(clubId, member.id, volume);
  detail = (await getClubDetailForMember(clubId, owner.id))!;
  if (detail.proposedBooks.length !== 1) throw new Error("should have proposed book");
  if (detail.inProgressBook) throw new Error("should not have in-progress book");

  // Owner starts the book
  await startBook(clubId, owner.id, bookId);
  detail = (await getClubDetailForMember(clubId, owner.id))!;
  if (!detail.inProgressBook || detail.inProgressBook.id !== bookId) throw new Error("book should be in progress");
  if (detail.proposedBooks.length !== 0) throw new Error("proposed list empty");

  // Second book proposal + start should fail due to existing in-progress
  const bookId2 = await proposeBook(clubId, member.id, { ...volume, id: "gb_2", title: "Another Book" });
  try {
    await startBook(clubId, owner.id, bookId2);
    throw new Error("second start should fail");
  } catch (e) {
    if (!isExpected(e, "bookAlreadyInProgress")) throw e;
  }
  await withdrawProposal(clubId, owner.id, bookId2);

  // Member comments
  await addComment(clubId, member.id, { bookId, chapterLabel: "Chapter 1", body: "Love it" });
  await addComment(clubId, member.id, { bookId, body: "Great start" });
  detail = (await getClubDetailForMember(clubId, owner.id))!;
  if (detail.comments.length !== 2) throw new Error("should have 2 comments");

  // Stranger cannot comment
  try {
    await addComment(clubId, stranger.id, { bookId, body: "nope" });
    throw new Error("stranger comment should fail");
  } catch (e) {
    if (!isExpected(e, "notMember")) throw e;
  }

  // Public share while book is in progress
  const token = await enablePublicView(clubId, owner.id);
  let publicDetail = await getPublicClubByToken(token);
  if (!publicDetail) throw new Error("public detail should exist");
  if (publicDetail.club.name !== "Sci-Fi Club") throw new Error("public name mismatch");

  await enableExternalCommenting(clubId, owner.id);
  await addExternalComment(token, "Guest", { bookId, body: "Hello from outside" });
  publicDetail = (await getPublicClubByToken(token))!;
  const extComment = publicDetail.comments.find((c) => c.author.kind === "external");
  if (!extComment) throw new Error("external comment missing");

  // Disable public view invalidates old token
  await disablePublicView(clubId, owner.id);
  if (await getPublicClubByToken(token)) throw new Error("disabled token should not work");

  // Rotate token
  const token2 = await enablePublicView(clubId, owner.id);
  const token3 = await rotatePublicToken(clubId, owner.id);
  if (await getPublicClubByToken(token2)) throw new Error("old token after rotate should not work");
  if (!(await getPublicClubByToken(token3))) throw new Error("new token should work");

  // Complete book makes discussion read-only
  await completeBook(clubId, owner.id, bookId);
  detail = (await getClubDetailForMember(clubId, owner.id))!;
  if (!detail.completedBooks.find((b) => b.id === bookId)) throw new Error("book should be completed");
  try {
    await addComment(clubId, member.id, { bookId, body: "after complete" });
    throw new Error("comment after complete should fail");
  } catch (e) {
    if (!isExpected(e, "noDiscussionWindow")) throw e;
  }

  // Leave club (member)
  await leaveClub(clubId, member.id);
  detail = (await getClubDetailForMember(clubId, owner.id))!;
  if (detail.members.length !== 1) throw new Error("member should have left");

  // Owner cannot leave
  try {
    await leaveClub(clubId, owner.id);
    throw new Error("owner leave should fail");
  } catch (e) {
    if (!isExpected(e, "ownerMustTransfer")) throw e;
  }

  // Transfer ownership
  const newOwner = await insertUser("newowner");
  await inviteByUsername(clubId, owner.id, "newowner");
  await acceptInvite(clubId, newOwner.id);
  await transferOwnership(clubId, owner.id, newOwner.id);
  detail = (await getClubDetailForMember(clubId, newOwner.id))!;
  if (detail.club.ownerId !== newOwner.id) throw new Error("ownership transfer failed");

  // Cleanup
  await deleteClub(clubId, newOwner.id);
  try {
    await getClubDetailForMember(clubId, newOwner.id);
    throw new Error("deleted club should not be found");
  } catch (e) {
    if (!isExpected(e, "notFound")) throw e;
  }

  console.log("book clubs smoke ok");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
