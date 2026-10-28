export const platforms = ['instagram', 'linkedin', 'youtube', 'x', 'tiktok', 'email'] as const;
export const statuses = ['idea', 'idea_validated', 'writing', 'scripted', 'script_approved', 'ready_to_shoot', 'shot', 'ready_to_edit', 'editing', 'ready_to_post', 'posted'] as const;
export type PlatformValue = typeof platforms[number];

export function parsePlatforms(value: unknown): PlatformValue[] {
  const values = Array.isArray(value) ? value : [value];
  if (values.length !== 1 || !values.every((item) => typeof item === 'string' && platforms.includes(item as PlatformValue))) {
    throw new Error('A content piece must belong to exactly one valid platform');
  }
  return values as PlatformValue[];
}

// Formats are rows in content_formats now (Settings > Production goals), so this only checks the shape.
// Whether the format exists for the platform is checked by assertCompatibleFormat in lib/formats.ts.
export function parseFormat(value: unknown): string {
  if (typeof value !== 'string' || !/^[a-z0-9_]{1,40}$/.test(value)) throw new Error('Invalid content format');
  return value;
}

export { assertCompatibleFormat } from './formats';
