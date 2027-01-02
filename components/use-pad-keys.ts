import { useEffect, useRef } from "react";

/** Lets a hardware keyboard drive an on-screen number pad. Typing in a field is left alone. */
export function usePadKeys(onKey: (key: string) => void, onEscape: () => void) {
  const handlers = useRef({ onKey, onEscape });
  useEffect(() => {
    handlers.current = { onKey, onEscape };
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => {
      if (event.key === "Escape") return handlers.current.onEscape();
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement || event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key === "Backspace" ? "delete" : event.key === "-" ? "−" : event.key;
      if (!/^(?:\d|\.|\+|−|delete)$/.test(key)) return;
      event.preventDefault();
      handlers.current.onKey(key);
    };
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);
}
