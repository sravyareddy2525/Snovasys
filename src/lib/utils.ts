import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatBytes(bytesInput: number | string): string {
  const bytes = typeof bytesInput === "string" ? Number(bytesInput) : bytesInput;
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function formatUtcTimestamp(input: string | Date): string {
  const date = typeof input === "string" ? new Date(input) : input;
  return date.toISOString().replace("T", " ").slice(0, 19) + " UTC";
}
