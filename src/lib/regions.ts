export const REGIONS = [
  "Jakarta Pusat", "Jakarta Utara", "Jakarta Barat", "Jakarta Selatan", "Jakarta Timur", "Kepulauan Seribu",
] as const;
export type Region = (typeof REGIONS)[number];
