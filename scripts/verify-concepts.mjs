#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

const errors = [];
const warnings = [];

// 1. Load all 309 catalog IDs (only from CATALOG_CONCEPTS, excluding CATEGORIES)
const catalogSrc = read('src/catalog/catalogData.ts');
const conceptsSection = catalogSrc.slice(catalogSrc.indexOf('export const CATALOG_CONCEPTS'));
const catalogIds = new Set([...conceptsSection.matchAll(/"id":\s*"([^"]+)"/g)].map((m) => m[1]));

// 2. Collect built concept IDs from all 5 worlds
const builtConcepts = [];

// World 01: individual files in src/concepts/*.ts (excluding index.ts)
const w1Dir = path.join(root, 'src/concepts');
for (const entry of fs.readdirSync(w1Dir)) {
  if (!entry.endsWith('.ts') || entry === 'index.ts') continue;
  const rel = `src/concepts/${entry}`;
  const src = read(rel);
  const idMatch = src.match(/id:\s*'([^']+)'/);
  if (!idMatch) {
    errors.push(`[W01] Could not find concept id in ${rel}`);
    continue;
  }
  builtConcepts.push({ id: idMatch[1], world: 'W01', file: rel, src });
}

// Worlds 02-05: array files
const worldFiles = [
  { world: 'W02', file: 'src/concepts/uinet/index.ts' },
  { world: 'W03', file: 'src/concepts/diorama3d/index.ts' },
  { world: 'W04', file: 'src/concepts/audio/index.ts' },
  { world: 'W05', file: 'src/concepts/profiler/index.ts' },
];

for (const wf of worldFiles) {
  const src = read(wf.file);
  // Match top-level concept blocks by `stage: '...'` proximity
  const idMatches = [...src.matchAll(/id:\s*'([^']+)',\s*\n\s*shortName:/g)];
  for (const m of idMatches) {
    builtConcepts.push({ id: m[1], world: wf.world, file: wf.file, src });
  }
}

// World 03 modular batch files in src/concepts/diorama3d/*.ts (excluding index.ts)
const w3Dir = path.join(root, 'src/concepts/diorama3d');
for (const entry of fs.readdirSync(w3Dir)) {
  if (!entry.endsWith('.ts') || entry === 'index.ts') continue;
  const rel = `src/concepts/diorama3d/${entry}`;
  const src = read(rel);
  const idMatches = [...src.matchAll(/id:\s*'([^']+)',\s*\n\s*shortName:/g)];
  for (const m of idMatches) {
    builtConcepts.push({ id: m[1], world: 'W03', file: rel, src });
  }
}

// 3. Check duplicates & catalog membership
const seen = new Map();
for (const c of builtConcepts) {
  if (seen.has(c.id)) {
    errors.push(`Duplicate concept id "${c.id}" in ${c.file} and ${seen.get(c.id)}`);
  }
  seen.set(c.id, c.file);

  if (!catalogIds.has(c.id)) {
    errors.push(`[${c.world}] Concept "${c.id}" (${c.file}) does not match any ID in src/catalog/catalogData.ts`);
  }

  for (const field of ['whatYouFeel', 'whyItWorks', 'tryThis', 'examples', 'promptTip']) {
    if (!c.src.includes(`${field}:`)) {
      errors.push(`[${c.world}] Concept "${c.id}" (${c.file}) is missing required explainer field "${field}"`);
    }
  }
}

// 4. Verify World 01 concepts each have a dedicated scene in level.ts
const levelSrc = read('src/stages/platformer/level.ts');
for (const c of builtConcepts.filter((x) => x.world === 'W01')) {
  const hasScene =
    levelSrc.includes(`'${c.id}':`) ||
    levelSrc.includes(`id: '${c.id}'`);
  if (!hasScene) {
    errors.push(`[W01] Concept "${c.id}" is missing a dedicated scene in src/stages/platformer/level.ts`);
  }
}

// 5. Verify every built concept has a bespoke thumbnail in ConceptThumbnail.tsx
const thumbSrc = read('src/ui/ConceptThumbnail.tsx');
for (const c of builtConcepts) {
  if (!thumbSrc.includes(`'${c.id}'`)) {
    errors.push(`[${c.world}] Concept "${c.id}" is missing a bespoke thumbnail in src/ui/ConceptThumbnail.tsx`);
  }
}

// 6. Verify every built concept is tracked in docs/CONCEPT_AUDIT.md
const auditPath = path.join(root, 'docs/CONCEPT_AUDIT.md');
if (fs.existsSync(auditPath)) {
  const auditSrc = read('docs/CONCEPT_AUDIT.md');
  for (const c of builtConcepts) {
    if (!auditSrc.includes(`\`${c.id}\``)) {
      warnings.push(`[${c.world}] Concept "${c.id}" is not yet listed in docs/CONCEPT_AUDIT.md`);
    }
  }
}

// Report summary
const byWorld = builtConcepts.reduce((acc, c) => {
  acc[c.world] = (acc[c.world] || 0) + 1;
  return acc;
}, {});

console.log(`GameDev Atlas Concept Verifier`);
console.log(`  Catalog total : ${catalogIds.size} concepts`);
console.log(
  `  Playable built: ${builtConcepts.length} concepts (${Object.entries(byWorld)
    .map(([w, n]) => `${w}:${n}`)
    .join(', ')})`
);

if (warnings.length > 0) {
  console.log(`\nWarnings (${warnings.length}):`);
  for (const w of warnings) console.log(`  ! ${w}`);
}

if (errors.length > 0) {
  console.error(`\nErrors (${errors.length}):`);
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}

console.log(`\n✓ All ${builtConcepts.length} playable concepts passed automated checks.`);
