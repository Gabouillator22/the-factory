// Pure helpers (safe for client components). A format's "kind" decides which writing agent handles it.
export const FORMAT_KINDS = [
  { id: 'reel', label: 'Short video script (reel, talking head, B-roll)' },
  { id: 'carousel', label: 'Carousel' },
  { id: 'post', label: 'Single post' },
  { id: 'thread', label: 'Thread' },
  { id: 'longform', label: 'Long-form video' },
  { id: 'newsletter', label: 'Newsletter' },
] as const;
export type FormatKind = typeof FORMAT_KINDS[number]['id'];

export function agentForKind(kind: string, platform: string): string {
  if (kind === 'carousel') return 'instagram-carousel-writer';
  if (kind === 'thread') return 'x-thread-writer';
  if (kind === 'longform') return 'youtube-long-form-writer';
  if (kind === 'post' || kind === 'newsletter') return platform === 'x' ? 'x-post-writer' : 'linkedin-post-writer';
  return platform === 'tiktok' ? 'tiktok-short-writer' : 'instagram-reel-writer';
}
