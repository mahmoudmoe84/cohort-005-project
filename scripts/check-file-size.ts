// Fails when a staged file is over the token budget, and tells the agent how
// to split it. Tokens are estimated as bytes / 4: cheap, and close enough to
// decide whether a file is too big to read in one go.
//
// Usage: tsx scripts/check-file-size.ts <file>...
// Reads the STAGED content of each file (what will actually be committed).
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const MAX_TOKENS = 5000;

const EXEMPT = [
  /(^|\/)package-lock\.json$/,
  /(^|\/)[^/]*\.lock$/,
  /^drizzle\//,
  /_snapshot\.json$/,
];

export const estimateTokens = (bytes: number) => Math.ceil(bytes / 4);

export const isExempt = (path: string) =>
  EXEMPT.some((pattern) => pattern.test(path));

export const splitAdvice = (path: string) => {
  if (/\.test\.tsx?$/.test(path)) {
    return [
      "Split the test file by behaviour: one file per top-level `describe`,",
      "named for what it covers (e.g. `refunds.window.test.ts`).",
      "Shared setup goes in the module's `tests/` folder, arranged through the",
      "module's own functions.",
    ];
  }
  if (path.startsWith("app/routes/")) {
    return [
      "Make the route a thin shell: loader, action, and a top-level component.",
      "- Move queries and business rules into a module under `app/modules/`",
      "  (see app/modules/README.md); the route calls its entry point.",
      "- Move each self-contained piece of UI into its own component file",
      "  under `app/components/<feature>/`.",
    ];
  }
  if (path.startsWith("app/modules/")) {
    return [
      "Split the implementation by responsibility into sibling files inside",
      "the module's `lib/` folder. Keep the entry points (the module's root",
      "files) unchanged so callers are unaffected.",
    ];
  }
  if (path.endsWith(".md")) {
    return [
      "Use progressive disclosure: keep what every reader needs in this file,",
      "move reference sections only some readers need into sibling files,",
      "and link to each with a one-line pointer saying when to read it.",
    ];
  }
  return [
    "Split the file along its seams: group what changes together, and move",
    "each group into its own file with a name that says what it holds.",
  ];
};

export const checkFile = (path: string, bytes: number) => {
  if (isExempt(path)) return null;
  const tokens = estimateTokens(bytes);
  if (tokens <= MAX_TOKENS) return null;
  return [
    `✗ ${path}: ~${tokens} tokens (limit ${MAX_TOKENS}, estimated as bytes / 4).`,
    ...splitAdvice(path).map((line) => `  ${line}`),
  ].join("\n");
};

const stagedBlob = (path: string) =>
  execFileSync("git", ["show", `:${path}`], { maxBuffer: 1 << 30 });

const isBinary = (content: Buffer) => content.subarray(0, 8000).includes(0);

const main = (paths: string[]) => {
  const failures = paths.flatMap((path) => {
    const content = stagedBlob(path);
    if (isBinary(content)) return [];
    const failure = checkFile(path, content.length);
    return failure ? [failure] : [];
  });
  if (failures.length === 0) return;
  console.error(failures.join("\n\n"));
  console.error(
    "\nSplit these files before committing. Do not bypass this hook with --no-verify."
  );
  process.exit(1);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2));
}
