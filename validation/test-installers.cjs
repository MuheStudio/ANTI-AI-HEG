#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');

function spawnAsync(cmd, args, opts = {}) {
  const { timeout = 20000, ...spawnOpts } = opts;
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { ...spawnOpts, stdio: ['ignore', 'pipe', 'pipe'] });
    const outChunks = [];
    const errChunks = [];
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, timeout);
    child.stdout.on('data', (d) => outChunks.push(d));
    child.stderr.on('data', (d) => errChunks.push(d));
    child.once('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.once('close', (code) => {
      clearTimeout(timer);
      resolve({
        status: timedOut ? null : code,
        timedOut,
        stdout: Buffer.concat(outChunks).toString('utf8'),
        stderr: Buffer.concat(errChunks).toString('utf8')
      });
    });
  });
}

function extractFencedBlock(markdown, lang) {
  const re = new RegExp('(?:^|\\n)~~~' + lang + '\\n([\\s\\S]*?)\\n~~~(?=\\n|$)');
  const m = markdown.match(re);
  assert(m && m[1], `Missing ~~~${lang} installer block in docs/普通开发者指南.md`);
  return m[1];
}

function verifyStaticInstallerGuards(bashBlock, psBlock) {
  assert(bashBlock.includes('REVISION="<40-hex-commit-sha>"'), 'Bash installer missing REVISION placeholder');
  assert(bashBlock.includes('EDITION="Core"'), 'Bash installer missing EDITION default');
  assert(bashBlock.includes('LicenseRef-ANTI-AI-HEG-${EDITION}-1.2'), 'Bash installer missing 1.2 LicenseRef check');
  assert(bashBlock.includes('This project involves LLM research.'), 'Bash installer missing mandatory research marker check');
  assert(bashBlock.includes('0xef') && bashBlock.includes('0xbb') && bashBlock.includes('0xbf'), 'Bash installer missing UTF-8 BOM rejection');
  assert(bashBlock.includes('0x0d'), 'Bash installer missing CR/CRLF rejection');
  assert(bashBlock.includes('mv -n'), 'Bash installer missing non-clobbering mv -n');
  assert(bashBlock.includes('ANTI_AI_HEG_RAW_BASE'), 'Bash installer missing ANTI_AI_HEG_RAW_BASE override');

  assert(psBlock.includes('$Revision = "<40-hex-commit-sha>"'), 'PowerShell installer missing $Revision placeholder');
  assert(psBlock.includes('$Edition = "Core"'), 'PowerShell installer missing $Edition default');
  assert(psBlock.includes('LicenseRef-ANTI-AI-HEG-$Edition-1.2'), 'PowerShell installer missing 1.2 LicenseRef check');
  assert(psBlock.includes('^[0-9a-f]{40}$'), 'PowerShell installer missing 40-hex SHA regex');
  assert(psBlock.includes('This project involves LLM research.'), 'PowerShell installer missing mandatory research marker check');
  assert(psBlock.includes('0xEF') && psBlock.includes('0xBB') && psBlock.includes('0xBF'), 'PowerShell installer missing UTF-8 BOM rejection');
  assert(psBlock.includes('[byte]13'), 'PowerShell installer missing CR/CRLF rejection');
  assert(psBlock.includes('ANTI_AI_HEG_RAW_BASE'), 'PowerShell installer missing ANTI_AI_HEG_RAW_BASE override');
}

function runEmbeddedNodeValidatorTests(bashBlock, fixtures) {
  const m = bashBlock.match(/node - "\$TMP" "\$EXPECTED_REF" <<'NODE'\n([\s\S]*?)\nNODE/);
  assert(m && m[1], 'Could not extract embedded Node validator from Bash installer');
  const validatorScript = m[1];
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'anti-ai-heg-nodeval-'));
  try {
    const runCase = (name, buf, expectedRef) => {
      const f = path.join(tmpDir, name);
      fs.writeFileSync(f, buf);
      return spawnSync(process.execPath, ['-', f, expectedRef], {
        input: validatorScript,
        encoding: 'utf8',
        timeout: 10000
      });
    };

    assert.equal(runCase('valid-core', fixtures.coreBytes, 'LicenseRef-ANTI-AI-HEG-Core-1.2').status, 0, 'Embedded Node validator rejected valid Core/LICENSE');
    assert.equal(runCase('valid-strict', fixtures.strictBytes, 'LicenseRef-ANTI-AI-HEG-Strict-1.2').status, 0, 'Embedded Node validator rejected valid Strict/LICENSE');
    assert.notEqual(runCase('bom-core', fixtures.bomCore, 'LicenseRef-ANTI-AI-HEG-Core-1.2').status, 0, 'Embedded Node validator failed to reject UTF-8 BOM');
    assert.notEqual(runCase('crlf-core', fixtures.crlfCore, 'LicenseRef-ANTI-AI-HEG-Core-1.2').status, 0, 'Embedded Node validator failed to reject CRLF');
    assert.notEqual(runCase('wrong-ref', fixtures.strictBytes, 'LicenseRef-ANTI-AI-HEG-Core-1.2').status, 0, 'Embedded Node validator failed to reject mismatched LicenseRef');
    assert.notEqual(runCase('no-marker', fixtures.noMarkerCore, 'LicenseRef-ANTI-AI-HEG-Core-1.2').status, 0, 'Embedded Node validator failed to reject missing research marker');
    return 6;
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function detectPowerShellBin() {
  const candidates = process.platform === 'win32'
    ? ['powershell.exe', 'pwsh.exe']
    : ['pwsh'];
  for (const bin of candidates) {
    const r = spawnSync(bin, ['-NoProfile', '-NonInteractive', '-Command', '$PSVersionTable.PSVersion.Major'], {
      encoding: 'utf8',
      timeout: 8000
    });
    if (r.status === 0) return bin;
  }
  return null;
}

function detectPosixBashBin() {
  if (process.platform !== 'win32') {
    for (const bin of ['/bin/bash', 'bash']) {
      const r = spawnSync(bin, ['-c', 'command -v curl >/dev/null && command -v node >/dev/null && command -v mktemp >/dev/null'], {
        encoding: 'utf8',
        timeout: 8000
      });
      if (r.status === 0) return bin;
    }
    return null;
  }
  const gitBashCandidates = [
    'C:\\Program Files\\Git\\bin\\bash.exe',
    'C:\\Program Files (x86)\\Git\\bin\\bash.exe'
  ];
  const nodeDir = path.dirname(process.execPath);
  for (const bin of gitBashCandidates) {
    if (!fs.existsSync(bin)) continue;
    const r = spawnSync(bin, ['-c', 'command -v curl >/dev/null && command -v node >/dev/null && command -v mktemp >/dev/null'], {
      env: { ...process.env, PATH: `${nodeDir};${process.env.PATH || ''}` },
      encoding: 'utf8',
      timeout: 8000
    });
    if (r.status === 0) return bin;
  }
  return null;
}

function assertNoLeftoverTempFiles(dir) {
  const leftovers = fs.readdirSync(dir).filter((n) => n.startsWith('.anti-ai-heg'));
  assert.deepEqual(leftovers, [], `Installer left temporary files behind: ${leftovers.join(', ')}`);
}

async function runShellSuite(label, execCaseFn, baseUrl, fixtures) {
  const validSha = 'a'.repeat(40);
  const rootTmp = fs.mkdtempSync(path.join(os.tmpdir(), `anti-ai-heg-${label}-`));
  let executed = 0;
  const subDir = (name) => {
    const d = path.join(rootTmp, name);
    fs.mkdirSync(d, { recursive: true });
    return d;
  };

  try {
    // 1. Valid Core install
    const d1 = subDir('valid-core');
    const r1 = await execCaseFn({ cwd: d1, rev: validSha, edition: 'Core', rawBase: `${baseUrl}/valid` });
    assert.equal(r1.status, 0, `${label} valid Core failed: ${r1.stderr || r1.stdout}`);
    assert(fs.readFileSync(path.join(d1, 'LICENSE')).equals(fixtures.coreBytes), `${label} installed Core/LICENSE byte mismatch`);
    assertNoLeftoverTempFiles(d1);
    executed++;

    // 2. Non-clobbering protection on pre-existing LICENSE
    const sentinel = Buffer.from('PRE_EXISTING_LICENSE_DO_NOT_CLOBBER\n', 'utf8');
    fs.writeFileSync(path.join(d1, 'LICENSE'), sentinel);
    const r2 = await execCaseFn({ cwd: d1, rev: validSha, edition: 'Core', rawBase: `${baseUrl}/valid` });
    assert.notEqual(r2.status, 0, `${label} failed to reject overwriting existing LICENSE`);
    assert(fs.readFileSync(path.join(d1, 'LICENSE')).equals(sentinel), `${label} modified existing LICENSE`);
    assertNoLeftoverTempFiles(d1);
    executed++;

    // 3. Valid Strict install
    const d3 = subDir('valid-strict');
    const r3 = await execCaseFn({ cwd: d3, rev: validSha, edition: 'Strict', rawBase: `${baseUrl}/valid` });
    assert.equal(r3.status, 0, `${label} valid Strict failed: ${r3.stderr || r3.stdout}`);
    assert(fs.readFileSync(path.join(d3, 'LICENSE')).equals(fixtures.strictBytes), `${label} installed Strict/LICENSE byte mismatch`);
    assertNoLeftoverTempFiles(d3);
    executed++;

    // 4. Reject non-40-hex revision (branch name)
    const d4 = subDir('bad-sha');
    const r4 = await execCaseFn({ cwd: d4, rev: 'main', edition: 'Core', rawBase: `${baseUrl}/valid` });
    assert.notEqual(r4.status, 0, `${label} failed to reject non-SHA revision`);
    assert(!fs.existsSync(path.join(d4, 'LICENSE')), `${label} wrote LICENSE despite invalid SHA`);
    assertNoLeftoverTempFiles(d4);
    executed++;

    // 5. Reject UTF-8 BOM payload
    const d5 = subDir('bom');
    const r5 = await execCaseFn({ cwd: d5, rev: validSha, edition: 'Core', rawBase: `${baseUrl}/bom` });
    assert.notEqual(r5.status, 0, `${label} failed to reject UTF-8 BOM payload`);
    assert(!fs.existsSync(path.join(d5, 'LICENSE')), `${label} wrote LICENSE with UTF-8 BOM`);
    assertNoLeftoverTempFiles(d5);
    executed++;

    // 6. Reject CRLF payload
    const d6 = subDir('crlf');
    const r6 = await execCaseFn({ cwd: d6, rev: validSha, edition: 'Core', rawBase: `${baseUrl}/crlf` });
    assert.notEqual(r6.status, 0, `${label} failed to reject CRLF payload`);
    assert(!fs.existsSync(path.join(d6, 'LICENSE')), `${label} wrote LICENSE with CRLF`);
    assertNoLeftoverTempFiles(d6);
    executed++;

    // 7. Reject mismatched edition LicenseRef
    const d7 = subDir('wrongref');
    const r7 = await execCaseFn({ cwd: d7, rev: validSha, edition: 'Core', rawBase: `${baseUrl}/wrongref` });
    assert.notEqual(r7.status, 0, `${label} failed to reject mismatched LicenseRef`);
    assert(!fs.existsSync(path.join(d7, 'LICENSE')), `${label} wrote mismatched LICENSE`);
    assertNoLeftoverTempFiles(d7);
    executed++;

    // 8. Reject missing research marker
    const d8 = subDir('nomarker');
    const r8 = await execCaseFn({ cwd: d8, rev: validSha, edition: 'Core', rawBase: `${baseUrl}/nomarker` });
    assert.notEqual(r8.status, 0, `${label} failed to reject missing research marker`);
    assert(!fs.existsSync(path.join(d8, 'LICENSE')), `${label} wrote LICENSE missing research marker`);
    assertNoLeftoverTempFiles(d8);
    executed++;

    return executed;
  } finally {
    fs.rmSync(rootTmp, { recursive: true, force: true });
  }
}

async function runInstallerTests() {
  const guide = fs.readFileSync(path.join(ROOT, 'docs/普通开发者指南.md'), 'utf8');
  const bashBlock = extractFencedBlock(guide, 'bash');
  const psBlock = extractFencedBlock(guide, 'powershell');
  verifyStaticInstallerGuards(bashBlock, psBlock);

  const coreBytes = fs.readFileSync(path.join(ROOT, 'Core/LICENSE'));
  const strictBytes = fs.readFileSync(path.join(ROOT, 'Strict/LICENSE'));
  const coreText = coreBytes.toString('utf8');
  const fixtures = {
    coreBytes,
    strictBytes,
    bomCore: Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), coreBytes]),
    crlfCore: Buffer.from(coreText.replace(/\n/g, '\r\n'), 'utf8'),
    noMarkerCore: Buffer.from(coreText.replaceAll('This project involves LLM research.', 'Marker stripped.'), 'utf8')
  };

  let totalCases = runEmbeddedNodeValidatorTests(bashBlock, fixtures);
  const shellsTested = ['embedded-node'];

  const routes = new Map([
    ['/valid/Core/LICENSE', fixtures.coreBytes],
    ['/valid/Strict/LICENSE', fixtures.strictBytes],
    ['/bom/Core/LICENSE', fixtures.bomCore],
    ['/crlf/Core/LICENSE', fixtures.crlfCore],
    ['/wrongref/Core/LICENSE', fixtures.strictBytes],
    ['/nomarker/Core/LICENSE', fixtures.noMarkerCore]
  ]);

  const server = http.createServer((req, res) => {
    const payload = routes.get(req.url);
    if (!payload) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Length': payload.length });
    res.end(payload);
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const childBaseEnv = {
    ...process.env,
    NO_PROXY: '127.0.0.1,localhost',
    no_proxy: '127.0.0.1,localhost',
    MSYS_NO_PATHCONV: '1',
    MSYS2_ARG_CONV_EXCL: '*'
  };

  try {
    const psBin = detectPowerShellBin();
    if (process.platform === 'win32') {
      assert(psBin, 'PowerShell must be available on Windows to test PowerShell installer');
    }
    if (psBin) {
      totalCases += await runShellSuite(
        'powershell',
        ({ cwd, rev, edition, rawBase }) => {
          const script = '$ProgressPreference = "SilentlyContinue"\n' + psBlock
            .replace('$Revision = "<40-hex-commit-sha>"', `$Revision = "${rev}"`)
            .replace('$Edition = "Core"', `$Edition = "${edition}"`);
          const encoded = Buffer.from(script, 'utf16le').toString('base64');
          return spawnAsync(psBin, ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded], {
            cwd,
            env: { ...childBaseEnv, ANTI_AI_HEG_RAW_BASE: rawBase },
            timeout: 20000
          });
        },
        baseUrl,
        fixtures
      );
      shellsTested.push('powershell');
    }

    const bashBin = detectPosixBashBin();
    if (process.platform !== 'win32') {
      assert(bashBin, 'POSIX bash + curl + mktemp must be available on non-Windows to test Bash installer');
    }
    if (bashBin) {
      totalCases += await runShellSuite(
        'bash',
        ({ cwd, rev, edition, rawBase }) => {
          const nodeDir = path.dirname(process.execPath);
          const pathSep = process.platform === 'win32' ? ';' : ':';
          const script = bashBlock
            .replace('REVISION="<40-hex-commit-sha>"', `REVISION="${rev}"`)
            .replace('EDITION="Core"', `EDITION="${edition}"`);
          return spawnAsync(bashBin, ['-c', script], {
            cwd,
            env: {
              ...childBaseEnv,
              ANTI_AI_HEG_RAW_BASE: rawBase,
              PATH: `${nodeDir}${pathSep}${process.env.PATH || ''}`
            },
            timeout: 20000
          });
        },
        baseUrl,
        fixtures
      );
      shellsTested.push('bash');
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  return { shells: shellsTested, cases: totalCases };
}

if (require.main === module) {
  runInstallerTests()
    .then((res) => console.log(JSON.stringify(res)))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}

module.exports = { runInstallerTests };
