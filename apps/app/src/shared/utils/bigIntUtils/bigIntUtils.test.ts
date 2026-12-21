import { bigIntUtils } from './bigIntUtils';

describe('bigIntUtils', () => {
    describe('safeParse', () => {
        // --- Basic conversions ---

        it('converts a plain integer string', () => {
            expect(bigIntUtils.safeParse('123')).toBe(BigInt(123));
        });

        it('converts a large integer string with full precision', () => {
            expect(bigIntUtils.safeParse('10000000000000000000000000')).toBe(
                BigInt('10000000000000000000000000'),
            );
        });

        it('converts a number type', () => {
            expect(bigIntUtils.safeParse(42)).toBe(BigInt(42));
        });

        it('passes through existing bigint', () => {
            expect(bigIntUtils.safeParse(BigInt(100))).toBe(BigInt(100));
        });

        it('converts zero from all types', () => {
            expect(bigIntUtils.safeParse('0')).toBe(BigInt(0));
            expect(bigIntUtils.safeParse(0)).toBe(BigInt(0));
            expect(bigIntUtils.safeParse(BigInt(0))).toBe(BigInt(0));
        });

        it('handles hex strings', () => {
            expect(bigIntUtils.safeParse('0xff')).toBe(BigInt(255));
        });

        it('handles hex strings that contain "e"', () => {
            expect(bigIntUtils.safeParse('0x1e')).toBe(BigInt(30));
        });

        // --- Floating-point strings (the original bug) ---

        it('handles ".0" suffix from APIs', () => {
            expect(bigIntUtils.safeParse('10000000000000000000000000.0')).toBe(
                BigInt('10000000000000000000000000'),
            );
        });

        it('truncates fractional digits', () => {
            expect(bigIntUtils.safeParse('999.999')).toBe(BigInt(999));
        });

        // --- Scientific notation strings (precision-preserving) ---

        it('parses positive scientific notation string', () => {
            expect(bigIntUtils.safeParse('1e+25')).toBe(
                BigInt('10000000000000000000000000'),
            );
        });

        it('parses scientific notation with fractional mantissa', () => {
            expect(bigIntUtils.safeParse('1.5e3')).toBe(BigInt(1500));
        });

        it('parses negative scientific notation string', () => {
            expect(bigIntUtils.safeParse('-3e10')).toBe(
                BigInt(-30_000_000_000),
            );
        });

        it('truncates scientific notation that results in a fraction', () => {
            expect(bigIntUtils.safeParse('1.5e0')).toBe(BigInt(1));
        });

        it('handles scientific notation with uppercase E', () => {
            expect(bigIntUtils.safeParse('5E3')).toBe(BigInt(5000));
        });

        // --- Number type: large values (scientific notation internally) ---

        it('converts a large number (>= 1e21) via Math.trunc', () => {
            const result = bigIntUtils.safeParse(1e25);
            expect(result > BigInt(0)).toBe(true);
            expect(result).toBe(BigInt(Math.trunc(1e25)));
        });

        it('handles negative large number', () => {
            expect(bigIntUtils.safeParse(-1e25)).toBe(
                BigInt(Math.trunc(-1e25)),
            );
        });

        // --- Number edge cases ---

        it('returns fallback for NaN', () => {
            expect(bigIntUtils.safeParse(Number.NaN)).toBe(BigInt(0));
        });

        it('returns fallback for Infinity', () => {
            expect(bigIntUtils.safeParse(Number.POSITIVE_INFINITY)).toBe(
                BigInt(0),
            );
        });

        it('returns fallback for -Infinity', () => {
            expect(bigIntUtils.safeParse(Number.NEGATIVE_INFINITY)).toBe(
                BigInt(0),
            );
        });

        it('truncates fractional number towards zero', () => {
            expect(bigIntUtils.safeParse(3.7)).toBe(BigInt(3));
            expect(bigIntUtils.safeParse(-3.7)).toBe(BigInt(-3));
        });

        // --- Null / undefined / empty ---

        it('returns fallback for null', () => {
            expect(bigIntUtils.safeParse(null)).toBe(BigInt(0));
        });

        it('returns fallback for undefined', () => {
            expect(bigIntUtils.safeParse(undefined)).toBe(BigInt(0));
        });

        it('returns fallback for empty string', () => {
            expect(bigIntUtils.safeParse('')).toBe(BigInt(0));
        });

        it('returns fallback for whitespace-only string', () => {
            expect(bigIntUtils.safeParse('   ')).toBe(BigInt(0));
        });

        it('returns custom fallback', () => {
            expect(bigIntUtils.safeParse(null, BigInt(999))).toBe(BigInt(999));
        });

        // --- Negative and whitespace ---

        it('handles negative string', () => {
            expect(bigIntUtils.safeParse('-100')).toBe(BigInt(-100));
        });

        it('trims whitespace', () => {
            expect(bigIntUtils.safeParse('  500  ')).toBe(BigInt(500));
        });

        // --- Invalid input ---

        it('returns fallback for non-numeric strings', () => {
            expect(bigIntUtils.safeParse('abc')).toBe(BigInt(0));
        });

        it('returns fallback for malformed scientific notation', () => {
            expect(bigIntUtils.safeParse('1.2.3e5')).toBe(BigInt(0));
        });

        it('parses an exponent at the supported limit', () => {
            expect(bigIntUtils.safeParse('1e1024')).toBe(
                BigInt(10) ** BigInt(1024),
            );
        });

        it('returns fallback for an exponent past the supported limit instead of building the BigInt', () => {
            expect(bigIntUtils.safeParse('1e1025')).toBe(BigInt(0));
            expect(bigIntUtils.safeParse('1e100000000')).toBe(BigInt(0));
        });
    });

    describe('parseUnits', () => {
        it('converts a plain decimal amount to base units', () => {
            expect(bigIntUtils.parseUnits('1.5', 18)).toBe(
                BigInt('1500000000000000000'),
            );
        });

        it('keeps the full precision of long decimal amounts', () => {
            expect(
                bigIntUtils.parseUnits('885588.515160248658699836', 18),
            ).toBe(BigInt('885588515160248658699836'));
        });

        it.each([[''], ['   '], [undefined], [null]])(
            'treats %p as zero',
            (value) => {
                expect(bigIntUtils.parseUnits(value, 18)).toBe(BigInt(0));
            },
        );

        it('converts a scientific-notation amount by shifting its exponent with the decimals', () => {
            expect(bigIntUtils.parseUnits('5.60699509e-10', 18)).toBe(
                BigInt('560699509'),
            );
        });

        it('converts a positive exponent', () => {
            expect(bigIntUtils.parseUnits('1.5e3', 6)).toBe(
                BigInt('1500000000'),
            );
        });

        it('truncates fractions finer than the token decimals', () => {
            expect(bigIntUtils.parseUnits('1e-20', 18)).toBe(BigInt(0));
        });

        it('throws on values that are not a number', () => {
            expect(() => bigIntUtils.parseUnits('abc', 18)).toThrow();
        });

        it('throws on an exponent too large to shift instead of returning zero', () => {
            // The shifted exponent stringifies as "1e+21", which used to fall out of the
            // scientific path as a silent zero.
            expect(() =>
                bigIntUtils.parseUnits('1e1000000000000000000000', 18),
            ).toThrow();
        });

        it('throws on an exponent that would build a multi-million-digit BigInt', () => {
            expect(() => bigIntUtils.parseUnits('1e100000000', 18)).toThrow();
        });
    });

    describe('parseExactAmount', () => {
        it.each([
            ['a whole amount', '2', 6, BigInt(2_000_000)],
            [
                'as many decimal places as the token has',
                '1.999999',
                6,
                BigInt(1_999_999),
            ],
            [
                'trailing zeros past the decimals',
                '1.50000000',
                6,
                BigInt(1_500_000),
            ],
            ['scientific notation', '5e-1', 1, BigInt(5)],
            ['scientific notation with trailing zeros', '100e-2', 0, BigInt(1)],
            ['zero', '0', 18, BigInt(0)],
        ])('reads %s', (_, value, decimals, expected) => {
            expect(bigIntUtils.parseExactAmount(value, decimals)).toEqual(
                expected,
            );
        });

        it.each([
            ['empty', '', 6],
            ['blank', '  ', 6],
            ['more decimal places than the token has', '1.9999999', 6],
            ['a fraction that would round to zero', '0.0000004', 6],
            ['a fraction of a token with no decimals', '0.5', 0],
            ['scientific notation past the decimals', '5e-7', 6],
            ['malformed', '1abc', 6],
        ])('gives nothing for an amount that is %s', (_, value, decimals) => {
            expect(
                bigIntUtils.parseExactAmount(value, decimals),
            ).toBeUndefined();
        });
    });
});
