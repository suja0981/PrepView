import { AxiosError } from "axios";
import { describe, expect, it } from "vitest";
import { getApiErrorMessage } from "../axios";

describe("getApiErrorMessage", () => {
  it("extracts nested backend error.message from AxiosError", () => {
    const err = new AxiosError("Request failed", "ERR_BAD_REQUEST", undefined, undefined, {
      data: { error: { message: "Daily resume limit reached" } },
      status: 403,
      statusText: "Forbidden",
      headers: {},
      config: {} as never,
    });
    expect(getApiErrorMessage(err, "Fallback")).toBe("Daily resume limit reached");
  });

  it("falls back to top-level response message before default fallback", () => {
    const err = new AxiosError("Request failed", "ERR_BAD_REQUEST", undefined, undefined, {
      data: { message: "Top-level API message" },
      status: 400,
      statusText: "Bad Request",
      headers: {},
      config: {} as never,
    });
    expect(getApiErrorMessage(err, "Fallback")).toBe("Top-level API message");
  });

  it("extracts standard Error messages and returns fallback for unknown values", () => {
    expect(getApiErrorMessage(new Error("Network down"), "Fallback")).toBe("Network down");
    expect(getApiErrorMessage("raw string", "Fallback")).toBe("Fallback");
    expect(getApiErrorMessage(null, "Fallback")).toBe("Fallback");
  });
});
