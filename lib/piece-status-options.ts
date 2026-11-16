export const CONTENT_CREATION_STATUS_VALUES = [
  'idea',
  'idea_validated',
  'writing',
  'scripted',
  'ready_to_shoot',
  'shot',
  'ready_to_edit',
  'editing',
] as const;

export const CONTENT_CREATION_STATUS_META: Record<string, { label: string; color: string }> = {
  idea: { label: 'Idea', color: '#D9B33C' },
  idea_validated: { label: 'Idea validated', color: '#B7C23C' },
  writing: { label: 'Writing', color: '#D9A23C' },
  scripted: { label: 'Scripted', color: '#D9A23C' },
  ready_to_shoot: { label: 'Ready to shoot', color: '#55A980' },
  shot: { label: 'Shot', color: '#3F9E9A' },
  ready_to_edit: { label: 'Ready to edit', color: '#A77AC4' },
  editing: { label: 'Editing', color: '#D2769D' },
};

export const CONTENT_CREATION_STATUS_OPTIONS = CONTENT_CREATION_STATUS_VALUES.map((value) => ({
  value,
  ...CONTENT_CREATION_STATUS_META[value],
}));
