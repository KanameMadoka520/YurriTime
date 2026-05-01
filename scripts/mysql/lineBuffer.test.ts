import { describe, expect, it } from "vitest";
import { createFilteredLineBuffer } from "./lineBuffer";

describe("lineBuffer", () => {
  it("buffers split lines and filters machine-report output even across chunks", () => {
    const buffer = createFilteredLineBuffer({
      lineFilter: line => !line.startsWith("MYSQL_OWNER_REHEARSAL_REPORT="),
    });

    expect(
      buffer.append("normal line\nMYSQL_OWNER_REHEARSAL_RE")
    ).toEqual(["normal line"]);
    expect(
      buffer.append('PORT={"ok":true}\nsecond line\npartial')
    ).toEqual(["second line"]);
    expect(buffer.flush()).toEqual(["partial"]);
    expect(buffer.getLines()).toEqual(["normal line", "second line", "partial"]);
  });
});
