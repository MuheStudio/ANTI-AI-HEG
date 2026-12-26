#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const vm = require('node:vm');
const { buildAllInMemory, listAllRepoFiles, computeSha256Sums } = require('../scripts/build.cjs');
const { runInstallerTests } = require('./test-installers.cjs');

const ROOT = path.resolve(__dirname, '..');
const cache = new Map();
const bytes = (rel) => {
  if (!cache.has(rel)) cache.set(rel, fs.readFileSync(path.join(ROOT, rel)));
  return cache.get(rel);
};
const read = (rel) => bytes(rel).toString('utf8');
const sha = (rel) => crypto.createHash('sha256').update(bytes(rel)).digest('hex');

(async () => {
  // 1. Enforce zero UTF-8 BOM + pure LF across every non-.git file in repository + .gitattributes guard
  const allRepoFiles = listAllRepoFiles();
  assert(allRepoFiles.includes('.gitattributes'), 'Missing .gitattributes');
  assert(read('.gitattributes').includes('* text=auto eol=lf'), '.gitattributes must enforce eol=lf');
  for (const rel of allRepoFiles) {
    const buf = bytes(rel);
    assert(
      !(buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf),
      `UTF-8 BOM (EF BB BF) found in ${rel}; repository must be BOM-free UTF-8`
    );
    assert(!buf.includes(0x0d), `CRLF (\\r) byte found in ${rel}; repository must be pure LF`);
  }

  // 2. Enforce SSOT build idempotency (no manual edits drifting from src/)
  const ssot = buildAllInMemory();
  for (const [rel, expectedText] of ssot.files.entries()) {
    assert(allRepoFiles.includes(rel), `SSOT generated file missing on disk: ${rel}`);
    assert.equal(read(rel), expectedText, `Disk file drifted from SSOT src/: ${rel}`);
  }
  assert.equal(read('validation/SHA256SUMS'), computeSha256Sums(null), 'validation/SHA256SUMS drifted from repo files');

  // 3. Extract embedded engine from index.html inside a zero-privilege null-prototype VM sandbox
  const page = read('index.html');
  const startMarker = '// BEGIN_EMBEDDED_ENGINE\n';
  const endMarker = '\n// END_EMBEDDED_ENGINE';
  const sIdx = page.indexOf(startMarker);
  const eIdx = page.indexOf(endMarker);
  assert(sIdx !== -1 && eIdx > sIdx, 'Embedded engine markers missing in index.html');
  const embeddedCode = page.slice(sIdx + startMarker.length, eIdx);

  const sandbox = vm.createContext(Object.create(null));
  const exported = vm.runInContext(
    `${embeddedCode}\n;({ DATA, assess, resolveAsset, hasProcess: typeof process !== 'undefined', hasRequire: typeof require !== 'undefined' })`,
    sandbox,
    { timeout: 2000 }
  );
  assert.equal(exported.hasProcess, false, 'VM sandbox leaked process');
  assert.equal(exported.hasRequire, false, 'VM sandbox leaked require');
  const { DATA, assess, resolveAsset } = exported;

  // Verify version 1.2 (no -draft suffix in active release artifacts) and portal top-right repo icons + W3C TDM meta
  assert.equal(DATA.version, '1.2', `Expected DATA.version === "1.2", got "${DATA.version}"`);
  assert.equal(DATA.repos.github, 'https://github.com/MuheStudio/ANTI-AI-HEG');
  assert.equal(DATA.repos.cnb, 'https://cnb.cool/muhestudio/ANTI-AI-HEG');
  assert(page.includes('<meta name="tdm-reservation" content="1">'), 'index.html missing W3C TDM reservation meta tag');
  assert(
    /<a[^>]*id="gh-repo"[^>]*href="https:\/\/github\.com\/MuheStudio\/ANTI-AI-HEG"[^>]*><svg[\s\S]*?<\/svg>/.test(page),
    'index.html missing clickable top-right GitHub repo icon link'
  );
  assert(
    /<a[^>]*id="cnb-repo"[^>]*href="https:\/\/cnb\.cool\/muhestudio\/ANTI-AI-HEG"[^>]*><svg[\s\S]*?<\/svg>/.test(page),
    'index.html missing clickable top-right CNB repo icon link'
  );
  for (const activeRel of ['index.html', 'LICENSE', 'NOTICE', 'KIT.md', 'README.md', 'README.en.md', 'Core/LICENSE', 'Strict/LICENSE']) {
    assert(!/1\.2-draft/i.test(read(activeRel)), `Stale 1.2-draft identifier found in ${activeRel}`);
  }

  // 4. Regression scenarios (>= 168 named Core/Strict cases) + input defensive throws
  const cases = JSON.parse(read('validation/scenarios.json'));
  assert(cases.length >= 168, `Expected >= 168 scenarios, got ${cases.length}`);
  for (const t of cases) {
    const r = assess(t.edition, t.input);
    const ctx = `${t.name} [${t.edition}] -> ${JSON.stringify(r)}`;
    assert.equal(r.status, t.status, ctx);
    for (const k of t.include) assert(r.reasons.includes(k), `missing reason ${k} in ${ctx}`);
    for (const k of t.exclude) assert(!r.reasons.includes(k), `forbidden reason ${k} in ${ctx}`);
  }
  assert.throws(() => assess('Unknown', {}));
  assert.throws(() => assess('Core', { purpose: 'unknown' }));
  assert.throws(() => assess('Core', { integrate: 'yes' }));
  assert.throws(() => assess('Core', { nonExistentFlag: true }));

  // 5. Full-text character-for-character reconstruction of bilingual LICENSEs, ghost-clause absence, and root governance checks
  assert.equal(read('LICENSE'), read('Strict/LICENSE'), 'Root LICENSE must equal Strict/LICENSE');
  assert.equal(read('KIT.md'), read('Core/KIT.md'), 'Core/KIT.md must match root KIT.md');
  assert.equal(read('KIT.md'), read('Strict/KIT.md'), 'Strict/KIT.md must match root KIT.md');
  assert(!/examples|示例/.test(read('KIT.md')), 'KIT.md must not reference deleted examples');
  assert(read('KIT.md').includes('§§2–3') && read('KIT.md').includes('第 2、3 条'), 'KIT.md must reserve §§2-3 training ban');

  assert(!/工具警示|tool warnings/i.test(read('Core/LICENSE')), 'Core/LICENSE must not retain Strict tool warning ghost text');
  assert(!/受管编译器本身的生成规则|covered compiler’s own generation rules/i.test(read('Core/LICENSE')), 'Core/LICENSE must not retain Strict compiler rule ghost text');

  let expectedDownloads = 0;
  for (const [ed, law] of Object.entries(DATA.laws)) {
    const file = (f) => `${ed}/${f}`;
    const id = `LicenseRef-ANTI-AI-HEG-${ed}-${DATA.version}`;
    const licSha = sha(file('LICENSE'));
    assert.equal(law.length, 11, `${ed} must have 11 chapters`);
    assert.equal(law[1][1].length, 5, `${ed} Chapter 2 must have 5 clauses (2.1-2.5 dual-track + cloud carving + safe harbors + 30-day exit ramp)`);

    const ids = new Set();
    for (const langIdx of [0, 1]) {
      const langTag = langIdx === 0 ? 'zh-CN' : 'en';
      const h1 = langIdx === 0
        ? `# ANTI-AI-HEG ${ed} ${DATA.version} · 反 AI 霸权公共许可证 · 中文基准文本`
        : `# ANTI-AI-HEG ${ed} ${DATA.version} · Anti-AI-Hegemony Public License · English translation · Chinese controls`;
      const lines = [h1, '', id];
      law.forEach(([head, rows], chIdx) => {
        lines.push('', `## ${chIdx + 1}　${head[langIdx]}`);
        rows.forEach(([no, zh, en], rIdx) => {
          assert.equal(no, `${chIdx + 1}.${rIdx + 1}`, `Clause numbering mismatch at ${ed} ${no}`);
          if (langIdx === 0) {
            assert(!ids.has(no), `Duplicate clause ${no}`);
            ids.add(no);
          }
          lines.push('', `${no}　${langIdx === 0 ? zh : en}`);
        });
      });
      const reconstructed = lines.join('\n') + '\n';
      assert.equal(read(file(`LICENSE.${langTag}.md`)), reconstructed, `Full reconstruction mismatch: ${file(`LICENSE.${langTag}.md`)}`);
    }

    assert.equal(
      read(file('LICENSE')),
      read(file('LICENSE.zh-CN.md')) + '\n' + read(file('LICENSE.en.md')),
      `${ed}/LICENSE exact concatenation mismatch`
    );

    // Verify message anchors & §11.4 consultation exemption
    assert(read(file('LICENSE')).includes('第 4 至 8 条') && read(file('LICENSE')).includes('§§4–8'), `${ed} §11.4 must exempt §§4-8 for consultation`);
    for (const [k, [n, z, e]] of Object.entries(DATA.messages)) {
      if ((ed === 'Core' && k === 'warning') || (ed === 'Strict' && k === 'accident')) continue;
      assert(ids.has(n) && z && e, `Message ${k} points to missing clause ${n} in ${ed}`);
    }

    // Verify research marker, machine-readable templates, and embedded SHA-256 across JSON & Markdown files
    for (const s of [
      read(file('LICENSE.zh-CN.md')),
      read(file('LICENSE.en.md')),
      read(file('NOTICE')),
      read(file('README.md')),
      read(file('templates/ACCEPT.md')),
      read(file('templates/CLAUDE.md.example'))
    ]) {
      assert(s.includes(id), `Missing ${id} in ${ed} files`);
      assert(s.includes(DATA.marker), `Missing research marker in ${ed} files`);
    }
    const tdmArr = JSON.parse(read(file('templates/tdmrep.json')));
    assert(Array.isArray(tdmArr) && tdmArr.length >= 1, `${ed} tdmrep.json must be a W3C TDMRep rule array`);
    assert.equal(tdmArr[0]['tdm-reservation'], 1, `${ed} tdmrep.json must set tdm-reservation: 1`);
    assert(String(tdmArr[0]['tdm-policy']).includes(id), `${ed} tdmrep.json tdm-policy must reference ${id}`);

    for (const jf of ['MANIFEST', 'RECORD']) {
      assert.equal(JSON.parse(read(file(`templates/${jf}.json`))).terms_sha256, licSha, `${ed} ${jf}.json SHA-256 mismatch`);
    }
    for (const mf of ['README.md', 'templates/ACCEPT.md']) {
      const matches = read(file(mf)).match(/[0-9a-f]{64}/g) || [];
      assert(matches.length >= 1 && matches.every((h) => h === licSha), `${ed}/${mf} embedded SHA-256 mismatch`);
    }

    // Verify all presets execute cleanly
    for (const [, , preset] of DATA.presets) {
      const out = assess(ed, preset);
      assert(out.reasons.length >= 1);
    }

    // Verify all 30 offline downloads (synthesized LICENSE* + compact assets) byte-for-byte against disk
    for (const [f] of [...DATA.files, ...DATA.templates]) {
      const key = file(f);
      const synthesized = resolveAsset(key);
      assert(typeof synthesized === 'string', `Offline asset missing for ${key}`);
      assert(Buffer.from(synthesized, 'utf8').equals(bytes(key)), `Offline download byte mismatch for ${key}`);
      expectedDownloads++;
    }
  }
  assert.equal(expectedDownloads, 30, `Expected 30 offline downloads (15 per edition), got ${expectedDownloads}`);

  // 6. Verify zero broken or escaping relative links across all Markdown files (fenced code blocks stripped) & portal guides
  assert.equal(DATA.guides.length, 5, 'Expected 5 guides in portal DATA.guides');
  for (const [guidePath] of DATA.guides) {
    assert(allRepoFiles.includes(guidePath), `Portal guide missing on disk: ${guidePath}`);
  }
  assert(DATA.guides.some(([g]) => g === 'docs/普通开发者指南.md'), 'docs/普通开发者指南.md must be linked in portal');
  assert(DATA.guides.some(([g]) => g === 'docs/排除与网络指标参考.md'), 'docs/排除与网络指标参考.md must be linked in portal');
  assert(DATA.guides.some(([g]) => g === 'docs/审查回应.md'), 'docs/审查回应.md must be linked in portal');

  const fencedBlockRe = /(?:^|\n)[ \t]*(?:`{3,}|~{3,})[^\n]*\n[\s\S]*?\n[ \t]*(?:`{3,}|~{3,})[ \t]*(?=\n|$)/g;
  let checkedLinks = 0;
  for (const rel of allRepoFiles.filter((f) => f.endsWith('.md'))) {
    const strippedBody = read(rel).replace(fencedBlockRe, '\n');
    for (const [, rawTarget] of strippedBody.matchAll(/\]\(([^)]+)\)/g)) {
      if (/^(https?:|mailto:|#)/.test(rawTarget)) continue;
      const cleanTarget = decodeURIComponent(rawTarget.split('#')[0]);
      if (!cleanTarget) continue;
      const resolved = path.resolve(ROOT, path.dirname(rel), cleanTarget);
      const relFromRoot = path.relative(ROOT, resolved);
      assert(
        !relFromRoot.startsWith('..') && !path.isAbsolute(relFromRoot),
        `Relative link escapes repository root in ${rel} -> ${rawTarget}`
      );
      assert(fs.existsSync(resolved) && fs.statSync(resolved).isFile(), `Broken link in ${rel} -> ${rawTarget}`);
      checkedLinks++;
    }
  }

  // 7. High-coverage formal state-machine invariants across TWO orthogonal subspaces (609,280 combinations)
  let subspaceA = 0;
  let subspaceB = 0;

  // Subspace A: Publisher artifact & gating subspace (2 * 7 * 5 * 4096 = 286,720 combinations)
  for (const ed of ['Core', 'Strict']) {
    for (const [p] of DATA.options[1][1]) {
      for (const [r] of DATA.options[2][1]) {
        for (let x = 0; x < 4096; x++) {
          const a = {
            role: 'publish',
            purpose: p,
            route: r,
            consent: x & 1 ? 'yes' : 'no',
            ready: x & 2 ? 'yes' : 'no',
            binary: !!(x & 4),
            model: !!(x & 8),
            weights: !!(x & 16),
            adapter: !!(x & 32),
            bundle: !!(x & 64),
            internal: !!(x & 128),
            paper: !!(x & 256),
            source: !!(x & 512),
            generator: !!(x & 1024),
            api: !!(x & 2048)
          };
          const b = assess(ed, a);
          const has = (k) => b.reasons.includes(k);
          assert.equal(has('gate'), a.model || a.weights || a.adapter || a.bundle || a.internal || (ed === 'Strict' && a.generator));
          assert.equal(has('missing'), has('gate') && a.consent === 'no');
          assert.equal(has('src'), a.source || a.binary || a.generator);
          assert.equal(has('model'), a.weights || (a.model && !a.adapter));
          assert.equal(has('adapter'), a.adapter);
          assert.equal(b.status === 4, ['mixed', 'target'].includes(p) || r === 'store' || (ed === 'Strict' && r === 'limited'));
          assert(b.reasons.length >= 1 && b.reasons.every((k) => Object.hasOwn(DATA.messages, k)));
          subspaceA++;
        }
      }
    }
  }

  // Subspace B: §7 Output, Role, Handoff, Rights & Cross-Edition Monotonicity subspace
  // (4 roles * 7 purposes * 5 routes * 6 resultKinds * 4 handoffs * 3 rights * 16 flags = 161,280 pairs => 322,560 evals)
  for (const role of ['read', 'receive', 'use', 'publish']) {
    for (const [p] of DATA.options[1][1]) {
      for (const [r] of DATA.options[2][1]) {
        for (const [o] of DATA.options[3][1]) {
          for (const [d] of DATA.options[4][1]) {
            for (const [rights] of DATA.options[5][1]) {
              for (let x = 0; x < 16; x++) {
                const a = {
                  role,
                  purpose: p,
                  route: r,
                  resultKind: o,
                  handoff: d,
                  rights,
                  consent: x & 1 ? 'yes' : 'no',
                  ready: x & 2 ? 'yes' : 'no',
                  program: !!(x & 4),
                  integrate: !!(x & 8)
                };
                const rc = assess('Core', a);
                const rs = assess('Strict', a);
                subspaceB += 2;

                // Cross-edition severity monotonicity invariant: Strict must NEVER be more permissive than Core!
                assert(
                  rs.status >= rc.status,
                  `Severity inversion (Strict ${rs.status} < Core ${rc.status}) for ${JSON.stringify(a)}`
                );

                for (const [ed, res] of [['Core', rc], ['Strict', rs]]) {
                  assert(res.reasons.length >= 1 && res.reasons.every((k) => Object.hasOwn(DATA.messages, k)));
                  const strict = ed === 'Strict';
                  const covered = o === 'copy' || (strict && ['editor', 'compiler', 'chat'].includes(o));
                  if (o !== 'none' && o !== 'maybe') {
                    assert(res.reasons.includes(covered ? 'out' : 'ind'), `${ed} §7 output coverage mismatch for ${o}`);
                  }
                  if (p === 'accident') {
                    assert(res.status >= 2, `${ed} unresolved accidental training sample must be >= 2`);
                  }
                }
              }
            }
          }
        }
      }
    }
  }

  // 8. Bidirectional completeness and digest check for validation/SHA256SUMS
  const sumLines = read('validation/SHA256SUMS').trim().split('\n');
  const expectedTracked = allRepoFiles.filter((f) => f !== 'validation/SHA256SUMS');
  assert.equal(sumLines.length, expectedTracked.length, `SHA256SUMS count (${sumLines.length}) != repo file count (${expectedTracked.length})`);
  const seenFiles = new Set();
  for (const line of sumLines) {
    const parts = line.split('  ');
    assert.equal(parts.length, 2, `Malformed SHA256SUMS line: ${line}`);
    const [digest, rel] = parts;
    assert(!seenFiles.has(rel), `Duplicate SHA256SUMS entry: ${rel}`);
    seenFiles.add(rel);
    assert(allRepoFiles.includes(rel), `SHA256SUMS references non-existent file: ${rel}`);
    assert.equal(digest, sha(rel), `SHA-256 mismatch for ${rel}`);
  }

  // 9. Offline installer regression suite against docs/普通开发者指南.md
  const installerReport = await runInstallerTests();

  console.log(JSON.stringify({
    version: DATA.version,
    scenarios: cases.length,
    combinations: subspaceA + subspaceB,
    subspace_publish: subspaceA,
    subspace_outputs_and_monotonicity: subspaceB,
    downloads: expectedDownloads,
    markdown_links_verified: checkedLinks,
    checksums: seenFiles.size,
    pure_lf_bom_free_files: allRepoFiles.length,
    installer_shells: installerReport.shells,
    installer_cases: installerReport.cases
  }));
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
