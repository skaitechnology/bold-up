// A session as a calendar file (.ics, RFC 5545). It is built in the browser from what the
// athlete just booked: no request, nothing stored. Kept pure so it can be unit-tested.

export type SessionIcs = {
  /** Stable identifier of the booking. */
  uid: string;
  title: string;
  description?: string;
  location?: string;
  /** ISO instants. Written in UTC, so the calendar app shows them in its own time zone. */
  startsAt: string;
  endsAt: string;
  /** A request the coach has not confirmed yet. */
  tentative?: boolean;
  url?: string;
};

/** 20261202T070000Z */
const stamp = (value: string | Date) => new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

const escapeText = (text: string) =>
  text
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/([,;])/g, "\\$1");

/** Content lines are limited to 75 octets; longer ones continue on the next line after a space. */
export function foldLine(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (size + bytes > (parts.length === 0 ? 75 : 74)) {
      parts.push(current);
      current = "";
      size = 0;
    }
    current += char;
    size += bytes;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

export function buildSessionIcs(session: SessionIcs, now: Date = new Date()): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//BoldUP//Seances//FR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${session.uid}@boldup`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(session.startsAt)}`,
    `DTEND:${stamp(session.endsAt)}`,
    `SUMMARY:${escapeText(session.title)}`,
    session.description ? `DESCRIPTION:${escapeText(session.description)}` : null,
    session.location ? `LOCATION:${escapeText(session.location)}` : null,
    session.url ? `URL:${session.url}` : null,
    `STATUS:${session.tentative ? "TENTATIVE" : "CONFIRMED"}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines
    .filter((line): line is string => line !== null)
    .map(foldLine)
    .join("\r\n")}\r\n`;
}

/** Hands the file to the browser as a download. */
export function downloadIcs(filename: string, content: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: "text/calendar;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".ics") ? filename : `${filename}.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // the download has started by the next task; the blob can go
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
