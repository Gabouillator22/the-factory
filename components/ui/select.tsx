"use client";
import { Children, Fragment, isValidElement, type CSSProperties, type ReactElement, type ReactNode } from "react";
import MenuSelect, { type MenuOption } from "../menu-select";

// Drop-in replacement for the browser's native <select> (which opens the OS/Safari menu). Same API:
// <option> children, value, onChange(e) with e.target.value. It renders the app's own dropdown menu, so
// every menu in the system looks and behaves the same. Prefer MenuSelect directly for new code with options.
const EMPTY = "__empty__";

type ChangeEvent = { target: { value: string }; currentTarget: { value: string } };
type SelectProps = {
  value?: string | number;
  onChange?: (event: ChangeEvent) => void;
  children?: ReactNode;
  className?: string;
  disabled?: boolean;
  id?: string;
  title?: string;
  style?: CSSProperties;
  "aria-label"?: string;
  name?: string;
  required?: boolean;
};

const text = (node: ReactNode): string => Children.toArray(node).map((c) => (typeof c === "string" || typeof c === "number" ? String(c) : isValidElement(c) ? text((c as ReactElement<any>).props.children) : "")).join("");

function collect(children: ReactNode, out: MenuOption[]) {
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    const el = child as ReactElement<any>;
    if (el.type === Fragment || el.type === "optgroup") return collect(el.props.children, out);
    if (el.type === "option") {
      const label = text(el.props.children);
      const value = el.props.value !== undefined ? String(el.props.value) : label;
      out.push({ value: value === "" ? EMPTY : value, label: label || "—" });
    }
  });
}

export function Select({ value, onChange, children, className = "", disabled, id, title, style, ...rest }: SelectProps) {
  const options: MenuOption[] = [];
  collect(children, options);
  const current = value === undefined || value === null ? "" : String(value);
  const internal = current === "" ? EMPTY : current;
  return (
    <span id={id} title={title} style={style} className="ui-select-wrap">
      <MenuSelect
        value={options.some((o) => o.value === internal) ? internal : ""}
        options={options}
        disabled={disabled}
        ariaLabel={rest["aria-label"] || title || "Choose an option"}
        className={`ui-select ${className}`}
        onChange={(next) => { const v = next === EMPTY ? "" : next; onChange?.({ target: { value: v }, currentTarget: { value: v } }); }}
      />
    </span>
  );
}

export default Select;
