'use client';

import { Fragment, type ReactNode } from 'react';

function labelOf(key: string) {
  return key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function updateAt(value: any, path: (string | number)[], next: any): any {
  if (!path.length) return next;
  const [head, ...tail] = path;
  if (Array.isArray(value)) return value.map((item, index) => index === head ? updateAt(item, tail, next) : item);
  return { ...value, [head]: updateAt(value?.[head], tail, next) };
}

export default function JsonTextEditor({ value, onChange }: { value: Record<string, any>; onChange: (value: Record<string, any>) => void }) {
  function render(item: any, path: (string | number)[], name: string): ReactNode {
    if (typeof item === 'string') return <label className="analysis-edit-field" key={path.join('.')}><span>{labelOf(name)}</span><textarea rows={Math.min(6, Math.max(2, Math.ceil(item.length / 100)))} value={item} onChange={(event) => onChange(updateAt(value, path, event.target.value))} /></label>;
    if (Array.isArray(item)) {
      if (item.every((entry) => typeof entry === 'string')) return <label className="analysis-edit-field" key={path.join('.')}><span>{labelOf(name)} <small>one item per line</small></span><textarea rows={Math.min(8, Math.max(3, item.length))} value={item.join('\n')} onChange={(event) => onChange(updateAt(value, path, event.target.value.split('\n')))} /></label>;
      return <fieldset className="analysis-edit-group" key={path.join('.')}><legend>{labelOf(name)}</legend>{item.map((entry, index) => <Fragment key={index}>{render(entry, [...path, index], `Item ${index + 1}`)}</Fragment>)}</fieldset>;
    }
    if (item && typeof item === 'object') return <fieldset className="analysis-edit-group" key={path.join('.')}><legend>{labelOf(name)}</legend>{Object.entries(item).map(([key, child]) => render(child, [...path, key], key))}</fieldset>;
    return null;
  }

  return <div className="analysis-json-editor">{Object.entries(value).map(([key, item]) => render(item, [key], key))}</div>;
}
