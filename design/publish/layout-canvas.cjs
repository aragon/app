'use strict';
// Lays the canvas out from design/canvas-layout.json: writes the pages, every frame's position and the row titles
// into design/canvas/canvas.json, keeping the file's other keys (title, design system record, creation stamp).
//
// The layout file lists only the prototypes, in rows, on the first page, and optionally on further pages of prototypes
// (`prototypePages`: { id, name, note?, partPage, rows }, laid out like the first page; their parts go in the Parts page
// group named by `partPage`). An artboard may carry a `note`, written under its frame, and a `changelog`, a blue sticky
// under the note that records the design changes made to that frame (date, what, why). Everything else is derived, so no part can be left off the canvas or listed twice:
//   - a prototype's parts are the files it mounts with <dc-import>, followed recursively;
//   - a part used by prototypes of more than one group goes in the "Shared" row (a page marked
//     "reuses" does not count: the workspace mounts the DAOs' own pages);
//   - every part goes on the one Parts page, in a titled row per group of prototypes, shared parts first, with
//     pages and steps before dialogs.
// The script fails if a .dc.html file in design/canvas is reached by no prototype, or a listed prototype is missing.
//
//   node design/publish/layout-canvas.cjs
const fs = require('node:fs');
const path = require('node:path');
const { CANVAS, die } = require('./paths.cjs');

const GAP_X = 80; // between frames in a row
const TITLE = 300; // a row's title sits this far above its frames (the canvas asks for at least 223)
const GAP_Y = 200; // between the tallest frame of a row and the next row's title
const PER_ROW = 8; // parts per row before wrapping
const NOTE_H = 260; // room under a frame for its note, in rows that have one
const CHANGELOG_H = 260; // room under the note for the changelog, in rows that have one

const layout = JSON.parse(
    fs.readFileSync(path.join(CANVAS, '..', 'canvas-layout.json'), 'utf8'),
);
const canvasFile = path.join(CANVAS, 'canvas.json');
const canvas = JSON.parse(fs.readFileSync(canvasFile, 'utf8'));
const files = fs
    .readdirSync(CANVAS)
    .filter((file) => file.endsWith('.dc.html'));
const read = (file) => fs.readFileSync(path.join(CANVAS, file), 'utf8');

const prototypePages = [
    { id: 'prototypes', name: 'Prototypes', note: layout.note, rows: layout.rows },
    ...(layout.prototypePages ?? []),
];
const prototypes = prototypePages.flatMap((page) =>
    page.rows.flatMap((row) => row.artboards.map((board) => board.file)),
);
// A further page's prototypes count as prototypes of the Parts page group it names.
for (const page of prototypePages.slice(1)) {
    const group = layout.partPages.find((entry) => entry.id === page.partPage);
    if (group == null) {
        die(`prototypePages ${page.id} names no partPages group: ${page.partPage}`);
    }
    group.prototypes = [
        ...group.prototypes,
        ...page.rows.flatMap((row) => row.artboards.map((board) => board.file)),
    ];
}
const missing = prototypes.filter((file) => !files.includes(file));
if (missing.length > 0) {
    die(
        `canvas-layout.json lists files that do not exist: ${missing.join(', ')}`,
    );
}

// The parts each prototype mounts, followed through parts that mount parts.
const importsOf = (file) =>
    [...read(file).matchAll(/<dc-import name="([^"{]+)"/g)]
        .map((match) => `${match[1]}.dc.html`)
        .filter((part) => files.includes(part));
const closure = (file, seen = new Set()) => {
    for (const part of importsOf(file)) {
        if (!seen.has(part)) {
            seen.add(part);
            closure(part, seen);
        }
    }
    return seen;
};

// A page marked "reuses" (the workspace, which mounts the DAOs' own pages) does not make a part shared: a part it
// reaches stays on the page of the prototype it was written for, and only parts nothing else reaches are its own.
const reach = (pages) => {
    const found = {};
    for (const page of pages) {
        for (const prototype of page.prototypes) {
            for (const part of closure(prototype)) {
                if (!prototypes.includes(part)) {
                    found[part] = (found[part] ?? new Set()).add(page.id);
                }
            }
        }
    }
    return found;
};
const pagesOfPart = reach(layout.partPages.filter((page) => !page.reuses));
for (const [part, pages] of Object.entries(
    reach(layout.partPages.filter((page) => page.reuses)),
)) {
    pagesOfPart[part] = pagesOfPart[part] ?? pages;
}
const unreached = files.filter(
    (file) => !(prototypes.includes(file) || pagesOfPart[file]),
);
if (unreached.length > 0) {
    die(
        `These files are mounted by no prototype of canvas-layout.json: ${unreached.join(', ')}`,
    );
}

const isDialog = (file) => /Dialog|Wallet(Connect|User)/.test(file);
const partPages = [
    { id: 'parts-shared', name: 'Shared by several prototypes' },
    ...layout.partPages,
].map((page) => {
    const parts = Object.keys(pagesOfPart)
        .filter((part) =>
            page.id === 'parts-shared'
                ? pagesOfPart[part].size > 1
                : pagesOfPart[part].size === 1 &&
                  pagesOfPart[part].has(page.id),
        )
        .sort();
    // One row per group on the single Parts page: pages and steps first, then dialogs.
    return {
        title: page.name,
        files: [
            ...parts.filter((part) => !isDialog(part)),
            ...parts.filter(isDialog),
        ],
    };
});

// The size a part's frame gets: its $preview, as the canvas would.
const previewSize = (file) => {
    const match = /"\$preview":\{"width":(\d+),"height":(\d+)\}/.exec(
        read(file),
    );
    const clamp = (n) => Math.min(Math.max(Number(n), 40), 8000);
    return match
        ? { w: clamp(match[1]), h: clamp(match[2]) }
        : { w: 1440, h: 900 };
};

const boards = {};
const notes = {};
const order = [];
const slug = (text) =>
    text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
// The canvas drops a note whose id is longer than 40 characters (its reader takes only /^[A-Za-z0-9_-]{1,40}$/),
// without a word. A longer id is cut to 33 and ends in a hash of the whole id, so it stays unique.
const noteId = (id) =>
    id.length <= 40
        ? id
        : `${id.slice(0, 33)}-${require('node:crypto').createHash('sha256').update(id).digest('hex').slice(0, 6)}`;

// The pages of prototypes. Each is a whole flow in a 1440 × 900 frame that fills the window in Play.
for (const page of prototypePages) {
    const prefix = page.id === 'prototypes' ? 'proto' : page.id;
    let y = 0;
    for (const row of page.rows) {
        let x = 0;
        for (const { file, title, note, changelog } of row.artboards) {
            boards[file] = {
                x,
                y: y + TITLE,
                w: 1440,
                h: 900,
                title,
                page: page.id,
                expand: 'fill',
                is_interactive: true,
            };
            order.push(file);
            if (note) {
                notes[noteId(`${prefix}-note-${file.replace(/\.dc\.html$/, '')}`)] = {
                    x,
                    y: y + TITLE + 900 + 40,
                    w: 1440,
                    text: note,
                    page: page.id,
                };
            }
            if (changelog) {
                const hasNote = row.artboards.some((board) => board.note);
                notes[noteId(`${prefix}-changelog-${file.replace(/\.dc\.html$/, '')}`)] = {
                    x,
                    y: y + TITLE + 900 + 40 + (hasNote ? NOTE_H : 0),
                    w: 1440,
                    text: changelog,
                    fill: 'blue',
                    page: page.id,
                };
            }
            x += 1440 + GAP_X;
        }
        notes[noteId(`${prefix}-${slug(row.title)}`)] = {
            x: 0,
            y,
            text: row.title,
            kind: 'title1',
            maxW: Math.min(Math.max(x - GAP_X, 1440), 8000),
            page: page.id,
        };
        y +=
            TITLE +
            900 +
            GAP_Y +
            (row.artboards.some((board) => board.note) ? NOTE_H : 0) +
            (row.artboards.some((board) => board.changelog) ? CHANGELOG_H : 0);
    }
    if (page.note) {
        notes[`${prefix}-how-to`] = {
            x: -560,
            y: TITLE,
            w: 440,
            text: page.note,
            page: page.id,
        };
    }
}

// The Parts page: one titled row per group of prototypes.
let top = 0;
for (const group of partPages.filter((entry) => entry.files.length > 0)) {
    notes[noteId(`parts-${slug(group.title)}`)] = {
        x: 0,
        y: top,
        text: group.title,
        kind: 'title1',
        maxW: 8000,
        page: 'parts',
    };
    let rowTop = top + TITLE;
    for (let i = 0; i < group.files.length; i += PER_ROW) {
        let x = 0;
        let height = 0;
        for (const file of group.files.slice(i, i + PER_ROW)) {
            const size = previewSize(file);
            boards[file] = {
                x,
                y: rowTop,
                ...size,
                title: file.replace(/\.dc\.html$/, ''),
                page: 'parts',
            };
            order.push(file);
            x += size.w + GAP_X;
            height = Math.max(height, size.h);
        }
        rowTop += height + 120;
    }
    top = rowTop + GAP_Y;
}

canvas.pages = [
    ...prototypePages.map(({ id, name }) => ({ id, name })),
    { id: 'parts', name: 'Parts' },
];
canvas.boards = boards;
canvas.order = order;
canvas.notes = notes;
canvas.launch = { view: 'canvas', page: 'prototypes' };
fs.writeFileSync(canvasFile, `${JSON.stringify(canvas, null, 2)}\n`);
console.log(
    `${prototypes.length} prototypes and ${order.length - prototypes.length} parts on ${canvas.pages.length} pages`,
);
