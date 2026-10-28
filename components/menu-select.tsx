'use client';

import { Check, ChevronDown } from 'lucide-react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import type { ReactNode } from 'react';

export type MenuOption = { value: string; label: string; color?: string; detail?: string };

export default function MenuSelect({
  value,
  options,
  onChange,
  ariaLabel,
  className = '',
  disabled = false,
  leading,
}: {
  value: string;
  options: MenuOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
  className?: string;
  disabled?: boolean;
  leading?: ReactNode;
}) {
  const selected = options.find((option) => option.value === value);
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button type="button" className={`saas-menu-trigger ${className}`} aria-label={ariaLabel} disabled={disabled}>
          {leading || (selected?.color ? <i className="saas-menu-dot" style={{ background: selected.color }} /> : null)}
          <span>{selected?.label || 'Choose…'}</span>
          <ChevronDown size={14} aria-hidden="true" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="saas-menu-content" align="start" sideOffset={6} collisionPadding={12}>
          <DropdownMenu.RadioGroup value={value} onValueChange={onChange}>
            {options.map((option) => (
              <DropdownMenu.RadioItem className="saas-menu-item" value={option.value} key={option.value}>
                {option.color ? <i className="saas-menu-dot" style={{ background: option.color }} /> : <span className="saas-menu-dot-spacer" />}
                <span className="saas-menu-item-copy"><span>{option.label}</span>{option.detail && <small>{option.detail}</small>}</span>
                <DropdownMenu.ItemIndicator><Check size={14} /></DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
