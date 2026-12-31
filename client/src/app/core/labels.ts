/** Turns API keys like `weight-loss` into words, and holds the fixed option lists. */

const SPECIAL: Record<string, string> = {
  hiit: 'HIIT',
};

export function label(value: string | null | undefined): string {
  if (!value) return '';
  if (SPECIAL[value]) return SPECIAL[value];
  const text = value.replace(/-/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const GOALS = ['lose-weight', 'build-muscle', 'get-stronger', 'improve-endurance', 'stay-healthy'];
export const LEVELS = ['beginner', 'intermediate', 'advanced'];
/** How hard a level is, 1 to 3: drawn as bars on cards and as plates on the bar. */
export const effort = (level: string | undefined): number => LEVELS.indexOf(level ?? '') + 1 || 1;
export const DIETS = ['vegetarian', 'vegan', 'halal', 'keto', 'high-protein'];
export const PROGRAM_CATEGORIES = ['strength', 'weight-loss', 'muscle-gain', 'endurance', 'flexibility', 'hiit', 'beginner'];
export const SPECIALTIES = ['strength', 'weight-loss', 'bodybuilding', 'cardio', 'yoga', 'crossfit', 'boxing', 'nutrition', 'rehabilitation', 'calisthenics'];
export const POST_CATEGORIES = ['training', 'nutrition', 'recovery', 'mindset', 'news'];
export const GALLERY_CATEGORIES = ['facility', 'equipment', 'classes', 'events', 'transformations'];

export function money(amount: number | null | undefined, currency = 'PKR'): string {
  if (!amount) return 'Free';
  return `${currency} ${Math.round(amount).toLocaleString('en-US')}`;
}

/** Splits plain text into paragraphs at its empty lines. */
export function paragraphs(text: string | null | undefined): string[] {
  return (text || '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export function initials(name: string | null | undefined): string {
  return (name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}

export function timeAgo(date: string | Date | null | undefined): string {
  if (!date) return '';
  const seconds = Math.round((Date.now() - new Date(date).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const units: [number, string][] = [
    [60, 'minute'],
    [24, 'hour'],
    [7, 'day'],
    [4.35, 'week'],
    [12, 'month'],
    [Infinity, 'year'],
  ];
  let value = seconds / 60;
  for (const [size, name] of units) {
    if (value < size) {
      const n = Math.floor(value);
      return `${n} ${name}${n === 1 ? '' : 's'} ago`;
    }
    value /= size;
  }
  return '';
}
