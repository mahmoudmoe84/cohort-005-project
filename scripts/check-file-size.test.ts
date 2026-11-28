import { describe, expect, it } from "vitest";
import { checkFile, MAX_TOKENS } from "./check-file-size";

const overLimit = (MAX_TOKENS + 1) * 4;

describe("checkFile", () => {
  it("passes a file at the token limit", () => {
    expect(checkFile("app/lib/text.ts", MAX_TOKENS * 4)).toBeNull();
  });

  it("fails a file over the token limit and reports its estimate", () => {
    expect(checkFile("app/lib/text.ts", overLimit)).toContain(
      `~${MAX_TOKENS + 1} tokens`
    );
  });

  it("exempts lockfiles and migrations", () => {
    expect(checkFile("package-lock.json", overLimit)).toBeNull();
    expect(checkFile("drizzle/0001_init.sql", overLimit)).toBeNull();
    expect(checkFile("drizzle/meta/0001_snapshot.json", overLimit)).toBeNull();
  });

  it("tells a route to move data access into a module", () => {
    expect(checkFile("app/routes/courses.$slug.tsx", overLimit)).toContain(
      "app/modules/"
    );
  });

  it("tells a test file to split by behaviour", () => {
    expect(checkFile("app/lib/refunds.server.test.ts", overLimit)).toContain(
      "by behaviour"
    );
  });

  it("tells a Markdown file to use progressive disclosure", () => {
    expect(checkFile("docs/guide.md", overLimit)).toContain(
      "progressive disclosure"
    );
  });
});
