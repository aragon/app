'use strict';
// The canvas strips <style> from an uploaded SVG: turn simple class rules (".st0{fill:#213147;}") into attributes.

// Removes every <style> element of the SVG, keeping its class rules, then writes them as attributes. The removal runs
// until nothing changes, so a <style> nested in another (`<sty<style></style>le>`) goes too. A <style> left after that
// (one never closed) throws with the file name rather than upload a style the canvas would strip. Tag names match in
// any case.
const inlineSvgStyles = (svg, file) => {
    const rules = {};
    const collect = (_, css) => {
        for (const [, name, body] of css.matchAll(
            /\.([\w-]+)\s*\{([^}]*)\}/g,
        )) {
            rules[name] = body
                .split(';')
                .map((decl) => decl.split(':').map((part) => part.trim()))
                .filter(([property, value]) => property && value);
        }
        return '';
    };
    let withoutStyle = svg;
    let previous;
    do {
        previous = withoutStyle;
        withoutStyle = withoutStyle.replace(
            /<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi,
            collect,
        );
    } while (withoutStyle !== previous);
    if (/<style\b/i.test(withoutStyle)) {
        throw new Error(
            `${file}: a <style> element is left, so it cannot be turned into attributes`,
        );
    }
    return withoutStyle.replace(/class="([\w\s-]+)"/g, (match, names) => {
        const decls = names.split(/\s+/).flatMap((name) => rules[name] ?? []);
        return decls.length > 0
            ? decls
                  .map(([property, value]) => `${property}="${value}"`)
                  .join(' ')
            : match;
    });
};

module.exports = { inlineSvgStyles };
