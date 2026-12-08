import { z } from "zod";

export type FormState<T> = {
  error?: string;
  fieldErrors?: Partial<Record<keyof T, string>>;
} | undefined;

/** Parse FormData dengan skema zod; kembalikan data atau state error per field. */
export function parseForm<S extends z.ZodType>(
  schema: S,
  formData: FormData,
): { data: z.output<S>; state?: undefined } | { data?: undefined; state: FormState<z.output<S>> } {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (parsed.success) return { data: parsed.data };

  const fieldErrors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0] ?? "");
    if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  const names = Object.keys(fieldErrors);
  return {
    state: {
      error: `Periksa kembali isian: ${names.join(", ")}.`,
      fieldErrors: fieldErrors as Partial<Record<keyof z.output<S>, string>>,
    },
  };
}

/** Teks opsional: string kosong menjadi null. */
export const optionalText = (max = 500) =>
  z.preprocess(
    // Field yang tidak dirender (mis. catatan bayar di event gratis) tidak ikut terkirim → dianggap kosong.
    (v) => (v == null || (typeof v === "string" && v.trim() === "") ? null : v),
    z.string().trim().max(max).nullable(),
  );

/** URL opsional: string kosong menjadi null. */
export const optionalUrl = () =>
  z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? null : v),
    z.string().trim().url("URL tidak valid.").nullable(),
  );

export const checkbox = () =>
  z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());

export const isUniqueViolation = (code?: string) => code === "23505";
