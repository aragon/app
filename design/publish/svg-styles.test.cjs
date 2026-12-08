'use strict';
// Unit tests of svg-styles.cjs, on inline SVGs.
const test = require('node:test');
const assert = require('node:assert/strict');
const { inlineSvgStyles } = require('./svg-styles.cjs');

test('turns the class rules of a <style> into attributes and removes it', () => {
    const svg =
        '<svg><style type="text/css">.st0{fill:#213147;}</style><path class="st0" d="M0"/></svg>';
    assert.equal(
        inlineSvgStyles(svg, 'a.svg'),
        '<svg><path fill="#213147" d="M0"/></svg>',
    );
});

test('removes a <style> nested in another, which one pass would leave behind', () => {
    const svg =
        '<svg><sty<style></style>le>.a{stroke:red}</style><path class="a"/></svg>';
    assert.equal(
        inlineSvgStyles(svg, 'a.svg'),
        '<svg><path stroke="red"/></svg>',
    );
});

test('removes a <style> in any case, and with a space in its closing tag', () => {
    const svg =
        '<svg><STYLE>.a{fill:red}</STYLE><style>.b{stroke:blue}</style ><path class="a b"/></svg>';
    assert.equal(
        inlineSvgStyles(svg, 'a.svg'),
        '<svg><path fill="red" stroke="blue"/></svg>',
    );
});

test('leaves an element whose name only starts with "style"', () => {
    const svg = '<svg><styles>.a{fill:red}</styles><path class="a"/></svg>';
    assert.equal(inlineSvgStyles(svg, 'a.svg'), svg);
});

test('refuses a <style> that is never closed, naming the file', () => {
    assert.throws(
        () =>
            inlineSvgStyles(
                '<svg><sty<style></style>le>.a{fill:red}</svg>',
                'mock/b.svg',
            ),
        /mock\/b\.svg/,
    );
});
