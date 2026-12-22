import { z } from "zod";
import { BLOCKS, SLUG } from "./rules.js";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function realDate(value) {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export const guideSchema = z.strictObject({
  title: z
    .string({ error: "skal være en tekst" })
    .trim()
    .min(1, { error: "må ikke være tom" })
    .max(80, { error: "må højst være 80 tegn" }),
  description: z
    .string({ error: "skal være en tekst" })
    .trim()
    .min(1, { error: "må ikke være tom" })
    .max(160, { error: "må højst være 160 tegn (den bruges i Google)" }),
  order: z.int({ error: "skal være et helt tal, f.eks. 1" }).min(1, { error: "skal være 1 eller mere" }),
  updated: z
    .string({ error: "skal være en dato som 2026-12-22" })
    .regex(DATE, { error: "skal være en dato som 2026-12-22" })
    .refine(realDate, { error: "er ikke en rigtig dato" }),
  tags: z
    .array(z.string().regex(SLUG, { error: "et tag må kun have små bogstaver, tal og bindestreg" }), {
      error: "skal være en liste, f.eks. [plugins, modrinth]",
    })
    .max(8, { error: "højst 8 tags" })
    .optional(),
});

export const categorySchema = z.strictObject({
  title: z
    .string({ error: "skal være en tekst" })
    .trim()
    .min(1, { error: "må ikke være tom" })
    .max(40, { error: "må højst være 40 tegn" }),
  description: z
    .string({ error: "skal være en tekst" })
    .trim()
    .max(160, { error: "må højst være 160 tegn" })
    .optional(),
  order: z.int({ error: "skal være et helt tal, f.eks. 1" }).min(1, { error: "skal være 1 eller mere" }),
  block: z.enum(BLOCKS, { error: `skal være en af: ${BLOCKS.join(", ")}` }),
});

// Zod's issues as one Danish line each.
export function describeIssues(error, data = {}) {
  return error.issues.map((issue) => {
    if (issue.code === "unrecognized_keys") {
      return `Ukendt felt ${issue.keys.map((k) => `\`${k}\``).join(", ")}`;
    }
    const field = issue.path.length ? `\`${issue.path.join(".")}\`` : "Feltet";
    if (issue.path.length === 1 && !Object.hasOwn(data ?? {}, issue.path[0])) {
      return `Mangler feltet ${field}`;
    }
    return `${field} ${issue.message}`;
  });
}
