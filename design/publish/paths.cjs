'use strict';
// Shared by the publish scripts: where things are.
const fs = require('node:fs');
const path = require('node:path');

const die = (message) => {
    console.error(message);
    process.exit(1);
};

const DESIGN = path.join(__dirname, '..');
const REPO = path.join(DESIGN, '..');
// The canvas files: prototypes, their parts, the stylesheets, the layout index and the mock images.
const CANVAS = path.join(DESIGN, 'canvas');
// A canvas's record: which canvas it is, the version last published or pulled, and the upload of each image on it
// (uploads belong to one canvas, so every canvas has a record of its own). The commit last published is not in the
// record: every canvas carries it in its own project/published.json (see prepare-publish.cjs), so the reference
// canvas's refresh changes nothing in git. `name` is the file name without .json; the reference canvas, the one that
// mirrors main, is "prototypes".
//
// A record is in one place at a time. It starts as a draft in design/.runtime/canvases/, which git ignores, so a
// canvas that is never saved leaves nothing in git. The first save moves it to design/canvases/, where it is
// committed with the design. `design` is the design/ folder to look in (a test's throwaway repository).
const pointerFile = (name = 'prototypes', design = DESIGN) => {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) {
        die(
            `"${name}" is not a canvas name (lower-case letters, digits and dashes)`,
        );
    }
    const saved = path.join(design, 'canvases', `${name}.json`);
    const draft = path.join(design, '.runtime', 'canvases', `${name}.json`);
    if (name === 'prototypes') {
        return saved;
    }
    if (fs.existsSync(saved) && fs.existsSync(draft)) {
        die(
            `"${name}" has two records, ${path.relative(REPO, saved)} and ${path.relative(REPO, draft)}: they are two canvases, rename the draft`,
        );
    }
    return fs.existsSync(saved) ? saved : draft;
};
// Images the prototypes show that belong to the app (chain logos): canvas path → path in the repo.
const APP_ASSETS = JSON.parse(
    fs.readFileSync(path.join(DESIGN, 'app-assets.json'), 'utf8'),
);

// A canvas's own record of what was last published to it (the commit and the fingerprint), written by
// prepare-publish.cjs into project/: the canvas reads its files only under project/.
const STAMP = 'published.json';
const isImage = (file) => /\.(svg|png|jpe?g|gif|webp)$/i.test(file);
// Fingerprint of a canvas's own files: a project/ folder, prepared by prepare-publish.cjs or read from the canvas.
// File names are part of it, so an edit, a rename and a deletion all change it. The kit (ds/), the stamp and the
// images are left out (images are not in the folder at all).
const digestFolder = (folder) => {
    const sha256 = (data) =>
        require('node:crypto').createHash('sha256').update(data).digest('hex');
    const hashes = [];
    // The directory listing says what each entry is, so a file is read without a separate check first.
    const entries = fs
        .readdirSync(folder, { withFileTypes: true })
        .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const entry of entries) {
        const file = path.join(folder, entry.name);
        if (
            entry.name === STAMP ||
            (entry.isDirectory() && entry.name === 'ds')
        ) {
            continue;
        }
        if (!entry.isFile()) {
            die(
                `${file} is not a file: a canvas's own files sit directly in project/`,
            );
        }
        hashes.push([entry.name, sha256(fs.readFileSync(file))]);
    }
    return sha256(JSON.stringify(hashes));
};

// git in a repository; its own message goes into the thrown error rather than straight to the terminal.
const gitIn = (cwd, ...args) =>
    require('node:child_process').execFileSync('git', args, {
        cwd,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        maxBuffer: 256 * 1024 * 1024,
    });

// The commit a publish writes into published.json: HEAD, which a later save takes as its base. Throws unless HEAD is
// what design/canvas/ holds (no uncommitted changes there) and is on a remote branch, where a save from another
// checkout can find it.
const publishCommit = (repo = REPO) => {
    const dirty = gitIn(
        repo,
        'status',
        '--porcelain',
        '--untracked-files=all',
        '--',
        'design/canvas',
    ).trimEnd();
    if (dirty) {
        throw new Error(
            `design/canvas/ has uncommitted changes, so HEAD is not what would be published. Commit or discard them first:\n${dirty}`,
        );
    }
    const commit = gitIn(repo, 'rev-parse', 'HEAD').trim();
    if (!gitIn(repo, 'branch', '-r', '--contains', commit).trim()) {
        throw new Error(
            `HEAD (${commit}) is on no remote branch, so a save from another checkout could not find it: push it first (or git fetch, if it was pushed from elsewhere)`,
        );
    }
    return commit;
};

module.exports = {
    APP_ASSETS,
    CANVAS,
    REPO,
    STAMP,
    die,
    digestFolder,
    gitIn,
    isImage,
    pointerFile,
    publishCommit,
};
