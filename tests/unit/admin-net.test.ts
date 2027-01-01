import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { checkPublicUrl, isPublicAddress } from "@/lib/net/public-address";
import { BlockedUrlError, safeFetch } from "@/lib/net/safe-fetch";

describe("isPublicAddress", () => {
  it.each([
    "127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0",
    "224.0.0.1", "255.255.255.255", "198.18.0.1", "::1", "::", "fe80::1", "fc00::1", "fd00:ec2::254", "::ffff:127.0.0.1",
    "::ffff:7f00:1", "::ffff:169.254.169.254", "64:ff9b::a9fe:a9fe", "2002:7f00:0001::1", "not-an-ip",
  ])("blocks %s", (ip) => expect(isPublicAddress(ip)).toBe(false));

  it.each(["93.184.216.34", "8.8.8.8", "2606:4700:4700::1111", "::ffff:8.8.8.8", "172.32.0.1"])("allows %s", (ip) =>
    expect(isPublicAddress(ip)).toBe(true),
  );
});

describe("checkPublicUrl", () => {
  it("accepts public http(s) URLs on default ports", () => {
    expect(checkPublicUrl("https://www.example.com/esim/japan").ok).toBe(true);
    expect(checkPublicUrl("http://example.com:80/x").ok).toBe(true);
  });
  it.each([
    ["ftp://example.com/", "only http"],
    ["file:///etc/passwd", "only http"],
    ["https://user:pw@example.com/", "user name"],
    ["https://example.com:8443/", "default ports"],
    ["http://localhost/", "public domain"],
    ["http://intranet/", "public domain"],
    ["http://printer.local/", "internal"],
    ["http://metadata.google.internal/", "internal"],
    ["http://169.254.169.254/latest/meta-data/", "private"],
    ["http://[::1]/", "private"],
    ["http://127.1/", "private"],
    ["javascript:alert(1)", "only http"],
  ])("refuses %s", (url, why) => {
    const r = checkPublicUrl(url);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain(why);
  });
});

describe("safeFetch", () => {
  let server: http.Server;
  let port = 0;
  beforeAll(async () => {
    server = http.createServer((req, res) => {
      if (req.url === "/ok") return res.end("hello");
      if (req.url === "/to-metadata") {
        res.writeHead(302, { Location: "http://169.254.169.254/latest/meta-data/" });
        return res.end();
      }
      if (req.url === "/to-ok") {
        res.writeHead(301, { Location: "/ok" });
        return res.end();
      }
      if (req.url === "/big") return res.end("x".repeat(5000));
      res.writeHead(404).end();
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
    port = (server.address() as AddressInfo).port;
  });
  afterAll(() => new Promise<void>((r) => server.close(() => r())));

  const loopbackOnly = { allowAddress: (ip: string) => ip === "127.0.0.1", minIntervalMs: 0 };

  it("refuses a loopback server with the default rules", async () => {
    await expect(safeFetch(`http://127.0.0.1:${port}/ok`, { minIntervalMs: 0 })).rejects.toBeInstanceOf(BlockedUrlError);
  });

  it("refuses a host name that resolves to loopback", async () => {
    await expect(safeFetch("http://localhost.example-does-not-matter.localhost/", { minIntervalMs: 0 })).rejects.toBeInstanceOf(BlockedUrlError);
  });

  it("follows a redirect and re-checks it", async () => {
    const r = await safeFetch(`http://127.0.0.1:${port}/to-ok`, loopbackOnly);
    expect(r.body).toBe("hello");
    expect(r.finalUrl).toBe(`http://127.0.0.1:${port}/ok`);
  });

  it("refuses a redirect to the cloud metadata address", async () => {
    await expect(safeFetch(`http://127.0.0.1:${port}/to-metadata`, loopbackOnly)).rejects.toThrow(/redirect to .*169\.254\.169\.254.*private/);
  });

  it("caps the response size", async () => {
    await expect(safeFetch(`http://127.0.0.1:${port}/big`, { ...loopbackOnly, maxBytes: 1000 })).rejects.toThrow(/too large|exceeded/);
  });
});
