export const SCRIPT_FONT_OPTIONS = [
  { value: "monotype", label: "Monotype Corsiva", family: '"Monotype Corsiva","URW Chancery L","Apple Chancery","Segoe Script",cursive' },
  { value: "great_vibes", label: "Great Vibes", family: '"Great Vibes","Monotype Corsiva",cursive' },
  { value: "allura", label: "Allura", family: '"Allura","Monotype Corsiva",cursive' },
  { value: "alex_brush", label: "Alex Brush", family: '"Alex Brush","Monotype Corsiva",cursive' },
  { value: "parisienne", label: "Parisienne", family: '"Parisienne","Monotype Corsiva",cursive' },
  { value: "sacramento", label: "Sacramento", family: '"Sacramento","Monotype Corsiva",cursive' },
  { value: "pinyon", label: "Pinyon Script", family: '"Pinyon Script","Monotype Corsiva",cursive' },
  { value: "tangerine", label: "Tangerine", family: '"Tangerine","Monotype Corsiva",cursive' },
  { value: "dancing", label: "Dancing Script", family: '"Dancing Script","Monotype Corsiva",cursive' },
  { value: "satisfy", label: "Satisfy", family: '"Satisfy","Monotype Corsiva",cursive' },
  { value: "yellowtail", label: "Yellowtail", family: '"Yellowtail","Monotype Corsiva",cursive' },
  { value: "marck", label: "Marck Script", family: '"Marck Script","Monotype Corsiva",cursive' },
  { value: "kaushan", label: "Kaushan Script", family: '"Kaushan Script","Monotype Corsiva",cursive' },
  { value: "caveat", label: "Caveat", family: '"Caveat","Segoe Print",cursive' },
  { value: "pacifico", label: "Pacifico", family: '"Pacifico","Monotype Corsiva",cursive' },
];

export function getScriptFontFamily(value = "monotype") {
  return SCRIPT_FONT_OPTIONS.find((item) => item.value === value)?.family || SCRIPT_FONT_OPTIONS[0].family;
}

export const GOOGLE_SCRIPT_FONT_IMPORT =
  "@import url('https://fonts.googleapis.com/css2?family=Alex+Brush&family=Allura&family=Caveat:wght@400;500&family=Dancing+Script:wght@400;500&family=Great+Vibes&family=Kaushan+Script&family=Marck+Script&family=Pacifico&family=Parisienne&family=Pinyon+Script&family=Sacramento&family=Satisfy&family=Tangerine:wght@400;700&family=Yellowtail&display=swap');";
