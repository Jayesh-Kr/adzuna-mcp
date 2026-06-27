import { describe, it, expect, mock, beforeEach } from "bun:test";

// Mock env vars before importing index
process.env.ADZUNA_APP_ID = "test_app_id";
process.env.ADZUNA_APP_KEY = "test_app_key";

import axios from "axios";
import { makeRequest } from "../src/index.js";

// Mock axios.get
const mockGet = mock(async () => ({ data: {} }));
mock.module("axios", () => {
  return {
    default: {
      get: mockGet
    }
  };
});

describe("makeRequest", () => {
  beforeEach(() => {
    mockGet.mockClear();
  });

  it("should make a request with correct credentials", async () => {
    mockGet.mockResolvedValueOnce({ data: { count: 100, results: [] } });

    const result = await makeRequest("jobs/gb/search/1");

    expect(result).toEqual({ count: 100, results: [] });
    expect(mockGet).toHaveBeenCalledTimes(1);
    
    const url = mockGet.mock.calls[0][0] as string;
    expect(url).toContain("app_id=test_app_id");
    expect(url).toContain("app_key=test_app_key");
    expect(url).toContain("https://api.adzuna.com/v1/api/jobs/gb/search/1");
  });

  it("should merge custom params with auth params", async () => {
    mockGet.mockResolvedValueOnce({ data: {} });

    await makeRequest("jobs/gb/search/1", { what: "python", where: "London" });

    const url = mockGet.mock.calls[0][0] as string;
    expect(url).toContain("what=python");
    expect(url).toContain("where=London");
  });

  it("should throw an error on API failure", async () => {
    mockGet.mockRejectedValueOnce({
      response: {
        status: 401,
        data: { display: "Invalid credentials" }
      }
    });

    expect(makeRequest("jobs/gb/search/1")).rejects.toThrow("API Error 401: Invalid credentials");
  });

  it("should throw a rate limit error", async () => {
    mockGet.mockRejectedValueOnce({
      response: {
        status: 429,
        data: { display: "Too many requests" }
      }
    });

    expect(makeRequest("jobs/gb/search/1")).rejects.toThrow("API Error 429: Too many requests");
  });

  it("should ignore undefined params", async () => {
    mockGet.mockResolvedValueOnce({ data: {} });

    await makeRequest("jobs/gb/search/1", { what: "python", where: undefined });

    const url = mockGet.mock.calls[0][0] as string;
    expect(url).toContain("what=python");
    expect(url).not.toContain("where");
  });
});
