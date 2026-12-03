import * as packageIndex from '../../../index';
import {
    ADDRESS_TEXT_SEPARATOR,
    addressEntryKey,
    checkLabel,
    classifyAddressLike,
    formatAddressText,
    isSafeToDisplay,
    normalizeName,
    revealUnsafeCharacters,
    validateName,
} from './addressLabelUtils';

describe('addressLabelUtils', () => {
    const address = '0xd8da6bf26964af9d7eed9e03e53415d37aa96045';

    describe('addressEntryKey', () => {
        it('lowercases the address and joins the chain id', () => {
            expect(addressEntryKey('0xD8dA6BF26964aF9D7eEd9e03E53415D37aA96045', 8453)).toBe(`${address}:8453`);
            expect(addressEntryKey(address, 0)).toBe(`${address}:0`);
        });
    });

    describe('classifyAddressLike', () => {
        it.each([
            ['0x123456', 'address'],
            ['０ｘ１２３４５６', 'address'],
            ['Vault 0x1234…abcd', 'address'],
            ['Vault 0x123456', 'address'],
            ['0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045', 'address'],
            ['0xDAO', 'prefix'],
            ['0x123', 'prefix'],
            // `0x` and 4 or more hex characters at the start of a word.
            ['0x12345', 'address'],
            ['0xBeef', 'address'],
            // Look-alikes read as what they imitate.
            ['OxAbC1…dEf2', 'address'], // letter O
            ['0×AbC1…dEf2', 'address'], // multiplication sign
            ['0xAbCl…dEf2', 'address'], // lowercase L
            ['Treasury OxAbC1…dEf2', 'address'],
            ['\u041E\u0445\u0430bc1', 'address'], // Cyrillic O, ha and a
            // The short form of an address: 3 or more hex characters on each side of the ellipsis.
            ['AbC1…dEf2', 'address'],
            ['abc...def', 'address'],
            ['abc..def', 'address'],
            // More look-alikes of x, 0 and the digits 3, 4 and 6.
            ['0\u03C7abc1', 'address'], // Greek chi
            ['0\u2715abc1', 'address'], // cross mark
            ['0\u2A2Fabc1', 'address'], // vector cross product
            ['\u0585xabc1', 'address'], // Armenian o
            ['\u1D0Fxabc1', 'address'], // small capital o
            ['0x\u0417\u0427\u0431a', 'address'], // Cyrillic Ze, Che and be as 3, 4 and 6
            ['abc\u22EFdef', 'address'], // midline ellipsis
            ['abc\u00B7\u00B7def', 'address'], // two middle dots
            ['abc\u00B7\u00B7\u00B7def', 'address'],
            // Digits alone on both sides are a range, not an address.
            ['Grants 2024...2025', null],
            ['Budget 100..500', null],
            ['Q1 2024..2025', null],
            ['Cafe...Bed', 'address'],
            // Names with those letters stay names.
            ['Oliver', null],
            ['Hall', null],
            ['Oxford', null],
            ['Box Cafe', null],
            ['Xbox Face', null],
            ['Treasury', null],
            ['Box 0x12', null],
            ['', null],
        ])('classifies %p as %p', (text, expected) => {
            expect(classifyAddressLike(text)).toBe(expected);
        });

        it('refuses to save a name that imitates an address with look-alikes', () => {
            for (const name of ['OxAbC1…dEf2', '0×AbC1…dEf2', '0xAbCl…dEf2', 'Treasury OxAbC1…dEf2']) {
                expect(validateName(name)).toEqual({ ok: false, reason: 'looks-like-address' });
            }
            expect(validateName('Oliver')).toEqual({ ok: true, warnings: [] });
            // The short form gets its own reason, so the error says why.
            expect(validateName('Cafe...Bed')).toEqual({ ok: false, reason: 'looks-like-short-address' });
            expect(validateName('Grants 2024...2025')).toEqual({ ok: true, warnings: [] });
            expect(validateName('0xDAO')).toEqual({ ok: true, warnings: ['looks-like-address'] });
        });
    });

    describe('isSafeToDisplay', () => {
        it.each([
            ['Treasury', true],
            ['Tresorería ñ 財庫', true],
            ['', false],
            ['   ', false],
            ['a'.repeat(64), true],
            ['a'.repeat(65), false],
            ['😀'.repeat(64), true],
            ['😀'.repeat(65), false],
            ['bad‮name', false], // bidi override
            ['bad​name', false], // zero width space
            ['bad\u0000name', false], // control
            ['bad\nname', false],
            ['bad name', false], // line separator
            ['bad name', false], // no-break space
            ['bad　name', false], // ideographic space
            ['bad⠀name', false], // braille blank
            ['bad\uD800name', false], // lone surrogate
            ['á̂̃̄', false], // 4 combining marks in a row
            ['á̂̃', true],
            [`Workspace ${ADDRESS_TEXT_SEPARATOR} Treasury`, false],
            ['👩\u200D💻', true], // joiner between two emoji
            ['👩🏽\u200D💻', true], // with a skin tone
            ['❤️\u200D🔥', true], // with the emoji form selector
            ['a\u200Db', false], // joiner between letters
            ['👩\u200D', false], // joiner at the end
            ['Treas\u3164ury', false], // Hangul filler
            ['\u3164', false],
            ['\u115F\u1160\uFFA0', false], // other Hangul fillers
            ['Main\uFE0F Safe', false], // variation selector after a letter
            ['❤\uFE0F', true], // the emoji form selector after a pictograph
            ['a\u034Fb', false], // combining grapheme joiner
            ['a\u180Bb', false], // Mongolian variation selectors
            ['a\u180Db', false],
        ])('isSafeToDisplay(%p) is %p', (text, expected) => {
            expect(isSafeToDisplay(text)).toBe(expected);
        });
    });

    describe('revealUnsafeCharacters', () => {
        it('is exported from the package, for apps that show a stored name in text', () => {
            expect(packageIndex.revealUnsafeCharacters).toBe(revealUnsafeCharacters);
        });

        it.each([
            ['Tre\u200Basury', 'Tre‹U+200B›asury'], // zero width space
            ['bad\u200Fname', 'bad‹U+200F›name'], // right-to-left mark
            ['a\u200Db', 'a‹U+200D›b'], // a lone joiner
            ['👩\u200D💻 team', '👩\u200D💻 team'], // a joined emoji stays
            ['❤\uFE0F\u200D🔥', '❤\uFE0F\u200D🔥'],
            ['Treas\u3164ury', 'Treas‹U+3164›ury'], // Hangul filler
            ['Main\uFE0F Safe', 'Main‹U+FE0F› Safe'], // variation selector after a letter
            [`A ${ADDRESS_TEXT_SEPARATOR} B`, 'A ‹U+203A› B'],
            ['a\u0301\u0302\u0303\u0304', 'a‹U+0301›‹U+0302›‹U+0303›‹U+0304›'],
            ['Vault 0x123456', 'Vault 0x123456'], // an address in disguise has nothing hidden: its warning flags it
        ])('writes %p as %p', (text, expected) => {
            expect(revealUnsafeCharacters(text)).toBe(expected);
        });

        it('leaves a name that passes the checks as it is', () => {
            expect(revealUnsafeCharacters('Tresorería ñ 財庫 😀')).toBe('Tresorería ñ 財庫 😀');
        });
    });

    describe('normalizeName', () => {
        it.each([
            ['Wallet 3', 'Wallet \u0437'], // Cyrillic ze
            ['Treasury', 'Tre\u0430sury'], // Cyrillic a
            ['Hall', 'Ha11'],
            ['Bob', 'B0b'],
            ['Main Safe', '  main   SAFE '],
        ])('reads %p and %p as the same name', (first, second) => {
            expect(normalizeName(first)).toBe(normalizeName(second));
        });

        it.each([
            ['Wallet 3', 'Wallet 4'],
            ['Treasury', 'Treasure'],
            ['Hall', 'Hull'],
        ])('reads %p and %p as different names', (first, second) => {
            expect(normalizeName(first)).not.toBe(normalizeName(second));
        });
    });

    describe('checkLabel', () => {
        it('keeps a safe label with no warnings', () => {
            expect(checkLabel({ label: 'Treasury', source: 'workspace' })).toEqual({ ok: true, warnings: [] });
        });

        it('fails a label that looks like an address or is unsafe', () => {
            expect(checkLabel({ label: 'Vault 0x123456', source: 'ens' })).toEqual({ ok: false, isAddressLike: true });
            expect(checkLabel({ label: 'a‮b', source: 'workspace' })).toEqual({ ok: false, isAddressLike: false });
        });

        it('refuses a name that hides a variation selector, so it cannot pass as another', () => {
            expect(validateName('Main\uFE0F Safe')).toEqual({ ok: false, reason: 'invalid-characters' });
            expect(checkLabel({ label: 'Main\uFE0F Safe', source: 'other-workspace' })).toEqual({
                ok: false,
                isAddressLike: false,
            });
        });

        it('passes a joined emoji, as saving does', () => {
            expect(checkLabel({ label: '👩\u200D💻 team', source: 'workspace' })).toEqual({ ok: true, warnings: [] });
            expect(validateName('👩\u200D💻 team')).toEqual({ ok: true, warnings: [] });
        });

        it('keeps an 0x prefix with a warning', () => {
            expect(checkLabel({ label: '0xDAO', source: 'workspace' })).toEqual({
                ok: true,
                warnings: ['looks-like-address'],
            });
        });

        it('passes your own name whatever the name of your workspace, which is only shown', () => {
            expect(checkLabel({ label: 'A', source: 'workspace', sourceLabel: 'W\u200B' })).toEqual({
                ok: true,
                warnings: [],
            });
        });

        it('fails an entry whose workspace or network text is unsafe', () => {
            expect(checkLabel({ label: 'A', source: 'other-workspace', sourceLabel: 'W​' })).toEqual({
                ok: false,
                isAddressLike: false,
            });
            expect(checkLabel({ label: 'A', source: 'workspace', networkLabel: 'N › x' })).toEqual({
                ok: false,
                isAddressLike: false,
            });
        });

        it('treats another workspace named like an address as an address-like name', () => {
            expect(checkLabel({ label: 'Treasury', source: 'other-workspace', sourceLabel: '0xa0b8…eb48' })).toEqual({
                ok: false,
                isAddressLike: true,
            });
        });
    });

    describe('formatAddressText', () => {
        it('returns the label alone for own and ENS names', () => {
            expect(formatAddressText({ label: 'Treasury', source: 'workspace' })).toBe('Treasury');
            expect(formatAddressText({ label: 'vitalik.eth', source: 'ens' })).toBe('vitalik.eth');
        });

        it('puts the workspace name first for another workspace, cut at 12 code points', () => {
            expect(
                formatAddressText({ label: 'Treasury', source: 'other-workspace', sourceLabel: 'Workspace C' }),
            ).toBe(`Workspace C ${ADDRESS_TEXT_SEPARATOR} Treasury`);
            expect(formatAddressText({ label: 'T', source: 'other-workspace', sourceLabel: 'abcdefghijklmnop' })).toBe(
                `abcdefghijkl… ${ADDRESS_TEXT_SEPARATOR} T`,
            );
        });
    });

    describe('validateName', () => {
        it.each([
            ['', 'empty'],
            ['  ', 'empty'],
            ['a'.repeat(41), 'too-long'],
            ['Work › Treasury', 'contains-separator'],
            ['bad​name', 'invalid-characters'],
            ['Main  Safe', 'extra-spaces'],
            ['Main Safe ', 'extra-spaces'],
            [' Main Safe', 'extra-spaces'],
            ['0x123456', 'looks-like-address'],
            ['Vault 0x123456', 'looks-like-address'],
            ['treasury.eth', 'looks-like-ens'],
            ['Treasury.v2', 'looks-like-ens'],
            ['treasury。eth', 'looks-like-ens'],
            ['Official Treasury', 'confusing-word'],
            ['Official-', 'confusing-word'],
            ['Verified', 'confusing-word'],
        ])('rejects %p with %p', (text, reason) => {
            expect(validateName(text)).toEqual({ ok: false, reason });
        });

        it.each(['Treasury', 'Treasury v2', 'v1.5', 'Mr. Smith', '0fficial', 'a'.repeat(40)])('accepts %p', (text) => {
            expect(validateName(text)).toEqual({ ok: true, warnings: [] });
        });

        it('accepts 0xDAO with a warning', () => {
            expect(validateName('0xDAO')).toEqual({ ok: true, warnings: ['looks-like-address'] });
        });
    });

    it('feeds the form and the provider rule the same cases', () => {
        // Invariant 8: both use classifyAddressLike, so `address` is a form error and a dropped label.
        for (const text of ['0x123456', 'Vault 0x123456', '０ｘ１２３４５６']) {
            expect(validateName(text)).toEqual({ ok: false, reason: 'looks-like-address' });
            expect(checkLabel({ label: text, source: 'workspace' })).toEqual({ ok: false, isAddressLike: true });
        }
        expect(validateName('0xDAO')).toEqual({ ok: true, warnings: ['looks-like-address'] });
        expect(checkLabel({ label: '0xDAO', source: 'workspace' })).toEqual({
            ok: true,
            warnings: ['looks-like-address'],
        });
    });
});
