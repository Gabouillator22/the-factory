export const platforms = ['instagram', 'linkedin', 'youtube', 'x', 'tiktok', 'email'] as const;
export const formats = ['caviar', 'yapping', 'broll_tofu', 'carousel_designed', 'carousel_thread', 'tweet', 'x_thread', 'youtube_long', 'short', 'newsletter', 'linkedin_post'] as const;
export const statuses = ['idea', 'writing', 'scripted', 'script_approved', 'ready_to_shoot', 'shot', 'ready_to_edit', 'editing', 'ready_to_post', 'posted'] as const;
export type PlatformValue = typeof platforms[number];
export type FormatValue = typeof formats[number];

export const piecePlatformFormat: Record<string, string[]> = {
  instagram: ['caviar', 'yapping', 'broll_tofu', 'carousel_designed', 'short'],
  youtube: ['youtube_long', 'short'],
  x: ['tweet', 'x_thread'],
  linkedin: ['linkedin_post', 'carousel_thread'],
  tiktok: ['short', 'yapping', 'caviar'],
  email: ['newsletter'],
};

export function parsePlatforms(value: unknown): PlatformValue[] {
  const values = Array.isArray(value) ? value : [value];
  if (values.length !== 1 || !values.every((item) => typeof item === 'string' && platforms.includes(item as PlatformValue))) {
    throw new Error('A content piece must belong to exactly one valid platform');
  }
  return values as PlatformValue[];
}

export function parseFormat(value: unknown): FormatValue {
  if (typeof value !== 'string' || !formats.includes(value as FormatValue)) throw new Error('Invalid content format');
  return value as FormatValue;
}

export function assertCompatibleFormat(platform: string, format: string) {
  if (piecePlatformFormat[platform] && !piecePlatformFormat[platform].includes(format)) throw new Error(`${format} is not available for ${platform}`);
}
