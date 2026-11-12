import { describe, expect, it } from "vitest";
import { cleanCountry, firstPublicIp } from "@/lib/server/geo";

describe("country from the visitor's internet connection", () => {
  it("accepts real country codes only", () => {
    expect(cleanCountry("eg")).toBe("EG");
    expect(cleanCountry("XX")).toBeNull();
    expect(cleanCountry("")).toBeNull();
  });

  it("skips private network addresses and uses the first public one", () => {
    expect(firstPublicIp("10.0.0.2, 192.168.1.4, 41.33.10.20")).toBe("41.33.10.20");
    expect(firstPublicIp("127.0.0.1")).toBeNull();
  });
});
