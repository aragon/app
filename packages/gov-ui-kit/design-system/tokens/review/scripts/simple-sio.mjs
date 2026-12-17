// Builds the "simple-sio" spacing preview ("Sio – Normal"): every gap, inset and control spacing name of the kit and
// the app snapped to the step model of the design review. Each step has one value and applies on any axis.
//
//   gap    xs 4 · sm 8 · md 16 · lg 24
//   inset  xs 4 · sm 8 · md 12 · lg 16 · xl 24
//   layout margin 16 → 24 · region 40 → 48 (the only values that grow at md)
//
// Every dimension of a name (x, y, gap) snaps on its own to the nearest step of its family, by its base value; a tie
// keeps the step the role was decided on, or the larger step for a name without a decision. Control heights are a
// size, not a space, and stay as they are. The step of each dimension is recorded in `$extensions`, so the debug
// panel can name it.
//
// Profiles: `normal` (Sio – Normal) snaps today's values to the steps; `updated` (Sio – Updated) also applies the
// review's density proposal, after GitHub (Primer) and Linear: one row and one surface padding everywhere and a
// tighter page rhythm (07-spacing-simplified.md, section 8).
//
// Usage: node simple-sio.mjs <token source dir> <output file> [normal|updated]

import { readFileSync, writeFileSync } from 'node:fs';

const [src, out, profileName = 'normal'] = process.argv.slice(2);
const load = (f) => JSON.parse(readFileSync(`${src}/${f}`, 'utf8'));
const tok = new Map();
const walk = (o, p) => {
    for (const [k, v] of Object.entries(o)) {
        if (k.startsWith('$') || !v || typeof v !== 'object') {
            continue;
        }
        if ('$value' in v) {
            tok.set([...p, k].join('.'), v.$value);
        } else {
            walk(v, [...p, k]);
        }
    }
};
for (const f of ['primitives.tokens.json', 'spacing.tokens.json', 'app.tokens.json']) {
    walk(load(f), []);
}
const res = (p) => {
    let v = tok.get(p);
    let n = 0;
    while (typeof v === 'string' && v.startsWith('{') && n++ < 10) {
        v = tok.get(v.slice(1, -1));
    }
    return typeof v === 'object' ? (v.unit === 'rem' ? v.value * 16 : v.value) : v;
};

const GAP = { xs: 4, sm: 8, md: 16, lg: 24 };
const INSET = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
const PROFILES = {
    normal: { region: [40, 48], decided: {}, followRole: [], heights: {} },
    updated: {
        // Page regions closer together: GitHub sections 24, Linear 24–32.
        region: [32, 40],
        decided: {
            // One surface padding: GitHub boxes 16, Linear cards 12; dialogs keep 24 through inset-xl where set.
            'inset-surface-wide': { x: 'lg', y: 'lg' },
            // Data list items are cards: the same padding on every side (decided with sio, 17.12.2026).
            'inset-item': { x: 'lg', y: 'lg' },
        },
        // Exceptions of these roles drop their own value and take the role's: one row padding, one surface padding.
        followRole: ['inset-item', 'inset-item-flat', 'inset-surface', 'inset-surface-flat', 'inset-surface-wide'],
        // Control heights and navigation rows stay as in Sio – Normal (decided with sio, 16.12.2026).
        heights: {},
    },
};
const profile = PROFILES[profileName];
if (profile == null) {
    throw new Error(`Unknown profile: ${profileName}`);
}
const REGION = profile.region;
const MARGIN = [16, 24];

// Decided with sio, 16.12.2026: the step of a role, per dimension where it has several.
const decided = {
    'gap-tight': 'xs',
    'gap-phrase': 'xs',
    'gap-nav-tight': 'xs',
    'gap-related': 'sm',
    'gap-nav-related': 'sm',
    'gap-group': 'md',
    'gap-group-stepped': 'md',
    'gap-nav-group': 'md',
    'gap-section': 'lg',
    'gap-section-stepped': 'lg',
    'gap-nav-section': 'lg',
    'gap-section-wide': 'region',
    'gap-layout': 'region',
    'inset-tight': { x: 'sm', y: 'xs' },
    'inset-item': { x: 'lg', y: 'md' },
    'inset-item-flat': { x: 'lg', y: 'md' },
    // The sidebar: 16 on every side (decided with sio, 17.12.2026).
    'inset-nav': { x: 'lg', y: 'lg' },
    'inset-nav-item': { x: 'lg', y: 'md' },
    'inset-nav-bar': { x: 'lg', y: 'md' },
    'inset-surface': { x: 'lg', y: 'lg' },
    'inset-surface-flat': { x: 'lg', y: 'lg' },
    'inset-surface-wide': { x: 'xl', y: 'xl' },
    'inset-dialog': { x: 'xl', y: 'xl' },
    'inset-page': 'margin',
    'inset-flush': 'none',
};

// Decided with sio, 16.12.2026: exceptions whose step is chosen, not snapped. The icon or avatar to text gap of a row
// (`gap-related--12-16`, 12 → 16 today) takes gap-md (16) instead of the role's gap-sm.
const decidedExceptions = {
    'gap-related--12-16': 'md',
};

const nearest = (value, ladder, prefer) => {
    const entries = Object.entries(ladder);
    const best = Math.min(...entries.map(([, v]) => Math.abs(v - value)));
    const ties = entries.filter(([, v]) => Math.abs(v - value) === best).map(([k]) => k);
    return ties.includes(prefer) ? prefer : ties.at(-1);
};
const pair = (b, m) => ({ base: { $value: { value: b, unit: 'px' } }, md: { $value: { value: m, unit: 'px' } } });

// "role.gap-related" -> Set of dimensions ('' for a name with no dimension level)
const names = new Map();
for (const p of tok.keys()) {
    const s = p.split('.');
    if (s[0] !== 'space') {
        continue;
    }
    const key = `${s[1]}.${s[2]}`;
    if (!names.has(key)) {
        names.set(key, new Set());
    }
    names.get(key).add(s.length === 5 ? s[3] : '');
}

const result = { role: {}, size: {}, exception: {} };
const log = [];
for (const [key, dims] of names) {
    const [kind, name] = key.split('.');
    const role = name.split('--')[0];
    const decision = profile.decided[role] ?? decided[role];
    const followsRole = kind === 'exception' && profile.followRole.includes(role);
    const node = {};
    const steps = {};

    // An inset exception with the same value on both axes stays square: both axes snap like its x axis.
    const insetDims = [...dims].filter((dim) => dim === 'x' || dim === 'y');
    const isSquare =
        kind === 'exception' && insetDims.length === 2 && res(`space.${key}.x.base`) === res(`space.${key}.y.base`);

    for (const dim of dims) {
        if (dim === 'height') {
            // A size, not a space: only a profile that resizes controls sets it.
            const height = kind === 'size' ? profile.heights[name] : undefined;
            if (height != null) {
                node.height = pair(height, height);
                log.push(`${name}.height: ${res(`space.${key}.height.base`)} -> ${height}`);
            }
            continue;
        }
        const path = `space.${key}${dim ? `.${dim}` : ''}.base`;
        const base = res(path);
        const isGap = dim === '' ? role.startsWith('gap-') : dim === 'gap';
        const preferDim = isSquare && dim === 'y' ? 'x' : dim;
        const prefer = decidedExceptions[name] ?? (typeof decision === 'object' ? decision[preferDim] : decision);
        const isDecidedException = decidedExceptions[name] != null;
        let value;
        let step;

        if (prefer === 'none') {
            value = [base, base];
            step = 'inset-none';
        } else if (prefer === 'margin' && dim === 'y') {
            // The top and bottom of a page are page regions, not margins.
            value = REGION;
            step = 'layout-region';
        } else if (prefer === 'margin' && base >= 64) {
            // A deliberately narrow column (the wizard's 112px gutter) keeps its value.
            value = [base, base];
            step = undefined;
        } else if (prefer === 'margin') {
            value = MARGIN;
            step = 'layout-margin';
        } else if (isGap && (prefer === 'region' || base >= 40)) {
            value = REGION;
            step = 'layout-region';
        } else {
            const ladder = isGap ? GAP : INSET;
            const s =
                (kind === 'role' || followsRole || isDecidedException) && prefer != null
                    ? prefer
                    : nearest(base, ladder, prefer);
            value = [ladder[s], ladder[s]];
            step = `${isGap ? 'gap' : 'inset'}-${s}`;
        }

        if (step != null) {
            steps[dim || 'value'] = step;
        }
        if (dim) {
            node[dim] = pair(...value);
        } else {
            Object.assign(node, pair(...value));
        }
        log.push(`${name}${dim ? `.${dim}` : ''}: ${base} -> ${value.join('→')} (${step})`);
    }

    if (Object.keys(steps).length > 0 || node.height != null) {
        result[kind][name] = { $extensions: { 'org.aragon.sio': { step: steps } }, ...node };
    }
}

const descriptions = {
    normal: 'Spacing preview "simple-sio" (Sio – Normal): every gap, inset and control spacing name of the kit and the app snapped to the step model of the design review, one value per step on any axis (gap xs 4, sm 8, md 16, lg 24; inset xs 4, sm 8, md 12, lg 16, xl 24; layout margin 16→24, region 40→48). Only layout values grow at md; control heights are left as they are. $extensions record the step of each dimension. Generated by .claude/docs/design-tokens-review/scripts/simple-sio.mjs; see 07-spacing-simplified.md.',
    updated:
        'Spacing preview "simple-sio-updated" (Sio – Updated): Sio – Normal plus the density proposal of the design review, after GitHub (Primer) and Linear: one row padding (16 × 12) and one surface padding (16) wherever exceptions differed, page regions 32→40. Control heights and navigation rows stay as in Sio – Normal. $extensions record the step of each dimension. Generated by .claude/docs/design-tokens-review/scripts/simple-sio.mjs updated; see 07-spacing-simplified.md, section 8.',
};
const doc = {
    $schema: 'https://www.designtokens.org/schemas/2025.10/format.json',
    $description: descriptions[profileName],
    space: { $type: 'dimension', ...result },
};
writeFileSync(out, `${JSON.stringify(doc, null, 4)}\n`);
