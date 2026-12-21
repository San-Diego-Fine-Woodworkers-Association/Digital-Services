import { twMerge } from "tailwind-merge";

/** Join class names, dropping falsy ones; later Tailwind classes win. */
export function cn(...classes: (string | false | null | undefined)[]) {
	return twMerge(classes.filter(Boolean).join(" "));
}
