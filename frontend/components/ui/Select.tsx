"use client";
import {
  Children,
  isValidElement,
  useId,
  useRef,
  useState,
  useEffect,
  type ReactNode,
  type KeyboardEvent,
} from "react";
import { Check, ChevronDown } from "lucide-react";
import { motion } from "motion/react";
import { EXPO } from "./Corbel";
type Props = {
  value: string;
  children: ReactNode;
  className?: string;
  "aria-label"?: string;
  onChange: (e: { target: { value: string } }) => void;
};
export function Select({
  value,
  children,
  className = "",
  onChange,
  "aria-label": name,
}: Props) {
  const rows = Children.toArray(children).flatMap((item) =>
    isValidElement<{ value: string; children: ReactNode }>(item)
      ? [item.props]
      : [],
  );
  const index = rows.findIndex((x) => x.value === value);
  const trigger = useRef<HTMLButtonElement>(null),
    list = useRef<HTMLSpanElement>(null);
  const id = useId(),
    [shown, set] = useState(false),
    [active, focus] = useState(index);
  function hide() {
    list.current?.hidePopover();
    set(false);
    trigger.current?.focus({ preventScroll: true });
  }
  function pick(i: number) {
    hide();
    onChange({ target: { value: rows[i].value } });
  }
  function show() {
    const el = list.current!,
      r = trigger.current!.getBoundingClientRect();
    const w = Math.min(innerWidth - 24, Math.max(184, r.width));
    el.style.width = w + "px";
    el.style.left = Math.max(12, Math.min(innerWidth - 12 - w, r.left)) + "px";
    const height = rows.length * 39 + 12;
    const above =
      r.bottom + height + 14 > innerHeight && r.top > innerHeight - r.bottom;
    el.style.top = above ? "auto" : r.bottom + 6 + "px";
    el.style.bottom = above ? innerHeight - r.top + 6 + "px" : "auto";
    el.style.maxHeight =
      Math.max(80, (above ? r.top : innerHeight - r.bottom) - 16) + "px";
    el.showPopover();
    focus(index);
    set(true);
    el.focus({ preventScroll: true });
  }
  useEffect(() => {
    const close = () => list.current?.hidePopover();
    window.addEventListener("resize", close);
    document.addEventListener("scroll", close);
    return () => {
      window.removeEventListener("resize", close);
      document.removeEventListener("scroll", close);
    };
  }, []);
  function keys(e: KeyboardEvent) {
    e.stopPropagation();
    if (e.key === "Tab") {
      list.current?.hidePopover();
      return;
    }
    e.preventDefault();
    if (e.key === "Escape") hide();
    if (e.key === "ArrowDown" || e.key === "ArrowUp")
      focus(
        (active + (e.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length,
      );
    if (e.key === "Home") focus(0);
    if (e.key === "End") focus(rows.length - 1);
    if (e.key === "Enter" || e.key === " ") pick(active);
  }
  return (
    <span className="choice">
      <button
        ref={trigger}
        type="button"
        className={"choiceTrigger " + className}
        aria-haspopup="listbox"
        aria-label={name}
        aria-expanded={shown}
        aria-controls={id}
        onClick={() => (shown ? hide() : show())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            show();
          }
        }}
      >
        <span>{rows[index]?.children}</span>
        <ChevronDown size={14} />
      </button>
      <span
        ref={list}
        id={id}
        role="listbox"
        aria-label={name}
        tabIndex={-1}
        aria-activedescendant={id + active}
        popover="auto"
        className="choiceMenu"
        onKeyDown={keys}
        onToggle={(e) => set(e.currentTarget.matches(":popover-open"))}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        {shown && (
          <motion.span
            className="block"
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ ease: EXPO, duration: 0.22 }}
          >
            {rows.map((row, i) => (
              <span
                role="option"
                key={row.value}
                id={id + i}
                aria-selected={value === row.value}
                data-highlight={i === active}
                onPointerMove={() => focus(i)}
                onClick={() => pick(i)}
              >
                {row.children}
                {value === row.value && <Check size={15} />}
              </span>
            ))}
          </motion.span>
        )}
      </span>
    </span>
  );
}
