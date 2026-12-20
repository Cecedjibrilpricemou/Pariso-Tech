/** Découpe un texte saisi dans le back office en paragraphes (lignes vides). */
export function paragraphs(text: string | null | undefined): string[] {
  return (text ?? '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** Texte court pour une balise description (≈ 155 caractères). */
export function summary(text: string | null | undefined, max = 155): string {
  const clean = (text ?? '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ') // images Markdown
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1') // liens : on garde le texte
    .replace(/[#*_>`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, clean.lastIndexOf(' ', max - 1)).trim()}…`;
}
