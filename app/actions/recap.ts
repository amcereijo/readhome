"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { requireAppUser } from "@/lib/auth";
import { listBooksFinishedInYear } from "@/lib/statistics";
import {
  disablePublicRecap,
  mintPublicRecapToken,
  rotatePublicRecapToken,
} from "@/lib/users";

async function buildRecapUrl(token: string, year: number): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  const path = `/share/recap/${token}/${year}`;
  return host ? `${proto}://${host}${path}` : path;
}

export async function getMyRecapForYearAction(
  year: number,
): Promise<{ owner: { id: string; username: string }; books: import("@/lib/types").BookRecord[] }> {
  const user = await requireAppUser();
  const books = await listBooksFinishedInYear(user.id, year);
  return { owner: { id: user.id, username: user.username }, books };
}

export async function mintRecapTokenAction(year: number): Promise<{ url: string }> {
  const user = await requireAppUser();
  const token = await mintPublicRecapToken(user.id);
  const url = await buildRecapUrl(token, year);
  revalidatePath("/stats");
  return { url };
}

export async function rotateRecapTokenAction(year: number): Promise<{ url: string }> {
  const user = await requireAppUser();
  const token = await rotatePublicRecapToken(user.id);
  const url = await buildRecapUrl(token, year);
  revalidatePath("/stats");
  return { url };
}

export async function disableRecapAction(): Promise<void> {
  const user = await requireAppUser();
  await disablePublicRecap(user.id);
  revalidatePath("/stats");
}
