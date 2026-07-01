import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const MANIFEST_PATH = join(ROOT, "manifest.json");
const SOUNDS_DIR = join(ROOT, "sounds");

const manifest = JSON.parse(readFileSync(MANIFEST_PATH, "utf-8"));
const channels = manifest.channels ?? {};

/** walk sounds/ → { name: { live: Set, offline: Set } } */
function scanDisk() {
  const result = {};
  if (!existsSync(SOUNDS_DIR)) return result;
  for (const name of readdirSync(SOUNDS_DIR)) {
    const nameDir = join(SOUNDS_DIR, name);
    if (!statSync(nameDir).isDirectory()) continue;
    const entry = {};
    for (const type of ["live", "offline"]) {
      const typeDir = join(nameDir, type);
      if (existsSync(typeDir)) {
        entry[type] = new Set(
          readdirSync(typeDir).filter((f) => statSync(join(typeDir, f)).isFile()),
        );
      } else {
        entry[type] = new Set();
      }
    }
    result[name] = entry;
  }
  return result;
}

const disk = scanDisk();
const fix = process.argv.includes("--fix");

let ok = true;

// 1) disk files missing from manifest
for (const name of Object.keys(disk)) {
  const m = channels[name] ?? { live: [], offline: [] };
  for (const type of ["live", "offline"]) {
    const diskFiles = [...(disk[name][type] ?? [])].sort();
    const manifestFiles = new Set(m[type] ?? []);
    for (const f of diskFiles) {
      if (!manifestFiles.has(f)) {
        ok = false;
        console.log(`missing from manifest: sounds/${name}/${type}/${f}`);
        if (fix) {
          if (!channels[name]) channels[name] = { live: [], offline: [] };
          if (!channels[name][type]) channels[name][type] = [];
          channels[name][type].push(f);
        }
      }
    }
  }
}

// 2) manifest files missing from disk
for (const [name, m] of Object.entries(channels)) {
  const diskEntry = disk[name];
  for (const type of ["live", "offline"]) {
    const manifestFiles = m[type] ?? [];
    const diskFiles = diskEntry?.[type] ?? new Set();
    for (const f of manifestFiles) {
      if (!diskFiles.has(f)) {
        ok = false;
        console.log(`missing from disk: sounds/${name}/${type}/${f}`);
        if (fix) {
          m[type] = m[type].filter((x) => x !== f);
        }
      }
    }
    // cleanup empty arrays
    if (fix && Array.isArray(m[type]) && m[type].length === 0) {
      delete m[type];
    }
  }
  // cleanup empty channel entries
  if (fix && Object.keys(m).length === 0) {
    delete channels[name];
  }
}

if (fix) {
  manifest.channels = channels;
  writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + "\n");
  console.log("manifest.json updated");
} else if (ok) {
  console.log("manifest is in sync");
  process.exit(0);
} else {
  console.log("\nRun with --fix to update manifest");
  process.exit(1);
}
