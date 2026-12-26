#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const T = require('../src/templates.cjs');
const { ENGINE_META, createAssess, createFileSynthesizer } = require('../src/engine.cjs');

const ROOT = path.resolve(__dirname, '..');
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

function assertCleanUtf8Lf(relPath, text) {
  if (text.charCodeAt(0) === 0xfeff) {
    throw new Error(`UTF-8 BOM detected in generated artifact ${relPath}`);
  }
  if (text.includes('\r')) {
    throw new Error(`CRLF detected in generated artifact ${relPath}; all artifacts must be pure LF`);
  }
}

function buildAllInMemory() {
  const lawsRaw = fs.readFileSync(path.join(ROOT, 'src/laws.json'), 'utf8').replace(/\r\n/g, '\n');
  const lawsSpec = JSON.parse(lawsRaw);
  const portalTpl = fs.readFileSync(path.join(ROOT, 'src/portal.html'), 'utf8').replace(/\r\n/g, '\n');

  const files = new Map();
  const editionLawsMap = {};
  const editionShas = {};

  for (const ed of lawsSpec.editions) {
    const edLaws = T.buildEditionLaws(lawsSpec, ed);
    editionLawsMap[ed] = edLaws;
    const zh = T.formatSingleLangLicense(ed, lawsSpec.version, edLaws, 0);
    const en = T.formatSingleLangLicense(ed, lawsSpec.version, edLaws, 1);
    const full = zh + '\n' + en;
    const sha = sha256(Buffer.from(full, 'utf8'));
    editionShas[ed] = sha;

    files.set(`${ed}/LICENSE.zh-CN.md`, zh);
    files.set(`${ed}/LICENSE.en.md`, en);
    files.set(`${ed}/LICENSE`, full);
    files.set(`${ed}/NOTICE`, T.renderEditionNotice(ed, lawsSpec));
    files.set(`${ed}/README.md`, T.renderEditionReadme(ed, lawsSpec, sha));
    files.set(`${ed}/KIT.md`, T.renderKitMd());
    files.set(`${ed}/badge.svg`, T.renderBadgeSvg(ed, lawsSpec.version));
    files.set(`${ed}/templates/ACCEPT.md`, T.renderAcceptMd(ed, lawsSpec, sha));
    files.set(`${ed}/templates/CONTRIBUTING.md`, T.renderContributingMd(ed, lawsSpec));
    files.set(`${ed}/templates/HEADER.txt`, T.renderHeaderTxt(ed, lawsSpec));
    files.set(`${ed}/templates/MANIFEST.json`, T.renderManifestJson(ed, lawsSpec, sha));
    files.set(`${ed}/templates/MODEL.md`, T.renderModelMd(ed, lawsSpec));
    files.set(`${ed}/templates/RECORD.json`, T.renderRecordJson(ed, lawsSpec, sha));
    files.set(`${ed}/templates/robots.txt.example`, T.renderRobotsExample());
    files.set(`${ed}/templates/tdmrep.json`, T.renderTdmRepJson(ed, lawsSpec));
    files.set(`${ed}/templates/CLAUDE.md.example`, T.renderClaudeMdExample(ed, lawsSpec));
  }

  // Root governance artifacts (repository itself adopts Strict)
  files.set('LICENSE', files.get('Strict/LICENSE'));
  files.set('NOTICE', T.renderRootNotice(lawsSpec));
  files.set('KIT.md', T.renderKitMd());
  files.set('README.md', T.renderRootReadmeZh(lawsSpec));
  files.set('README.en.md', T.renderRootReadmeEn(lawsSpec));

  // Build compact offline assets map (excluding the 6 LICENSE* texts which are synthesized losslessly from DATA.laws)
  const assets = {};
  for (const ed of lawsSpec.editions) {
    for (const [f] of [...ENGINE_META.files, ...ENGINE_META.templates]) {
      const key = `${ed}/${f}`;
      if (/\/(LICENSE|LICENSE\.zh-CN\.md|LICENSE\.en\.md)$/.test(key)) continue;
      if (!files.has(key)) {
        throw new Error(`Missing generated template file for offline asset map: ${key}`);
      }
      assets[key] = files.get(key);
    }
  }

  const DATA = {
    version: lawsSpec.version,
    date: lawsSpec.date,
    shas: editionShas,
    repos: {
      github: 'https://github.com/MuheStudio/ANTI-AI-HEG',
      cnb: 'https://cnb.cool/muhestudio/ANTI-AI-HEG'
    },
    marker: lawsSpec.marker,
    markerExplainZh: lawsSpec.markerExplainZh,
    markerExplainEn: lawsSpec.markerExplainEn,
    laws: editionLawsMap,
    ...ENGINE_META,
    assets
  };

  const shortVer = lawsSpec.version.replace(/-draft$/i, '-D').toUpperCase();
  const engineEmbed = [
    '// BEGIN_EMBEDDED_ENGINE',
    'const DATA=' + JSON.stringify(DATA) + ';',
    'const createAssess=' + createAssess.toString() + ';',
    'const createFileSynthesizer=' + createFileSynthesizer.toString() + ';',
    'const assess=createAssess(DATA);',
    'const resolveAsset=createFileSynthesizer(DATA);',
    '// END_EMBEDDED_ENGINE'
  ].join('\n');

  if (!portalTpl.includes('/*__ENGINE_DATA_AND_CORE__*/')) {
    throw new Error('src/portal.html missing /*__ENGINE_DATA_AND_CORE__*/ placeholder');
  }
  const indexHtml = portalTpl
    .replace('__SHORT_VER__', shortVer)
    .replace('/*__ENGINE_DATA_AND_CORE__*/', () => engineEmbed);
  files.set('index.html', indexHtml);

  for (const [rel, content] of files.entries()) {
    assertCleanUtf8Lf(rel, content);
  }
  return { files, editionShas, DATA };
}

function listAllRepoFiles(dir = ROOT, prefix = '') {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const out = [];
  for (const ent of entries) {
    if (ent.name === '.git') continue;
    const rel = prefix ? `${prefix}/${ent.name}` : ent.name;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      out.push(...listAllRepoFiles(full, rel));
    } else if (ent.isFile()) {
      out.push(rel);
    }
  }
  return out.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

function computeSha256Sums(overlayMap = null) {
  const diskFiles = new Set(listAllRepoFiles());
  if (overlayMap) {
    for (const k of overlayMap.keys()) diskFiles.add(k);
  }
  diskFiles.delete('validation/SHA256SUMS');
  const sorted = [...diskFiles].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const lines = sorted.map((rel) => {
    const buf = overlayMap && overlayMap.has(rel)
      ? Buffer.from(overlayMap.get(rel), 'utf8')
      : fs.readFileSync(path.join(ROOT, rel));
    return `${sha256(buf)}  ${rel}`;
  });
  return lines.join('\n') + '\n';
}

function normalizeExistingLfAndStripBom() {
  for (const rel of listAllRepoFiles()) {
    const full = path.join(ROOT, rel);
    let raw = fs.readFileSync(full);
    let dirty = false;
    if (raw.length >= 3 && raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf) {
      raw = raw.subarray(3);
      dirty = true;
    }
    if (raw.includes(0x0d)) {
      raw = Buffer.from(raw.toString('utf8').replace(/\r\n/g, '\n').replace(/\r/g, '\n'), 'utf8');
      dirty = true;
    }
    if (dirty) fs.writeFileSync(full, raw);
  }
}

function main() {
  const checkOnly = process.argv.includes('--check');
  const { files, editionShas } = buildAllInMemory();

  if (checkOnly) {
    const diffs = [];
    for (const [rel, expected] of files.entries()) {
      const full = path.join(ROOT, rel);
      if (!fs.existsSync(full)) {
        diffs.push(`missing generated file: ${rel}`);
        continue;
      }
      const actual = fs.readFileSync(full, 'utf8');
      if (actual !== expected) {
        diffs.push(`out-of-sync generated file: ${rel}`);
      }
    }
    const expectedSums = computeSha256Sums(null);
    const sumsPath = path.join(ROOT, 'validation/SHA256SUMS');
    if (!fs.existsSync(sumsPath) || fs.readFileSync(sumsPath, 'utf8') !== expectedSums) {
      diffs.push('out-of-sync validation/SHA256SUMS');
    }
    if (diffs.length) {
      console.error('SSOT check failed:\n - ' + diffs.join('\n - '));
      process.exit(1);
    }
    console.log(JSON.stringify({ ssot_in_sync: true, shas: editionShas }));
    return;
  }

  normalizeExistingLfAndStripBom();
  for (const [rel, content] of files.entries()) {
    const full = path.join(ROOT, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, Buffer.from(content, 'utf8'));
  }
  const sums = computeSha256Sums(null);
  fs.writeFileSync(path.join(ROOT, 'validation/SHA256SUMS'), Buffer.from(sums, 'utf8'));
  console.log(JSON.stringify({
    version: JSON.parse(fs.readFileSync(path.join(ROOT, 'src/laws.json'), 'utf8')).version,
    built_files: files.size,
    index_html_bytes: Buffer.byteLength(files.get('index.html'), 'utf8'),
    shas: editionShas,
    sha256sums_entries: sums.trim().split('\n').length
  }, null, 2));
}

if (require.main === module) {
  main();
}

module.exports = { buildAllInMemory, listAllRepoFiles, computeSha256Sums };
