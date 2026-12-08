import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const json = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const tag = process.argv[2];
assert.match(tag ?? "", /^v(0|[1-9][0-9]{0,4})\.(0|[1-9][0-9]{0,4})\.(0|[1-9][0-9]{0,4})$/);
const version = tag.slice(1);

const pkg = json("../apps/mobile/package.json");
const lock = json("../apps/mobile/package-lock.json");
const app = json("../apps/mobile/app.json");
const project = readFileSync(new URL("../apps/api/ServiceApp.csproj", import.meta.url), "utf8");

for (const [name, actual] of Object.entries({
  mobile: pkg.version,
  lockfile: lock.version,
  lockfileRoot: lock.packages[""].version,
  expo: app.expo.version,
  api: project.match(/<Version>([^<]+)<\/Version>/)?.[1],
})) {
  assert.equal(actual, version, `${name} version must match ${tag}`);
}
