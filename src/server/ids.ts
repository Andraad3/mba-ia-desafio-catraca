import { randomInt } from "node:crypto";

const ID_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

export function randomString(alphabet: string, length: number): string {
  return Array.from({ length }, () => alphabet[randomInt(alphabet.length)]).join("");
}

export function newId(prefix: "usr" | "evt" | "tkt"): string {
  return `${prefix}_${randomString(ID_ALPHABET, 12)}`;
}
