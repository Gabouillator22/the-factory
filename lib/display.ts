export function displayTitle(entity: { title?: string | null; hookText?: string | null; id: string }): string {
  return entity.title?.trim() || entity.hookText?.trim() || `Sans titre (${entity.id.slice(0, 8)})`;
}
export function displaySummary(text?: string | null, maxLen = 160): string {
  if (!text?.trim()) return 'Pas de résumé disponible.';
  return text.length > maxLen ? `${text.slice(0, maxLen - 1)}…` : text;
}
export function displayCreator(competitor?: { name?: string | null } | null): string {
  return competitor?.name?.trim() || 'Créateur inconnu';
}
