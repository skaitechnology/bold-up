"use client";

import { useCallback, useSyncExternalStore } from "react";
import { clampGoal, DEFAULT_GOALS, GOALS_STORAGE_KEY, parseGoals, type ActivityGoals, type ActivityMetric } from "@/lib/demo/activity";

// The person's daily goals live in their browser (localStorage), nowhere else. A tiny
// external store keeps every screen that shows them (home strip, activity page) in step,
// including across tabs. When storage is unavailable (private mode), goals still work
// for the visit: they are kept in memory.

const CHANGE = "bu:activity-goals";
let memory: string | null = null;
let storageWorks = true;
let cachedRaw: string | null | undefined;
let cachedGoals: ActivityGoals = DEFAULT_GOALS;

function readRaw(): string | null {
  if (!storageWorks) return memory;
  try {
    return window.localStorage.getItem(GOALS_STORAGE_KEY);
  } catch {
    storageWorks = false;
    return memory;
  }
}

function snapshot(): ActivityGoals {
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedGoals = parseGoals(raw);
  }
  return cachedGoals;
}

function write(raw: string | null) {
  memory = raw;
  if (storageWorks) {
    try {
      if (raw === null) window.localStorage.removeItem(GOALS_STORAGE_KEY);
      else window.localStorage.setItem(GOALS_STORAGE_KEY, raw);
    } catch {
      storageWorks = false;
    }
  }
  window.dispatchEvent(new Event(CHANGE));
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE, onChange);
  };
}

const serverSnapshot = () => DEFAULT_GOALS;

/** The person's daily goals, and the two ways to change them. Defaults until the browser has answered. */
export function useActivityGoals() {
  const goals = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const setGoal = useCallback((metric: ActivityMetric, value: number) => {
    write(JSON.stringify({ ...snapshot(), [metric]: clampGoal(metric, value) }));
  }, []);
  const resetGoals = useCallback(() => write(null), []);
  const customised = goals.steps !== DEFAULT_GOALS.steps || goals.kcal !== DEFAULT_GOALS.kcal || goals.minutes !== DEFAULT_GOALS.minutes;
  return { goals, setGoal, resetGoals, customised };
}
