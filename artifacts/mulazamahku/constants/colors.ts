/**
 * Palet warna Mulazamahku — terinspirasi langsung dari warna logo asli:
 *   • Biru Safir Klasik Logo : #00518A (diperhalus agar lembut & tidak generic AI)
 *   • Abu-abu Halus Lingkaran: #E6E6E6 (nuansa mist tenang pada border/surface)
 *   • Putih Bersih           : #FFFFFF
 *   • Aksen Champagne Emas   : #BFA15F (redup & elegan ala editorial Pinterest)
 */

const light = {
  text: "#172534",
  tint: "#16466E",

  background: "#F3F5F7",        // mist abu-abu lembut senada lingkaran dalam logo (#E6E6E6)
  foreground: "#172534",

  card: "#FFFFFF",
  cardForeground: "#172534",

  primary: "#16466E",           // biru safir logo yang diperhalus — dekat dengan navy sebelumnya
  primaryForeground: "#FFFFFF",

  secondary: "#2B6491",         // biru slate lembut untuk gradasi yang harmonis
  secondaryForeground: "#FFFFFF",

  gold: "#BFA15F",              // champagne antique gold (tidak mencolok)
  goldLight: "#F3EAD6",         // krem emas lembut untuk chip/badge
  goldForeground: "#4D3B12",    // teks kontras di atas krem emas

  muted: "#E6E8EC",             // senada langsung dengan ring abu-abu logo (#E6E6E6)
  mutedForeground: "#687788",   // slate blue-gray nyaman dibaca

  accent: "#C4CED7",
  accentForeground: "#172534",

  destructive: "#B8504A",       // terracotta rose lembut
  destructiveForeground: "#FFFFFF",

  border: "#D8E0E7",            // hairline abu-abu halus senada logo
  input: "#D8E0E7",

  surface: "#F8F9FB",
  highlight: "#EAF0F5",         // biru kabut tipis untuk hover/aksen lembut

  // Warna header (area biru logo bergradasi lembut)
  header: "#133C5E",
  headerAlt: "#255B85",
  // Warna teks/ikon aksen di atas background terang
  accentText: "#16466E",
};

const dark: typeof light = {
  text: "#E8EEF3",
  tint: "#8AB9DE",

  background: "#0E1924",        // midnight sapphire tenang
  foreground: "#E8EEF3",

  card: "#162636",
  cardForeground: "#E8EEF3",

  primary: "#2F6B9B",           // biru logo lembut agar tetap terbaca & hangat di malam hari
  primaryForeground: "#FFFFFF",

  secondary: "#23537A",
  secondaryForeground: "#FFFFFF",

  gold: "#D4B776",              // champagne emas lembut
  goldLight: "#352D1B",
  goldForeground: "#F3E6C4",

  muted: "#1D2F40",
  mutedForeground: "#8FA0B0",

  accent: "#293F53",
  accentForeground: "#E8EEF3",

  destructive: "#D97770",
  destructiveForeground: "#FFFFFF",

  border: "#24384B",
  input: "#24384B",

  surface: "#12202E",
  highlight: "#1A2F42",

  header: "#0D1F30",
  headerAlt: "#1A3B58",
  accentText: "#8AB9DE",
};

const colors = {
  light,
  dark,
  radius: 14,
};

export default colors;
