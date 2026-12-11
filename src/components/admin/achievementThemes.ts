/** Tema showcase per lencana: latar hero, pola dekorasi, warna aksen, dan cahaya di belakang lencana. */
export type ShowcasePattern = "rays" | "contours" | "checker" | "globe" | "sunrise" | "confetti" | "holo" | "rosette";
export type ShowcaseTheme = {
  bg: string;          // CSS background hero
  pattern: ShowcasePattern;
  accent: string;      // warna aksen (garis atas, progres, chip)
  glow: string;        // warna cahaya di belakang lencana
  ink: "light" | "dark"; // warna teks di atas hero
  tagline: string;     // kalimat pendek khas lencana
};

export const SHOWCASE: Record<string, ShowcaseTheme> = {
  juara: { bg: "linear-gradient(160deg,#2f427a 0%,#22305a 55%,#141f45 100%)", pattern: "rays", accent: "#f5b83a", glow: "rgba(245,184,58,.55)", ink: "light", tagline: "Berdiri di puncak podium" },
  hattrick: { bg: "linear-gradient(170deg,#e8833a 0%,#f1b93f 100%)", pattern: "sunrise", accent: "#1f2a44", glow: "rgba(255,240,200,.75)", ink: "dark", tagline: "Tiga kemenangan tanpa jeda" },
  podium: { bg: "linear-gradient(180deg,#e9703a 0%,#f6a94a 60%,#ffd98a 100%)", pattern: "confetti", accent: "#8f3426", glow: "rgba(255,231,168,.8)", ink: "dark", tagline: "Selalu ada di tiga besar" },
  konsisten: { bg: "linear-gradient(180deg,#6fbfdc 0%,#dff2ee 100%)", pattern: "checker", accent: "#c2307a", glow: "rgba(255,255,255,.8)", ink: "dark", tagline: "Setiap lintasan, sampai garis finis" },
  aktif: { bg: "linear-gradient(180deg,#fdfbf3 0%,#f3ead2 100%)", pattern: "contours", accent: "#c2307a", glow: "rgba(246,216,115,.7)", ink: "dark", tagline: "Peta, kompas, dan jam terbang" },
  debut: { bg: "linear-gradient(180deg,#d3e8e4 0%,#f7f0dd 100%)", pattern: "sunrise", accent: "#e8833a", glow: "rgba(241,185,63,.6)", ink: "dark", tagline: "Langkah pertama di peta Jakarta" },
  duta: { bg: "linear-gradient(180deg,#6fc0e6 0%,#bfe3f2 70%,#d3e8e4 100%)", pattern: "rays", accent: "#e8833a", glow: "rgba(255,255,255,.75)", ink: "dark", tagline: "Membawa nama DKI Jakarta" },
  "podium-delegasi": { bg: "linear-gradient(160deg,#c2503a 0%,#8f3426 100%)", pattern: "rosette", accent: "#f1b93f", glow: "rgba(241,185,63,.55)", ink: "light", tagline: "Podium untuk Jakarta" },
  iof: { bg: "linear-gradient(160deg,#2e3a8c 0%,#1f2a44 100%)", pattern: "globe", accent: "#86c1c8", glow: "rgba(134,193,200,.55)", ink: "light", tagline: "Terdaftar di panggung dunia" },
  legenda: { bg: "radial-gradient(120% 90% at 50% 0%,#2b3f86 0%,#1a1446 55%,#0b0a24 100%)", pattern: "holo", accent: "#b18cff", glow: "rgba(177,140,255,.65)", ink: "light", tagline: "Puncak perjalanan orienteer Jakarta" },
};

export const themeOf = (key: string): ShowcaseTheme => SHOWCASE[key] ?? SHOWCASE.juara;
