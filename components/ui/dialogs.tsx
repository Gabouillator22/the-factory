"use client";
import { useEffect, useState, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";

// The app's own prompt/confirm dialogs. Never use window.prompt / window.confirm (browser UI).
export function PromptDialog({ open, title, label, initial = "", confirmLabel = "Save", placeholder, onConfirm, onClose }: { open: boolean; title: string; label?: string; initial?: string; confirmLabel?: string; placeholder?: string; onConfirm: (value: string) => void; onClose: () => void }) {
  const [value, setValue] = useState(initial);
  useEffect(() => { if (open) setValue(initial); }, [open, initial]);
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="ui-dialog-overlay" />
        <Dialog.Content className="ui-dialog" aria-describedby={undefined}>
          <Dialog.Title>{title}</Dialog.Title>
          <form onSubmit={(e) => { e.preventDefault(); if (value.trim()) { onConfirm(value.trim()); onClose(); } }}>
            {label && <label className="ui-dialog-label">{label}</label>}
            <input autoFocus value={value} placeholder={placeholder} onChange={(e) => setValue(e.target.value)} />
            <div className="ui-dialog-actions">
              <button type="button" className="button" onClick={onClose}>Cancel</button>
              <button type="submit" className="button primary" disabled={!value.trim()}>{confirmLabel}</button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function ConfirmDialog({ open, title, children, confirmLabel = "Confirm", danger = false, secondary, onConfirm, onClose }: { open: boolean; title: string; children?: ReactNode; confirmLabel?: string; danger?: boolean; secondary?: { label: string; onClick: () => void }; onConfirm: () => void; onClose: () => void }) {
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="ui-dialog-overlay" />
        <Dialog.Content className="ui-dialog" aria-describedby={undefined}>
          <Dialog.Title>{title}</Dialog.Title>
          <div className="ui-dialog-body">{children}</div>
          <div className="ui-dialog-actions">
            <button type="button" className="button" onClick={onClose}>Cancel</button>
            {secondary && <button type="button" className="button" onClick={() => { secondary.onClick(); onClose(); }}>{secondary.label}</button>}
            {confirmLabel && <button type="button" className={`button ${danger ? "danger" : "primary"}`} onClick={() => { onConfirm(); onClose(); }}>{confirmLabel}</button>}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
