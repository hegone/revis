import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Merges conditional class names and resolves Tailwind conflicts deterministically.
 */
export function cn(...classValues: ClassValue[]) {
  return twMerge(clsx(classValues));
}
