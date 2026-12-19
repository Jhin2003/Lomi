'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { calendarApi } from '@/lib/api';
import { useToast } from '@/context/toast-context';
import type { CalendarEvent } from '@/lib/types';
import { formatTime } from '@/lib/utils';

const STORAGE_KEY = 'lomi_fired_calendar_notifications_v1';

function readFiredSet(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr) : new Set();
  } catch {
    return new Set();
  }
}

function persistFiredSet(set: Set<string>) {
  if (typeof window === 'undefined') return;
  try {
    // Keep only the latest 300 entries to prevent unbounded growth
    const items = Array.from(set).slice(-300);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota issues
  }
}

export type BrowserNotificationPermission = NotificationPermission | 'unsupported';

export function getBrowserNotificationPermission(): BrowserNotificationPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotificationPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.requestPermission();
}

export function useCalendarNotifications(enabled: boolean) {
  const { pushToast } = useToast();
  const eventsRef = useRef<CalendarEvent[]>([]);
  const firedRef = useRef<Set<string>>(new Set());
  const [permission, setPermission] = useState<BrowserNotificationPermission>('default');

  useEffect(() => {
    setPermission(getBrowserNotificationPermission());
    firedRef.current = readFiredSet();
  }, []);

  const triggerNotification = useCallback(
    (title: string, body: string) => {
      // Always show sleek in-app toast fallback (and visual confirmation)
      pushToast({ title, description: body });

      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(title, { body });
        } catch {
          // fallback already shown via toast
        }
      }
    },
    [pushToast],
  );

  const checkUpcomingEvents = useCallback(() => {
    const nowMs = Date.now();
    const events = eventsRef.current;

    for (const ev of events) {
      if (ev.allDay) continue;
      const startMs = new Date(ev.startTime).getTime();
      if (Number.isNaN(startMs)) continue;

      const diffMs = startMs - nowMs;
      const timeStr = formatTime(ev.startTime);

      // 1) 30-minute warning window: between 30m and 28m before start (2-min tolerance for timer drift)
      const warnKey = `${ev.id}:${ev.startTime}:30m`;
      if (diffMs <= 30 * 60 * 1000 && diffMs > 28 * 60 * 1000 && !firedRef.current.has(warnKey)) {
        firedRef.current.add(warnKey);
        persistFiredSet(firedRef.current);
        triggerNotification(
          `Upcoming in 30 min: ${ev.title} at ${timeStr}`,
          `${ev.category} · Scheduled for ${timeStr}`,
        );
      }

      // 2) Exact start time window: between +30s ahead and -2m past start
      const startKey = `${ev.id}:${ev.startTime}:start`;
      if (diffMs <= 30 * 1000 && diffMs >= -2 * 60 * 1000 && !firedRef.current.has(startKey)) {
        firedRef.current.add(startKey);
        persistFiredSet(firedRef.current);
        triggerNotification(`Starting now: ${ev.title}`, `${ev.category} · ${timeStr}`);
      }
    }
  }, [triggerNotification]);

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;

    const fetchTodaysEvents = async () => {
      try {
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        const end = new Date();
        end.setHours(23, 59, 59, 999);
        const list = await calendarApi.listEvents(start.toISOString(), end.toISOString());
        if (!cancelled) {
          eventsRef.current = list;
          checkUpcomingEvents();
        }
      } catch {
        // silent fail during background polling
      }
    };

    fetchTodaysEvents();

    // Refresh today's event list every 60s and check schedule every 15s
    const fetchInterval = setInterval(fetchTodaysEvents, 60_000);
    const tickInterval = setInterval(checkUpcomingEvents, 15_000);

    return () => {
      cancelled = true;
      clearInterval(fetchInterval);
      clearInterval(tickInterval);
    };
  }, [enabled, checkUpcomingEvents]);

  return { permission, setPermission };
}
