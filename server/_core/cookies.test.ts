import { describe, expect, it } from "vitest";
import type { Request } from "express";
import { getSessionCookieOptions } from "./cookies";

function createRequest(
  overrides: Partial<Pick<Request, "protocol" | "headers">> = {}
): Request {
  return {
    protocol: "http",
    headers: {},
    ...overrides,
  } as Request;
}

describe("getSessionCookieOptions", () => {
  it("uses SameSite=None for secure requests", () => {
    const options = getSessionCookieOptions(
      createRequest({ protocol: "https" })
    );

    expect(options).toMatchObject({
      httpOnly: true,
      path: "/",
      sameSite: "none",
      secure: true,
    });
  });

  it("uses SameSite=Lax for local http requests", () => {
    const options = getSessionCookieOptions(createRequest());

    expect(options).toMatchObject({
      httpOnly: true,
      path: "/",
      sameSite: "lax",
      secure: false,
    });
  });

  it("treats forwarded https traffic as secure", () => {
    const options = getSessionCookieOptions(
      createRequest({
        headers: {
          "x-forwarded-proto": "http, https",
        },
      })
    );

    expect(options).toMatchObject({
      sameSite: "none",
      secure: true,
    });
  });
});
