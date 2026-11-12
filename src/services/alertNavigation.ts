// Only announcements of an open evacuation center or available space get a route action.
export function canNavigateEvacuationAlert(data: {
  title?: unknown; message?: unknown; description?: unknown; category?: unknown; alertType?: unknown;
}) {
  const text = [data.title, data.message, data.description].filter(value => typeof value === 'string').join(' ').toLowerCase();
  const category = `${data.category ?? ''} ${data.alertType ?? ''}`.toLowerCase();
  const center = /\b(?:evacuation|evac)\s+(?:cent(?:er|re)|site|shelter)s?\b|\bevacuation facility\b/.test(text);
  if (!center) return false;
  // Negative announcements must never invite residents to navigate to a closed/full center.
  if (/\b(?:closed|closing|full|at capacity|unavailable)\b|\b(?:no|without)\s+(?:available\s+)?(?:space|slots?|capacity|vacanc(?:y|ies))\b|\b(?:not|no longer)\s+(?:yet\s+)?(?:open|available|accepting)\b|\bwala(?:ng)?\s+(?:bakante|espasyo)\b|\bsarado\b/.test(text)) return false;
  return /\b(?:now open|is open|are open|has opened|have opened|opened|opening|opens|bukas na|binuksan)\b|\b(?:available|vacant|remaining)\s+(?:spaces?|slots?|beds?|capacity)\b|\b(?:space|slots?|beds?|capacity)\s+(?:is |are |now )?available\b|\b(?:accepting|welcoming)\s+(?:evacuees|residents|families)\b|\bmay\s+(?:bakante|espasyo)\b/.test(text)
    || /\b(?:evacuation center opening|evacuation center availability)\b/.test(category);
}
