'use strict';
// Tests of pull-canvas.cjs on a throwaway git repository in the system temp folder: a ticket canvas saved on a
// branch, the canvas's files in a scratch folder, and the branch moving (or not) before the next pull.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { pull } = require('./pull-canvas.cjs');
const { STAMP, digestFolder, publishCommit } = require('./paths.cjs');

const URL = '/_blob/abc-1';
const IMAGE = 'assets/x.svg';
const lines = (edits = {}) =>
    `${Array.from({ length: 10 }, (_, i) => edits[i + 1] ?? `line ${i + 1}`).join('\n')}\n`;

// A repository with design/canvas/ (canvas.json, A and B prototypes, app.css) and the canvas's record, committed.
// The canvas was published from the first commit (its published.json, unless `stamp` is false) and saved once with
// no change. `flat`: the canvas's files are read straight into the folder, with no project/ in it.
const setup = (t, { draft = false, stamp = true, flat = false } = {}) => {
    const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'pull-canvas-repo-'));
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'pull-canvas-in-'));
    t.after(() => {
        fs.rmSync(repo, { recursive: true, force: true });
        fs.rmSync(folder, { recursive: true, force: true });
    });
    const git = (...args) =>
        execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim();
    const canvasDir = path.join(repo, 'design', 'canvas');
    const project = flat ? folder : path.join(folder, 'project');
    fs.mkdirSync(path.join(canvasDir, 'assets'), { recursive: true });
    fs.mkdirSync(project, { recursive: true });
    const put = (dir, file, text) =>
        text === null
            ? fs.rmSync(path.join(dir, file))
            : fs.writeFileSync(path.join(dir, file), text);
    const read = (dir, file) =>
        fs.existsSync(path.join(dir, file))
            ? fs.readFileSync(path.join(dir, file), 'utf8')
            : null;
    const commit = (message) => {
        git('add', '-A');
        git(
            '-c',
            'user.name=t',
            '-c',
            'user.email=t@t',
            '-c',
            'commit.gpgsign=false',
            'commit',
            '-qm',
            message,
        );
        return git('rev-parse', 'HEAD');
    };

    git('init', '-q', '-b', 'main');
    fs.writeFileSync(path.join(repo, '.gitignore'), 'design/.runtime/\n');
    put(canvasDir, 'canvas.json', '{ "frames": ["A", "B"] }\n');
    put(canvasDir, 'A.dc.html', lines({ 1: `<img src="${IMAGE}">` }));
    put(canvasDir, 'B.dc.html', lines());
    put(canvasDir, 'app.css', '.a { color: red; }\n');
    put(canvasDir, IMAGE, '<svg/>');
    const created = commit('prototypes');
    const recordFile = path.join(
        repo,
        'design',
        ...(draft ? ['.runtime', 'canvases'] : ['canvases']),
        'tick.json',
    );
    fs.mkdirSync(path.dirname(recordFile), { recursive: true });
    const readRecord = () => {
        try {
            return JSON.parse(fs.readFileSync(recordFile, 'utf8'));
        } catch (error) {
            if (error.code === 'ENOENT') {
                return {};
            }
            throw error;
        }
    };
    const record = (fields) =>
        fs.writeFileSync(
            recordFile,
            JSON.stringify({ ...readRecord(), ...fields }),
        );
    // What canvas-digest.cjs --record writes after a publish or a save.
    const recordDigest = () => record({ canvasDigest: digestFolder(project) });

    // prepare-publish.cjs and the publish: the canvas gets the branch's files, image paths swapped for their uploads,
    // and published.json with HEAD. The record keeps the canvas's fingerprint, uncommitted (Update step 4).
    const publish = ({ withStamp = true } = {}) => {
        for (const file of fs.readdirSync(project)) {
            if (fs.statSync(path.join(project, file)).isFile()) {
                put(project, file, null);
            }
        }
        for (const file of fs.readdirSync(canvasDir)) {
            if (fs.statSync(path.join(canvasDir, file)).isFile()) {
                put(
                    project,
                    file,
                    read(canvasDir, file).replaceAll(IMAGE, URL),
                );
            }
        }
        if (withStamp) {
            put(
                project,
                STAMP,
                JSON.stringify({ commit: git('rev-parse', 'HEAD') }),
            );
        }
        recordDigest();
    };
    record({ sourceCommit: created, assets: { [IMAGE]: { url: URL } } });
    publish({ withStamp: stamp });
    // A draft is gitignored: there is nothing to commit.
    const saved = draft ? created : commit('save');

    const run = () => pull({ repo, folder, name: 'tick' });
    return {
        repo,
        folder,
        created,
        saved,
        commit,
        publish,
        run,
        // Save steps 3, 6 and 7: the pull, the canvas's fingerprint into the record, one commit (none when nothing
        // changed, step 5).
        save: () => {
            const result = run();
            recordDigest();
            if (git('status', '--porcelain')) {
                commit('save');
            }
            return result;
        },
        branch: {
            put: (file, text) => put(canvasDir, file, text),
            read: (file) => read(canvasDir, file),
        },
        canvas: {
            put: (file, text) => put(project, file, text),
            read: (file) => read(project, file),
        },
    };
};
const actions = (result) =>
    Object.fromEntries(
        result.results.map(({ file, action }) => [file, action]),
    );

test('branch not moved: the canvas files are written, urls back to paths', (t) => {
    const s = setup(t);
    s.canvas.put('A.dc.html', lines({ 1: `<img src="${URL}">`, 2: 'canvas' }));
    s.canvas.put('canvas.json', '{ "frames": ["A"] }\n');
    s.canvas.put('B.dc.html', null);
    const result = s.run();
    assert.equal(result.base, s.saved);
    assert.equal(result.moved, false);
    assert.deepEqual(actions(result), {
        'A.dc.html': 'updated',
        'B.dc.html': 'deleted',
        'canvas.json': 'updated',
    });
    assert.equal(
        s.branch.read('A.dc.html'),
        lines({ 1: `<img src="${IMAGE}">`, 2: 'canvas' }),
    );
    assert.equal(s.branch.read('B.dc.html'), null);
    assert.equal(s.branch.read('canvas.json'), '{ "frames": ["A"] }\n');
});

test('nothing changed on either side: nothing listed, nothing written', (t) => {
    const s = setup(t);
    const result = s.run();
    assert.deepEqual(result.results, []);
    assert.equal(
        execFileSync('git', ['status', '--porcelain'], {
            cwd: s.repo,
            encoding: 'utf8',
        }),
        '',
    );
});

test('branch moved: edits to different lines of one file are merged', (t) => {
    const s = setup(t);
    s.branch.put('B.dc.html', lines({ 8: 'branch' }));
    s.commit('branch edit');
    s.canvas.put('B.dc.html', lines({ 2: 'canvas' }));
    const result = s.run();
    assert.equal(result.moved, true);
    assert.deepEqual(actions(result), { 'B.dc.html': 'merged' });
    assert.equal(
        s.branch.read('B.dc.html'),
        lines({ 2: 'canvas', 8: 'branch' }),
    );
});

test('branch moved: edits to the same lines are a conflict, the file is left alone', (t) => {
    const s = setup(t);
    s.branch.put('B.dc.html', lines({ 5: 'branch' }));
    s.commit('branch edit');
    s.canvas.put('B.dc.html', lines({ 2: 'canvas', 5: 'canvas' }));
    s.canvas.put('A.dc.html', lines({ 1: `<img src="${URL}">`, 3: 'canvas' }));
    const result = s.run();
    assert.deepEqual(actions(result), {
        'A.dc.html': 'updated',
        'B.dc.html': 'conflict',
    });
    // The branch's version stays, with no markers; the canvas's is next to the folder, urls already paths.
    assert.equal(s.branch.read('B.dc.html'), lines({ 5: 'branch' }));
    assert.equal(
        fs.readFileSync(path.join(result.conflictsDir, 'B.dc.html'), 'utf8'),
        lines({ 2: 'canvas', 5: 'canvas' }),
    );
    assert.equal(result.conflictsDir, path.join(s.folder, 'conflicts'));
    // The files with no conflict were still written.
    assert.equal(
        s.branch.read('A.dc.html'),
        lines({ 1: `<img src="${IMAGE}">`, 3: 'canvas' }),
    );
});

test('a file added on the branch survives the pull', (t) => {
    const s = setup(t);
    s.branch.put('C.dc.html', lines());
    s.commit('branch adds C');
    const result = s.run();
    assert.deepEqual(actions(result), { 'C.dc.html': 'kept' });
    assert.equal(s.branch.read('C.dc.html'), lines());
});

test('deleted on the canvas and unchanged on the branch: deleted', (t) => {
    const s = setup(t);
    s.branch.put(
        'A.dc.html',
        lines({ 1: `<img src="${IMAGE}">`, 9: 'branch' }),
    );
    s.commit('branch edit elsewhere');
    s.canvas.put('B.dc.html', null);
    const result = s.run();
    assert.equal(result.moved, true);
    assert.deepEqual(actions(result), {
        'A.dc.html': 'kept',
        'B.dc.html': 'deleted',
    });
    assert.equal(s.branch.read('B.dc.html'), null);
});

test('deleted on the canvas and changed on the branch: conflict', (t) => {
    const s = setup(t);
    s.branch.put('B.dc.html', lines({ 4: 'branch' }));
    s.commit('branch edit');
    s.canvas.put('B.dc.html', null);
    const result = s.run();
    assert.deepEqual(actions(result), { 'B.dc.html': 'conflict' });
    assert.equal(s.branch.read('B.dc.html'), lines({ 4: 'branch' }));
    assert.equal(
        fs.existsSync(path.join(result.conflictsDir, 'B.dc.html')),
        false,
    );
});

test('canvas.json changed on both sides keeps the branch version', (t) => {
    const s = setup(t);
    s.branch.put('canvas.json', '{ "frames": ["A", "B", "C"] }\n');
    s.commit('branch layout');
    s.canvas.put('canvas.json', '{ "frames": ["B", "A"] }\n');
    const result = s.run();
    assert.deepEqual(actions(result), { 'canvas.json': 'kept' });
    assert.match(result.results[0].why, /layout-canvas/);
    assert.equal(
        s.branch.read('canvas.json'),
        '{ "frames": ["A", "B", "C"] }\n',
    );
});

test('no published.json, a first save: the base is sourceCommit', (t) => {
    const s = setup(t, { draft: true, stamp: false });
    // The record is a draft git ignores, so the base is the commit the canvas was made from, not a later one.
    s.branch.put('B.dc.html', lines({ 8: 'branch' }));
    s.commit('branch edit');
    s.canvas.put('B.dc.html', lines({ 2: 'canvas' }));
    const result = s.run();
    assert.equal(result.base, s.created);
    assert.match(result.from, /sourceCommit/);
    assert.deepEqual(actions(result), { 'B.dc.html': 'merged' });
    assert.equal(
        s.branch.read('B.dc.html'),
        lines({ 2: 'canvas', 8: 'branch' }),
    );
});

test('uncommitted changes in design/canvas are refused; an image in assets/ is not one', (t) => {
    const s = setup(t);
    fs.writeFileSync(
        path.join(s.repo, 'design', 'canvas', 'assets', 'new.svg'),
        '<svg/>',
    );
    s.canvas.put('B.dc.html', lines({ 2: 'canvas' }));
    assert.deepEqual(actions(s.run()), { 'B.dc.html': 'updated' });
    assert.throws(() => s.run(), /uncommitted changes/);
});

test('an upload the record does not know writes nothing', (t) => {
    const s = setup(t);
    s.canvas.put('B.dc.html', lines({ 2: '<img src="/_blob/new-2">' }));
    s.canvas.put('A.dc.html', lines({ 1: `<img src="${URL}">`, 3: 'canvas' }));
    const result = s.run();
    assert.deepEqual(result.unknown, ['B.dc.html: /_blob/new-2']);
    assert.equal(
        s.branch.read('A.dc.html'),
        lines({ 1: `<img src="${IMAGE}">` }),
    );
});

test('no published.json: the base is the last commit of the record', (t) => {
    const s = setup(t, { stamp: false });
    s.branch.put('B.dc.html', lines({ 8: 'branch' }));
    s.commit('branch edit');
    s.canvas.put('B.dc.html', lines({ 2: 'canvas' }));
    const result = s.run();
    assert.equal(result.base, s.saved);
    assert.match(result.from, /last commit of design\/canvases\/tick\.json/);
    assert.deepEqual(actions(result), { 'B.dc.html': 'merged' });
});

test('after an Update the base is the commit it published, though the record was not committed', (t) => {
    const s = setup(t);
    s.branch.put('C.dc.html', lines());
    s.branch.put('canvas.json', '{ "frames": ["A", "B", "C"] }\n');
    s.branch.put('B.dc.html', lines({ 5: 'branch' }));
    const updated = s.commit('branch adds C');
    s.publish();
    s.canvas.put('C.dc.html', lines({ 2: 'canvas' }));
    s.canvas.put('canvas.json', '{ "frames": ["C", "A", "B"] }\n');
    s.canvas.put('B.dc.html', lines({ 5: 'branch', 6: 'canvas' }));
    const result = s.run();
    assert.equal(result.base, updated);
    assert.match(result.from, /published\.json/);
    assert.equal(result.moved, false);
    assert.deepEqual(actions(result), {
        'B.dc.html': 'updated',
        'C.dc.html': 'updated',
        'canvas.json': 'updated',
    });
    assert.equal(s.branch.read('C.dc.html'), lines({ 2: 'canvas' }));
    assert.equal(
        s.branch.read('canvas.json'),
        '{ "frames": ["C", "A", "B"] }\n',
    );
});

test('a file the last save kept is not taken back from the canvas by the next save', (t) => {
    const s = setup(t);
    s.branch.put('B.dc.html', lines({ 8: 'branch fix' }));
    s.commit('branch fix');
    s.canvas.put('A.dc.html', lines({ 1: `<img src="${URL}">`, 3: 'canvas' }));
    assert.deepEqual(actions(s.save()), {
        'A.dc.html': 'updated',
        'B.dc.html': 'kept',
    });
    // The canvas still has the old B. The designer edits A again, and B on other lines.
    s.canvas.put(
        'A.dc.html',
        lines({ 1: `<img src="${URL}">`, 3: 'canvas', 6: 'again' }),
    );
    s.canvas.put('B.dc.html', lines({ 2: 'canvas' }));
    const result = s.run();
    assert.equal(result.base, s.created);
    assert.deepEqual(actions(result), {
        'A.dc.html': 'merged',
        'B.dc.html': 'merged',
    });
    assert.equal(
        s.branch.read('A.dc.html'),
        lines({ 1: `<img src="${IMAGE}">`, 3: 'canvas', 6: 'again' }),
    );
    assert.equal(
        s.branch.read('B.dc.html'),
        lines({ 2: 'canvas', 8: 'branch fix' }),
    );
});

test('a save that wrote the canvas as it is is the next base: lines edited again are no conflict', (t) => {
    const s = setup(t);
    s.canvas.put('B.dc.html', lines({ 2: 'first' }));
    assert.deepEqual(actions(s.save()), { 'B.dc.html': 'updated' });
    const lastSave = execFileSync('git', ['rev-parse', 'HEAD'], {
        cwd: s.repo,
        encoding: 'utf8',
    }).trim();
    s.canvas.put('B.dc.html', lines({ 2: 'second' }));
    const result = s.run();
    assert.equal(result.base, lastSave);
    assert.equal(result.moved, false);
    assert.deepEqual(actions(result), { 'B.dc.html': 'updated' });
    assert.equal(s.branch.read('B.dc.html'), lines({ 2: 'second' }));
});

test('conflicts go to <folder>/conflicts, emptied at the start of each run', (t) => {
    const s = setup(t, { flat: true });
    const conflictsDir = path.join(s.folder, 'conflicts');
    fs.mkdirSync(conflictsDir);
    fs.writeFileSync(path.join(conflictsDir, 'old.dc.html'), 'stale');
    s.branch.put('B.dc.html', lines({ 5: 'branch' }));
    s.commit('branch edit');
    s.canvas.put('B.dc.html', lines({ 5: 'canvas' }));
    const first = s.run();
    assert.equal(first.conflictsDir, conflictsDir);
    assert.deepEqual(fs.readdirSync(conflictsDir), ['B.dc.html']);
    // The owner keeps the branch's B on the canvas too: the next run has no conflict, and no file is left over.
    s.canvas.put('B.dc.html', lines({ 5: 'branch' }));
    assert.deepEqual(s.run().results, []);
    assert.equal(fs.existsSync(conflictsDir), false);
});

test('a publish refuses uncommitted changes in design/canvas and a HEAD on no remote branch', (t) => {
    const s = setup(t);
    const remote = fs.mkdtempSync(
        path.join(os.tmpdir(), 'pull-canvas-remote-'),
    );
    t.after(() => fs.rmSync(remote, { recursive: true, force: true }));
    const git = (...args) =>
        execFileSync('git', args, { cwd: s.repo, encoding: 'utf8' });
    execFileSync('git', ['init', '-q', '--bare', remote]);
    git('remote', 'add', 'origin', remote);
    assert.throws(() => publishCommit(s.repo), /on no remote branch/);
    git('push', '-q', 'origin', 'main');
    assert.equal(publishCommit(s.repo), s.saved);
    s.branch.put('B.dc.html', lines({ 2: 'edit' }));
    assert.throws(() => publishCommit(s.repo), /uncommitted changes/);
});
