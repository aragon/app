'use strict';
// The reverse of prepare-publish.cjs: takes the files read from a canvas and makes design/canvas/ match them, so a
// designer's changes on the canvas show up as a git diff.
//
// <folder> holds the canvas's own files as read from it (everything under project/ except project/ds/, the kit).
// Every image url recorded in the canvas's record goes back to the image's path. A .dc.html file that is in
// design/canvas/ and not in <folder> was deleted on the canvas. Images are not copied back.
//
// The base is the last commit the canvas held as it is: the commit in its published.json, which every publish writes
// (Create, Update, a refresh) and a save never moves, since a save writes nothing to the canvas; or the last commit of
// the record after it, when that save left the canvas holding exactly what it committed. A canvas published before
// published.json existed falls back to the last commit of the record, else the record's sourceCommit. If
// the branch did not change design/canvas since the base, the canvas's files are written as they are. If it did,
// each file is decided three ways: a file only one side changed takes that side, a file both changed is merged with
// `git merge-file`, and canvas.json (frame positions, rewritten whole by the canvas editor) keeps the branch's
// version. A file both changed in the same lines, or deleted on one side and changed on the other, is a conflict: it
// stays as the branch has it, and the canvas's version goes to <folder>/conflicts/, emptied at the start of each run.
// No file is ever written with conflict markers.
//
// Exit codes: 0 done; 1 refused or failed (uncommitted changes in design/canvas/, no record, no base, not a canvas's
// files); 2 an upload the record does not know (an image added on the canvas), nothing written: save that image under
// design/canvas/assets/, record it with record-assets.cjs, and run this again; 3 conflicts, everything else written.
//
//   node design/publish/pull-canvas.cjs <folder> [canvas name, default: prototypes]
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const {
    REPO,
    STAMP,
    die,
    digestFolder,
    gitIn,
    isImage,
    pointerFile,
} = require('./paths.cjs');

const CANVAS_DIR = 'design/canvas';
// published.json is the canvas's record of its last publish, not a prototype file.
const isText = (file) => /\.(dc\.html|css|json)$/.test(file) && file !== STAMP;

// What happens to one file, from its text on the canvas, at the base and on the branch (null: no such file).
const decide = (file, canvas, base, branch) => {
    if (canvas === branch) {
        return { action: 'same' };
    }
    if (branch === base) {
        if (canvas === null) {
            return { action: 'deleted' };
        }
        return { action: branch === null ? 'added' : 'updated' };
    }
    if (canvas === base) {
        const why =
            base === null
                ? 'added on the branch'
                : branch === null
                  ? 'deleted on the branch'
                  : 'changed on the branch only';
        return { action: 'kept', why };
    }
    if (canvas !== null && base !== null && branch !== null) {
        return file === 'canvas.json'
            ? {
                  action: 'kept',
                  why: "the branch's layout, changed on both sides: run layout-canvas.cjs",
              }
            : { action: 'merge' };
    }
    const why =
        canvas === null
            ? 'deleted on the canvas, changed on the branch'
            : branch === null
              ? 'changed on the canvas, deleted on the branch'
              : 'added on both sides';
    return { action: 'conflict', why };
};

// `git merge-file`: the branch's changes since the base, merged into the canvas's text. conflicts > 0: not merged.
const mergeFile = (canvas, base, branch) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pull-canvas-'));
    try {
        const files = { canvas, base, branch };
        for (const [name, text] of Object.entries(files)) {
            fs.writeFileSync(path.join(dir, name), text);
        }
        const result = spawnSync(
            'git',
            [
                'merge-file',
                '-p',
                ...Object.keys(files).map((name) => path.join(dir, name)),
            ],
            { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 },
        );
        // A negative exit (an error) arrives as 128 and up; 1 to 127 counts the conflicts.
        if (result.status === null || result.status > 127) {
            throw new Error(`git merge-file failed: ${result.stderr}`);
        }
        return { text: result.stdout, conflicts: result.status };
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
};

// Whether the canvas held exactly `commit`'s design/canvas when the record in that commit took the canvas's
// fingerprint (canvas-digest.cjs --record, Save step 6): the commit's files, image paths swapped for their uploads as
// prepare-publish.cjs does, fingerprinted the same way. Not after a save that kept, merged or left a file in conflict.
const heldExactly = (repo, commit, where) => {
    let saved;
    try {
        saved = JSON.parse(gitIn(repo, 'show', `${commit}:${where}`));
    } catch {
        return false;
    }
    if (!saved.canvasDigest) {
        return false;
    }
    const byLength = Object.entries(saved.assets ?? {}).sort(
        ([a], [b]) => b.length - a.length,
    );
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pull-canvas-held-'));
    try {
        for (const line of gitIn(repo, 'ls-tree', commit, `${CANVAS_DIR}/`)
            .split('\n')
            .filter(Boolean)) {
            const [meta, file] = line.split('\t');
            if (!meta.includes(' blob ') || isImage(file)) {
                continue;
            }
            let text = gitIn(repo, 'show', `${commit}:${file}`);
            for (const [imagePath, { url }] of byLength) {
                text = text.split(imagePath).join(url);
            }
            fs.writeFileSync(path.join(dir, path.posix.basename(file)), text);
        }
        return digestFolder(dir) === saved.canvasDigest;
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
};

// The commit the canvas's files last came from, and where that was read.
const findBase = ({ repo, recordFile, record, name, root }) => {
    const stamp = path.join(root, STAMP);
    const published = fs.existsSync(stamp)
        ? JSON.parse(fs.readFileSync(stamp, 'utf8')).commit
        : undefined;
    if (name === 'prototypes' && !published) {
        throw new Error(
            `${stamp} does not exist: read project/${STAMP} from the canvas with the other files`,
        );
    }
    const where = path.relative(repo, recordFile);
    const lastSave = gitIn(
        repo,
        'log',
        '-1',
        '--format=%H',
        '--',
        where,
    ).trim();
    if (published) {
        const savedSince =
            lastSave &&
            lastSave !== published &&
            spawnSync(
                'git',
                ['merge-base', '--is-ancestor', published, lastSave],
                { cwd: repo },
            ).status === 0;
        if (savedSince && heldExactly(repo, lastSave, where)) {
            return {
                base: lastSave,
                from: `the last commit of ${where}, a save after the canvas's ${STAMP} that left the canvas as it committed`,
            };
        }
        return { base: published, from: `the canvas's ${STAMP}` };
    }
    if (lastSave) {
        return {
            base: lastSave,
            from: `the last commit of ${where} (the canvas has no ${STAMP})`,
        };
    }
    if (!record.sourceCommit) {
        throw new Error(
            `${where} has no sourceCommit and was never committed: there is no base (RUNBOOK.md, "A lost record")`,
        );
    }
    return {
        base: record.sourceCommit,
        from: `sourceCommit in ${where} (a first save)`,
    };
};

// Makes design/canvas/ in `repo` match the canvas's files in `folder`. Throws when it refuses; writes nothing when
// `unknown` is not empty.
const pull = ({ repo, folder, name = 'prototypes' }) => {
    const recordFile = pointerFile(name, path.join(repo, 'design'));
    if (!fs.existsSync(recordFile)) {
        throw new Error(
            `${path.relative(repo, recordFile)} does not exist: there is no record of this canvas here (RUNBOOK.md, "A lost record")`,
        );
    }
    const record = JSON.parse(fs.readFileSync(recordFile, 'utf8'));
    // Inside <folder> either way; a file left from an earlier run must not pass for one of this run.
    const conflictsDir = path.join(folder, 'conflicts');
    fs.rmSync(conflictsDir, { recursive: true, force: true });
    const root = fs.existsSync(path.join(folder, 'project'))
        ? path.join(folder, 'project')
        : folder;
    const pulled = fs
        .readdirSync(root)
        .filter(
            (file) =>
                isText(file) && fs.statSync(path.join(root, file)).isFile(),
        );
    if (!pulled.includes('canvas.json')) {
        throw new Error(
            `${root} has no canvas.json: it does not look like a canvas's files`,
        );
    }
    // Only the files directly in design/canvas/ are written; an image saved under assets/ for exit code 2 is fine.
    const dirty = gitIn(
        repo,
        'status',
        '--porcelain',
        '--untracked-files=all',
        '--',
        `:(glob)${CANVAS_DIR}/*`,
    ).trimEnd();
    if (dirty) {
        throw new Error(
            `design/canvas/ has uncommitted changes, which the pull would overwrite. Commit or discard them first:\n${dirty}`,
        );
    }

    const pathOfUrl = Object.fromEntries(
        Object.entries(record.assets ?? {}).map(([canvasPath, { url }]) => [
            url,
            canvasPath,
        ]),
    );
    const unknown = new Set();
    const onCanvas = new Map();
    for (const file of pulled) {
        const text = fs
            .readFileSync(path.join(root, file), 'utf8')
            .replace(/\/_blob\/[\w-]+/g, (url) => {
                if (!pathOfUrl[url]) {
                    unknown.add(`${file}: ${url}`);
                }
                return pathOfUrl[url] ?? url;
            });
        onCanvas.set(file, text);
    }
    if (unknown.size > 0) {
        return { unknown: [...unknown] };
    }

    const { base, from } = findBase({ repo, recordFile, record, name, root });
    try {
        gitIn(repo, 'rev-parse', '--verify', '--quiet', `${base}^{commit}`);
    } catch (error) {
        throw new Error(
            `The base ${base} (${from}) is not in this repository: fetch it`,
            { cause: error },
        );
    }
    const movedFiles = gitIn(
        repo,
        'diff',
        '--name-only',
        '--no-renames',
        base,
        'HEAD',
        '--',
        CANVAS_DIR,
    )
        .split('\n')
        .filter(Boolean);
    // Files directly in design/canvas/ the branch changed since the base. For every other file base = branch.
    const branchChanged = new Set(
        movedFiles
            .filter((file) => path.posix.dirname(file) === CANVAS_DIR)
            .map((file) => path.posix.basename(file)),
    );
    const canvasDir = path.join(repo, CANVAS_DIR);
    const onBranch = (file) => {
        const target = path.join(canvasDir, file);
        return fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : null;
    };
    const atBase = (file) => {
        try {
            return gitIn(repo, 'show', `${base}:${CANVAS_DIR}/${file}`);
        } catch {
            return null;
        }
    };
    // A .css or .json file the canvas does not have is left alone: only a missing prototype file means deleted.
    const files = new Set([
        ...pulled,
        ...fs.readdirSync(canvasDir).filter((f) => f.endsWith('.dc.html')),
        ...[...branchChanged].filter((f) => f.endsWith('.dc.html')),
    ]);
    const results = [];
    for (const file of [...files].sort()) {
        const canvas = onCanvas.get(file) ?? null;
        const branch = onBranch(file);
        const baseText = branchChanged.has(file) ? atBase(file) : branch;
        let { action, why } = decide(file, canvas, baseText, branch);
        let text = canvas;
        if (action === 'merge') {
            const merged = mergeFile(canvas, baseText, branch);
            if (merged.conflicts > 0) {
                action = 'conflict';
                why = `${merged.conflicts} conflicting change(s)`;
            } else {
                action = 'merged';
                text = merged.text;
            }
        }
        const target = path.join(canvasDir, file);
        if (action === 'deleted') {
            fs.rmSync(target);
        } else if (['added', 'updated', 'merged'].includes(action)) {
            fs.writeFileSync(target, text);
        } else if (action === 'conflict' && canvas !== null) {
            fs.mkdirSync(conflictsDir, { recursive: true });
            fs.writeFileSync(path.join(conflictsDir, file), canvas);
        }
        if (action !== 'same') {
            results.push({ file, action, ...(why ? { why } : {}) });
        }
    }
    return {
        unknown: [],
        base,
        from,
        moved: movedFiles.length > 0,
        read: pulled.length,
        results,
        conflictsDir,
    };
};

const main = () => {
    const input = process.argv[2];
    if (!input || process.argv.length > 4) {
        die(
            'Usage: node design/publish/pull-canvas.cjs <folder> [canvas name]',
        );
    }
    let result;
    try {
        result = pull({ repo: REPO, folder: input, name: process.argv[3] });
    } catch (error) {
        die(error.message);
    }
    if (result.unknown.length > 0) {
        console.log(
            `Uploads this canvas's record does not know (images added on the canvas); nothing was written:\n  ${result.unknown.join('\n  ')}`,
        );
        process.exit(2);
    }
    const { base, from, moved, read, results, conflictsDir } = result;
    console.log(`Base ${base}, from ${from}.`);
    console.log(
        moved
            ? 'The branch changed design/canvas since then: each file is decided three ways.'
            : "The branch did not change design/canvas since then: the canvas's files are written as they are.",
    );
    for (const { file, action, why } of results) {
        console.log(`${action.padEnd(9)} ${file}${why ? ` (${why})` : ''}`);
    }
    const conflicts = results.filter(({ action }) => action === 'conflict');
    console.log(`${read} files read, ${results.length} listed above.`);
    if (conflicts.length > 0) {
        console.log(
            `${conflicts.length} conflict(s): left as the branch has them; the canvas's versions are in ${conflictsDir} (none for a file deleted on the canvas).`,
        );
        process.exit(3);
    }
};

if (require.main === module) {
    main();
}

module.exports = { decide, pull };
