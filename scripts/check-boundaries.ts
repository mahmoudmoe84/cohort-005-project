// Checks the deep-module rules in .dependency-cruiser.cjs.
//
// Usage: node scripts/check-boundaries.ts [file...]
// With no files, checks all of app/. With files, starts from those files and
// follows their imports. A new violation or cycle always goes through a
// changed file, so the pre-commit hook passes only the staged files.
//
// Calls the dependency-cruiser API, not the `depcruise` CLI: the CLI refuses
// to start on Node versions outside its `engines` range (for example Node 25).
import { cruise } from "dependency-cruiser";
import extractDepcruiseOptions from "dependency-cruiser/config-utl/extract-depcruise-options";

const roots = process.argv.slice(2);
const options = await extractDepcruiseOptions("./.dependency-cruiser.cjs");
const result = await cruise(roots.length > 0 ? roots : ["app"], {
  ...options,
  outputType: "err",
});

if (result.exitCode !== 0) {
  process.stderr.write(String(result.output));
  process.exit(1);
}
