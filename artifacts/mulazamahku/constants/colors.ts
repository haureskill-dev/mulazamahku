/**
 * Palet warna Mulazamahku — kombinasi Pinterest Editorial + warna logo asli:
 *   • Warm Linen Cream       : #F7F4EE (latar hangat, tenang, & elegan)
 *   • Crisp White Card       : #FFFFFF (kontras bersih & airy)
 *   • Logo Sapphire Blue     : #0F4C7A (berakar dari #00518A logo asli)
 *   • Dove-Gray Hairline     : #E5DFD5 / #EEF2F5 (senada ring abu-abu #E6E6E6 logo)
 *   • Muted Champagne Sand   : #BFA065 (aksen hangat ala board Pinterest)
 *   • Warm Charcoal-Navy Ink : #202A36 (lebih lembut daripada hitam pekat)
 */

const light = {
  text: "#202A36",
  tint: "#0F4C7A",

  background: "#F7F4EE",        // warm linen cream ala Pinterest
  foreground: "#202A36",

  card: "#FFFFFF",
  cardForeground: "#202A36",

  primary: "#0F4C7A",           // sapphire logo asli yang diperhalus
  primaryForeground: "#FFFFFF",

  secondary: "#326E9B",         // coastal denim blue yang lembut
  secondaryForeground: "#FFFFFF",

  gold: "#BFA065",              // muted champagne sand
  goldLight: "#F4ECDB",         // butter-cream lembut untuk chip/badge
  goldForeground: "#59461E",

  muted: "#EBE7DF",             // warm parchment-gray
  mutedForeground: "#746F68",   // warm taupe-slate lembut & nyaman dibaca

  accent: "#DDD5C7",            // warm sandstone
  accentForeground: "#202A36",

  destructive: "#B95D56",       // soft dusty terracotta
  destructiveForeground: "#FFFFFF",

  border: "#E5DFD5",            // hairline linen halus
  input: "#E5DFD5",

  surface: "#FAF8F4",           // soft alabaster
  highlight: "#EEF2F5",         // dove-blue mist senada ring abu-abu logo (#E6E6E6)

  // Warna header (sapphire bergradasi lembut)
  header: "#0F4C7A",
  headerAlt: "#25628E",
  // Warna teks/ikon aksen di atas background terang
  accentText: "#164B73",
};

const dark: typeof light = {
  text: "#EFECE6",
  tint: "#98C1DE",

  background: "#121820",        // warm charcoal-sapphire
  foreground: "#EFECE6",

  card: "#1D2733",
  cardForeground: "#EFECE6",

  primary: "#3A76A3",           // denim sapphire lembut
  primaryForeground: "#FFFFFF",

  secondary: "#28597F",
  secondaryForeground: "#FFFFFF",

  gold: "#D5BA82",              // warm champagne sand
  goldLight: "#373022",
  goldForeground: "#F2E5C7",

  muted: "#252E39",
  mutedForeground: "#99A1AA",

  accent: "#343F4C",
  accentForeground: "#EFECE6",

  destructive: "#D9817A",
  destructiveForeground: "#FFFFFF",

  border: "#2C3744",
  input: "#2C3744",

  surface: "#171F29",
  highlight: "#22303F",

  header: "#122638",
  headerAlt: "#1F3E58",
  accentText: "#98C1DE",
};

const colors = {
  light,
  dark,
  radius: 16,
};

export default colors;
