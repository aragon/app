// The role utilities of the hand-written role CSS, for `design-system/tokens/variables.json`: per file, each utility
// and the variables it reads, so a tool that reads a class's token (the app's role inspector) follows the CSS instead
// of a copy of it.

import assert from 'node:assert/strict';

// The hand-written files that declare role utilities, in `src/theme/tokens/`.
export const ROLE_FILES = ['colorRoles', 'spacingRoles', 'typeRoles'];

// `@utility <name> { … }` -> the body, to the closing brace of the same depth.
const utilityBodies = function* (css) {
    for (const match of css.matchAll(/@utility\s+([\w-]+(?:-\*)?)\s*\{/g)) {
        let depth = 1;
        let end = match.index + match[0].length;
        for (; depth > 0 && end < css.length; end++) {
            depth += css[end] === '{' ? 1 : css[end] === '}' ? -1 : 0;
        }
        assert.equal(depth, 0, `@utility ${match[1]}: no closing brace`);
        yield [match[1], css.slice(match.index + match[0].length, end - 1)];
    }
};

// Utility name (`px-*`, `type-strong`) -> every value it reads, in the order it declares them, each the variable
// prefixes it falls back through (`[["--guk-space-x-", "--guk-space-gap-"]]`). The `md` variant reads the same
// variables stepped, so only the base declarations count; a value read twice (`space-x-*`) counts once.
export const parseUtilities = (css) =>
    Object.fromEntries(
        [...utilityBodies(css.replace(/\/\*[\s\S]*?\*\//g, ''))].map(([name, body]) => {
            const base = body.replace(/@variant\s+md\s*\{[^{}]*\}/g, '');
            const values = [...base.matchAll(/--value\(([^)]*)\)/g)].map(([, args]) =>
                args.split(',').map((arg) => {
                    const variable = arg.trim();
                    assert.match(variable, /^--[\w-]+-\*$/, `@utility ${name}: --value(${args}) reads no variable`);
                    return variable.slice(0, -1);
                }),
            );
            const unique = [...new Map(values.map((value) => [value.join(), value])).values()];
            assert.equal(
                name.endsWith('-*'),
                unique.length > 0,
                `@utility ${name}: a functional utility reads --value()`,
            );
            return [name, unique];
        }),
    );
