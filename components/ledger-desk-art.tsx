"use client";

import type { LucideIcon } from "lucide-react";
import { clipText, textWidth } from "@/lib/ledger-desk";
import type { DeskCopy } from "@/lib/ledger-desk-copy";

export type DeskCategory = { id: string; label: string; amount: string; usd: number; count: number; ink: string; Icon: LucideIcon };
export type DeskDay = { key: string; day: number; usd: number; amount: string; due: boolean; today: boolean };

/** Everything a scene draws, already converted and formatted. */
export type DeskArt = {
  c: DeskCopy;
  categories: DeskCategory[];
  currencySelect: React.ReactNode;
  /** Days of the month that have passed: all of them for an earlier month. */
  daysPassed: number;
  days: DeskDay[];
  filter: string | null;
  /** The amount left, or the amount overspent; `basis` says what it is measured against. */
  left: { label: string; amount: string; over: boolean; basis: string };
  monthName: string;
  /** Goes up with every save, to replay the scene's motion. */
  saves: number;
  selectedDate: string;
  spent: { usd: number; amount: string };
  available: number;
  onFilter: (category: string | null) => void;
  onSelectDate: (date: string) => void;
};

export const polar = (cx: number, cy: number, angle: number, radius: number) => `${(cx + radius * Math.cos(angle)).toFixed(1)} ${(cy + radius * Math.sin(angle)).toFixed(1)}`;

/** A ring segment. */
export function wedge(cx: number, cy: number, from: number, to: number, inner: number, outer: number) {
  const large = to - from > Math.PI ? 1 : 0;
  return `M${polar(cx, cy, from, outer)}A${outer} ${outer} 0 ${large} 1 ${polar(cx, cy, to, outer)}L${polar(cx, cy, to, inner)}A${inner} ${inner} 0 ${large} 0 ${polar(cx, cy, from, inner)}Z`;
}

/** SVG text that keeps to `max` board units: names are cut, amounts (`shrink`) get smaller. */
export function T({ anchor = "middle", children, fill = "#fff", max, shrink = false, size = 17, weight = 600, x, y }: {
  anchor?: "start" | "middle" | "end"; children: string; fill?: string; max?: number; shrink?: boolean; size?: number; weight?: number; x: number; y: number;
}) {
  const width = textWidth(children) * size;
  const tooWide = max !== undefined && width > max;
  return (
    <text fill={fill} fontSize={tooWide && shrink ? size * max / width : size} fontWeight={weight} pointerEvents="none" textAnchor={anchor} x={x} y={y}>
      {tooWide && !shrink ? clipText(children, max / size) : children}
    </text>
  );
}

/** A part of the drawing that works as a button. */
export function Hit({ children, className, label, onPress, opacity, pressed }: { children: React.ReactNode; className?: string; label: string; onPress: () => void; opacity?: number; pressed?: boolean }) {
  return (
    <g
      aria-label={label}
      aria-pressed={pressed}
      className={className}
      onClick={onPress}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        onPress();
      }}
      opacity={opacity}
      role="button"
      tabIndex={0}
    >
      {children}
    </g>
  );
}

/** The same press filters the receipt by a category, or clears the filter. */
export function CategoryHit({ art, category, children, dim = false }: { art: DeskArt; category: DeskCategory; children: React.ReactNode; dim?: boolean }) {
  const pressed = art.filter === category.id;
  return (
    <Hit
      label={`${category.label} ${category.amount}`}
      onPress={() => art.onFilter(pressed ? null : category.id)}
      opacity={dim && art.filter && !pressed ? 0.38 : undefined}
      pressed={pressed}
    >
      {children}
    </Hit>
  );
}
