/**
 * Palet warna Mulazamahku — Regal Heritage Navy, Ocean Sapphire, Antique/Champagne Gold & Soft Vanilla
 * Berdasarkan 4 referensi palet Pinterest:
 *   1. Noguchi Blue Palette : Deep Navy #0C2948 · Slate Ocean #325675 · Antique Gold #CDA04F · Soft Steel #7793AB
 *   2. Glowup Sapphire      : Sapphire #3C507D · Royal Blue #112250 · Quicksand #E0C58F · Swan Wing #F5F0E9 · Shellstone #D9CBC2
 *   3. Regal Heritage       : Midnight Navy · Royal Gold · Ivory Stone
 *   4. Navy & Gold Classic  : Navy Blue #0D1B2A · Ocean Blue #1B365D · Antique Gold #C99A47 · Champagne Gold #E6C17A · Ivory #F5EBDD
 */

const light = {
  text: "#0D1B2A",              // Navy Blue pekat & tajam
  tint: "#0C2948",              // Deep Navy

  background: "#FCFBF7",        // Soft Vanilla White (selaras Swan Wing #F5F0E9, bukan krem kecoklatan)
  foreground: "#0D1B2A",        // Navy Blue (#0D1B2A)

  card: "#FFFFFF",              // Kartu putih bersih
  cardForeground: "#0D1B2A",

  primary: "#0C2948",           // Deep Navy (#0C2948)
  primaryForeground: "#FFFFFF",

  secondary: "#325675",         // Slate Ocean Blue (#325675)
  secondaryForeground: "#FFFFFF",

  gold: "#C99A47",              // Antique / Royal Gold (#C99A47 / #CDA04F)
  goldLight: "#F8F0DC",         // Soft Champagne-Vanilla (#F5EBDD diperhalus)
  goldForeground: "#6B4C14",    // Emas tua tajam di atas goldLight

  muted: "#F3F0E8",             // Swan Wing lembut (#F5F0E9)
  mutedForeground: "#51657A",   // Slate-steel nyaman dibaca (kontras > 5.8:1)

  accent: "#E8E2D5",            // Ivory Stone / Shellstone halus
  accentForeground: "#0D1B2A",

  destructive: "#B95D56",
  destructiveForeground: "#FFFFFF",

  border: "#E6E1D6",            // Hairline Ivory Stone halus
  input: "#E6E1D6",

  surface: "#F7F4EC",           // Swan Wing / Vanilla Ivory (#F5F0E9)
  highlight: "#ECF1F6",         // Kabut tipis Soft Steel Blue (#7793AB)

  // Gradasi header: Navy Blue (#0D1B2A) → Ocean Blue (#1B365D)
  header: "#0D1B2A",
  headerAlt: "#1B365D",
  // Warna teks/ikon aksen di atas latar terang
  accentText: "#1B365D",        // Ocean Blue (#1B365D)
};

// Mode Gelap — Midnight Navy & Champagne Gold dengan keterbacaan tinggi (WCAG AA/AAA)
const dark: typeof light = {
  text: "#F5F0E9",              // Swan Wing Ivory (#F5F0E9) — lembut & kontras > 13:1
  tint: "#E6C17A",              // Champagne Gold (#E6C17A) untuk tab aktif

  background: "#091420",        // Deep Midnight Navy (turunan #0D1B2A)
  foreground: "#F5F0E9",        // Swan Wing Ivory (#F5F0E9)

  card: "#112236",              // Midnight-Ocean Navy card (terpisah jelas dari latar)
  cardForeground: "#F5F0E9",

  primary: "#325675",           // Slate Ocean Blue (#325675 — kontras putih > 7.4:1)
  primaryForeground: "#FFFFFF",

  secondary: "#3C507D",         // Sapphire (#3C507D)
  secondaryForeground: "#FFFFFF",

  gold: "#E6C17A",              // Champagne Gold (#E6C17A / Quicksand #E0C58F)
  goldLight: "#2A251A",         // Latar chip emas gelap hangat
  goldForeground: "#F5EBDD",    // Ivory (#F5EBDD)

  muted: "#182D45",             // Ocean Blue muted
  mutedForeground: "#B9C9D8",   // Soft Steel Blue terang (kontras > 8.4:1 di atas card)

  accent: "#213A57",
  accentForeground: "#F5F0E9",

  destructive: "#E8938C",
  destructiveForeground: "#FFFFFF",

  border: "#233C5A",            // Pemisah kartu Ocean Blue jelas
  input: "#2A4668",

  surface: "#0D1B2A",           // Navy Blue (#0D1B2A)
  highlight: "#19304B",         // Ocean Blue (#1B365D diperhalus)

  // Gradasi header: Navy Blue (#0D1B2A) → Ocean Blue (#1B365D)
  header: "#0D1B2A",
  headerAlt: "#1B365D",
  // Warna teks/ikon aksen di atas latar gelap (turunan terang #7793AB)
  accentText: "#AAC4DC",
};

const colors = {
  light,
  dark,
  radius: 16,
};

export default colors;
