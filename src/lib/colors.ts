/** Bright accent palette (Keka-style colour), in a fixed order so pages look consistent. */
export const ACCENTS = [
  { key: "orange", fg: "#F26B1D", bg: "#FFEEE2" },
  { key: "teal", fg: "#0D9488", bg: "#DFF5F2" },
  { key: "violet", fg: "#7B4FD6", bg: "#F0EAFD" },
  { key: "pink", fg: "#DB2777", bg: "#FDE7F1" },
  { key: "sky", fg: "#1D74D0", bg: "#E4F0FD" },
  { key: "green", fg: "#1E8E4E", bg: "#E4F6EA" },
  { key: "amber", fg: "#D99100", bg: "#FFF4D6" },
  { key: "brand", fg: "#A56312", bg: "#FBF0DF" },
] as const;
export type Accent = (typeof ACCENTS)[number];

export const accent = (i: number): Accent => ACCENTS[((i % ACCENTS.length) + ACCENTS.length) % ACCENTS.length];
/** A stable accent for a string (an id or a name). */
export const accentFor = (seed: string) => accent(seed.split("").reduce((a, c) => a + c.charCodeAt(0), 0));
