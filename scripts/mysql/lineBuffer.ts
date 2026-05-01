export function createFilteredLineBuffer(input?: {
  lineFilter?: (line: string) => boolean;
}) {
  let buffer = "";
  const lines: string[] = [];

  return {
    append(text: string) {
      const emitted: string[] = [];
      const combined = buffer + text;
      const segments = combined.split(/\r?\n/);
      buffer = segments.pop() ?? "";

      for (const part of segments) {
        if (!part.trim()) continue;
        if (input?.lineFilter && !input.lineFilter(part)) continue;
        lines.push(part);
        emitted.push(part);
      }

      return emitted;
    },
    flush() {
      const emitted: string[] = [];
      const part = buffer.trim();
      buffer = "";
      if (!part) return emitted;
      if (input?.lineFilter && !input.lineFilter(part)) return emitted;
      lines.push(part);
      emitted.push(part);
      return emitted;
    },
    getLines() {
      return [...lines];
    },
  };
}
