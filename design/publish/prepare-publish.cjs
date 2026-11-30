'use strict';
// Prepares the prototypes for a claude.ai design canvas: writes the files to publish to <folder>/project/ and swaps
// every image path for the canvas's own copy of that image.
//
// A canvas loads images only from its asset store (an upload answers with a /_blob/<id> url); a path such as
// assets/mock/avatar/meridian.svg shows nothing on the canvas. The repo keeps paths. The canvas's record (paths.cjs
// says where it is; `assets`) holds, per image, the url of its upload and the sha256 of the file uploaded; this
// script replaces each path with that url in the copies it writes.
//
// An image that has no upload yet, or whose file changed since, is listed and copied ready to upload to
// <folder>/uploads/ (an SVG's <style> rules become attributes: the canvas strips <style> from uploads). Upload those,
// record the urls with record-assets.cjs, and run this again. Exit code 2 while any image needs an upload.
//
// Image paths must be written out literally in the canvas files ('assets/networks/base.svg'), never built in code,
// or this script cannot find them.
//
// It refuses (exit code 1) when design/canvas/ has uncommitted changes or HEAD is on no remote branch: the commit it
// writes into published.json is the base of the canvas's next save (pull-canvas.cjs).
//
//   node design/publish/prepare-publish.cjs <folder> [canvas name, default: prototypes]
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {
    APP_ASSETS,
    CANVAS,
    REPO,
    STAMP,
    die,
    digestFolder,
    isImage,
    pointerFile,
    publishCommit,
} = require('./paths.cjs');

const out = process.argv[2];
if (!out || process.argv.length > 4) {
    die(
        'Usage: node design/publish/prepare-publish.cjs <folder> [canvas name]',
    );
}
const POINTER = pointerFile(process.argv[3]);
let commit;
try {
    commit = publishCommit();
} catch (error) {
    die(error.message);
}
// A canvas with no record yet (a new one) has no uploads: every image is listed for upload.
const pointer = fs.existsSync(POINTER)
    ? JSON.parse(fs.readFileSync(POINTER, 'utf8'))
    : {};
const uploaded = pointer.assets ?? {};

// Every file of the canvas, by its path on the canvas (under project/): the canvas folder and the app-owned images.
const files = {};
const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            walk(full);
        } else {
            files[path.relative(CANVAS, full)] = full;
        }
    }
};
walk(CANVAS);
for (const [canvasPath, repoPath] of Object.entries(APP_ASSETS)) {
    files[canvasPath] = path.join(REPO, repoPath);
}

const sha256 = (file) =>
    crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

// The canvas strips <style> from an uploaded SVG: turn simple class rules (".st0{fill:#213147;}") into attributes.
const inlineSvgStyles = (svg) => {
    const rules = {};
    const withoutStyle = svg.replace(
        /<style[^>]*>([\s\S]*?)<\/style>/g,
        (_, css) => {
            for (const [, name, body] of css.matchAll(
                /\.([\w-]+)\s*\{([^}]*)\}/g,
            )) {
                rules[name] = body
                    .split(';')
                    .map((decl) => decl.split(':').map((part) => part.trim()))
                    .filter(([property, value]) => property && value);
            }
            return '';
        },
    );
    return withoutStyle.replace(/class="([\w\s-]+)"/g, (match, names) => {
        const decls = names.split(/\s+/).flatMap((name) => rules[name] ?? []);
        return decls.length > 0
            ? decls
                  .map(([property, value]) => `${property}="${value}"`)
                  .join(' ')
            : match;
    });
};

const pending = [];
const urls = {};
for (const [canvasPath, source] of Object.entries(files)) {
    if (!isImage(canvasPath)) {
        continue;
    }
    const record = uploaded[canvasPath];
    if (record && record.sha256 === sha256(source)) {
        urls[canvasPath] = record.url;
        continue;
    }
    pending.push(canvasPath);
    const target = path.join(out, 'uploads', canvasPath);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    if (canvasPath.endsWith('.svg')) {
        fs.writeFileSync(
            target,
            inlineSvgStyles(fs.readFileSync(source, 'utf8')),
        );
    } else {
        fs.copyFileSync(source, target);
    }
}

// Longest paths first, so no path is replaced inside a longer one.
const byLength = Object.keys(urls).sort((a, b) => b.length - a.length);
let written = 0;
for (const [canvasPath, source] of Object.entries(files)) {
    if (isImage(canvasPath)) {
        continue;
    }
    let text = fs.readFileSync(source, 'utf8');
    for (const imagePath of byLength) {
        text = text.split(imagePath).join(urls[imagePath]);
    }
    const target = path.join(out, 'project', canvasPath);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, text);
    written++;
}

// The `files` map for the Artifact tool's publish call (with `file_path` = project/canvas.json and `root` = <folder>),
// so nobody has to list a hundred files by hand. kit-files.json is the extra entries a NEW canvas needs: the
// Governance UI Kit, copied server-side from the kit's own design system artifact (canvases/prototypes.json → kit).
const reference = JSON.parse(fs.readFileSync(pointerFile(), 'utf8'));
const ownFiles = Object.fromEntries(
    Object.keys(files)
        .filter(
            (canvasPath) =>
                !isImage(canvasPath) && canvasPath !== 'canvas.json',
        )
        .sort()
        .map((canvasPath) => [
            `project/${canvasPath}`,
            `project/${canvasPath}`,
        ]),
);
const kitFolder = `project/ds/${reference.kit.folder}`;
const kitFiles = Object.fromEntries(
    (reference.kit.files ?? []).map((file) => [
        `${kitFolder}/${file}`,
        { artifact: reference.kit.artifact, path: `project/${file}` },
    ]),
);
// Every canvas carries its own record of what was published to it: project/published.json, with the commit (the base
// of the next save, which writes nothing to the canvas and so leaves it as it is) and the fingerprint canvas-digest.cjs
// checks the reference canvas against, so a refresh changes nothing in git.
fs.writeFileSync(
    path.join(out, 'project', STAMP),
    `${JSON.stringify({ commit, digest: digestFolder(path.join(out, 'project')) }, null, 1)}\n`,
);
ownFiles[`project/${STAMP}`] = `project/${STAMP}`;
fs.writeFileSync(
    path.join(out, 'files.json'),
    `${JSON.stringify(ownFiles, null, 1)}\n`,
);
fs.writeFileSync(
    path.join(out, 'kit-files.json'),
    `${JSON.stringify(kitFiles, null, 1)}\n`,
);

console.log(
    `${written} files in ${path.join(out, 'project')}/, images swapped for their uploads (${path.relative(REPO, POINTER)} → assets)`,
);
console.log(
    `The publish call's files map is in ${path.join(out, 'files.json')}; for a new canvas, add the entries of ${path.join(out, 'kit-files.json')}`,
);
if (pending.length > 0) {
    console.log(
        `${pending.length} image(s) need an upload first, ready in ${path.join(out, 'uploads')}/:\n  ${pending.join('\n  ')}\nUpload them to the canvas (Artifact tool: publish with url and asset: true), record the urls with record-assets.cjs, then run this again.`,
    );
    process.exit(2);
}
