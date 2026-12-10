import { addressUtils } from '../../utils';

/**
 * Separates the workspace name from the label in the text form of a name from another workspace. It is not allowed in
 * any name, so a `›` in that text form always comes from the kit.
 */
export const ADDRESS_TEXT_SEPARATOR = '›';

/**
 * Where an address name comes from. The order of the tiers (see `ADDRESS_SOURCE_TIERS`) decides which one is shown.
 */
export type AddressSource = 'workspace' | 'other-workspace' | 'dao' | 'ens';

/**
 * Where a name the caller gives comes from: its token's metadata, a verified contract, ENS, OSx metadata (the own name of
 * a DAO, a plugin or an account), a gauge's metadata, or an Aragon profile.
 */
export type AddressNameSource = 'token' | 'contract' | 'ens' | 'osx' | 'gauge' | 'profile';

/**
 * A name the caller gives an address, with where it comes from. A name the app writes itself (such as "Anyone") has no
 * source, and shows none.
 */
export interface IAddressName {
    label: string;
    source?: AddressNameSource;
}

/**
 * A name to give `AddressOutput`, or none for an empty or missing label.
 */
export const addressName = (label: string | null | undefined, source?: AddressNameSource): IAddressName | undefined =>
    label ? { label, source } : undefined;

/**
 * Tiers in order of preference: your own names, then other workspaces, then the names of DAOs and their plugins, then
 * ENS.
 */
export const ADDRESS_SOURCE_TIERS: readonly AddressSource[] = ['workspace', 'other-workspace', 'dao', 'ens'];

export interface IAddressEntry {
    /**
     * Name of the address. An entry without a label is ignored.
     */
    label: string;
    source: AddressSource;
    /**
     * Name of the workspace, only for the `other-workspace` source. Untrusted text.
     */
    sourceLabel?: string;
}

/**
 * The only codes `useResolveAddress` returns.
 */
export type AddressWarning =
    /** The label starts with `0x`. It is shown with a warning. */
    | 'looks-like-address'
    /** The label fails the safety checks: it is shown with a warning, its unsafe characters made visible. */
    | 'invalid-label'
    /** The label looks like an address (`0x` and 6 or more hex digits): shown with a warning, never where you sign. */
    | 'address-like-name'
    /** A name that is not yours is the same as one of yours, for a different address. */
    | 'same-name-as-yours';

export type AddressNameError =
    | 'empty'
    | 'too-long'
    | 'invalid-characters'
    | 'extra-spaces'
    | 'contains-separator'
    | 'looks-like-address'
    | 'looks-like-short-address'
    | 'looks-like-ens'
    | 'confusing-word';

export type AddressNameResult =
    | { ok: true; warnings: Extract<AddressWarning, 'looks-like-address'>[] }
    | { ok: false; reason: AddressNameError };

export type AddressLikeKind = 'address' | 'prefix';

const MAX_SAFE_LENGTH = 64;
const MAX_NAME_LENGTH = 40;
const MAX_SOURCE_LABEL_LENGTH = 12;
const CONFUSING_WORDS = new Set(['official', 'verified', 'authentic', 'audited', 'trusted', 'legit']);

const codePointLength = (text: string) => Array.from(text).length;

// Control and format characters (bidi and zero-width included), characters that are invisible by default (Hangul
// fillers, variation selectors), line and paragraph separators, surrogates that are alone, and every space other than
// U+0020 (U+2800, the blank braille pattern, looks like a space too).
const unsafeCharacter = /[\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}\p{Zl}\p{Zp}\p{Cs}\u2800]|[^\S ]/u;
const manyCombiningMarks = /\p{M}{4,}/u;
// The two invisible characters an emoji is built with, and the only ones a name may hold: the emoji form selector
// after a pictograph (❤️), and the zero-width joiner between two pictographs (👩‍💻), the first one with a skin tone or
// the selector if any (👩🏽‍💻, ❤️‍🔥).
const emojiPart =
    /(?<=\p{Extended_Pictographic})\u{FE0F}|(?<=\p{Extended_Pictographic}[\u{FE0F}\u{1F3FB}-\u{1F3FF}]?)\u200D(?=\p{Extended_Pictographic})/u;
const emojiParts = new RegExp(emojiPart.source, 'gu');

const hasUnsafeCharacters = (text: string) => {
    const withoutEmojiParts = text.replace(emojiParts, '');

    return unsafeCharacter.test(withoutEmojiParts) || manyCombiningMarks.test(withoutEmojiParts);
};

// Whether the character at this position is part of an emoji.
const isEmojiPart = (text: string, offset: number) => {
    const atOffset = new RegExp(emojiPart.source, 'uy');
    atOffset.lastIndex = offset;

    return atOffset.test(text);
};

// What a name shown with a warning writes as a code: the unsafe characters and the separator, which a name may not fake.
const charactersToReveal = new RegExp(`${unsafeCharacter.source}|${ADDRESS_TEXT_SEPARATOR}`, 'gu');

const toVisibleCode = (character: string) =>
    `‹U+${(character.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, '0')}›`;

/**
 * A name that fails the safety checks, ready to be shown: each hidden, control or look-alike space character, each `›`
 * and each mark of a stack of combining marks is written as its code, such as `‹U+200B›`. Emoji stay as they are.
 */
export const revealUnsafeCharacters = (text: string) =>
    // The separator first: the codes written next carry one of their own.
    text
        .replace(charactersToReveal, (character: string, offset: number) =>
            isEmojiPart(text, offset) ? character : toVisibleCode(character),
        )
        .replace(new RegExp(manyCombiningMarks.source, 'gu'), (marks) => marks.replace(/./gsu, toVisibleCode));

// Unicode normalisation (NFKC turns full-width `０ｘ` into `0x`), then lowercase.
const toStandardForm = (text: string) => text.normalize('NFKC').toLowerCase();

/**
 * Key of an address in the entries of the provider. Network `0` means all networks.
 */
export const addressEntryKey = (address: string, chainId: number) => `${address.toLowerCase()}:${chainId}`;

// Characters that look like others, mapped to the one they look like. The one table for two uses: whether a name
// imitates an address, and whether two names look the same. It is read after the standard form, so the text is already
// lowercase and its full-width forms (`０ｘ`) are plain. Only these checks use it: a name is shown as it was written.
const lookAlikes: Record<string, string> = {
    // Like `0`: the letter o, the Greek omicron, the Cyrillic o, the Armenian o and the small capital o.
    o: '0',
    ο: '0',
    о: '0',
    օ: '0',
    ᴏ: '0',
    // Like `x`: the multiplication signs, the cross mark, the Cyrillic ha and the Greek chi.
    '×': 'x',
    '⨯': 'x',
    '✕': 'x',
    х: 'x',
    χ: 'x',
    // Like the digits 3, 4 and 6: the Cyrillic ze, che and be (lowercase, as the standard form reads them).
    з: '3',
    ч: '4',
    б: '6',
    // Like `1`, a hex digit: the letters l and i (the lowercase of I), the dotless i and the vertical bar.
    l: '1',
    i: '1',
    ı: '1',
    '|': '1',
    // Like the hex letters a to f: their Cyrillic and Greek twins.
    а: 'a',
    α: 'a',
    ь: 'b',
    с: 'c',
    ϲ: 'c',
    ԁ: 'd',
    е: 'e',
    ε: 'e',
};

// The text as the eye reads it: standard form, then every look-alike mapped.
const toSkeleton = (text: string) =>
    Array.from(toStandardForm(text), (character) => lookAlikes[character] ?? character).join('');

// The form used to compare names: the skeleton with no space at the ends and single spaces inside, so names that differ
// only by look-alikes (`Wallet 3` and `Wallet з`) are the same name. The emoji form selector (U+FE0F) changes nothing to
// the eye, so it is left out.
const toComparableName = (text: string) => toSkeleton(text).replaceAll('\uFE0F', '').trim().replace(/\s+/gu, ' ');

// The short form of an address: 3 or more hex characters on each side of an ellipsis (`…`, `⋯`, 2 or 3 dots or middle
// dots). Digits alone on both sides are a range, such as `2024..2025`, not an address.
const shortAddressForm = /([0-9a-f]{3,})(?:…|⋯|\.{2,3}|·{2,3})([0-9a-f]{3,})/gu;
const isDigits = (text: string) => /^\d+$/.test(text);

const looksLikeShortAddress = (text: string) =>
    [...toSkeleton(text).matchAll(shortAddressForm)].some(
        ([, start = '', end = '']) => !(isDigits(start) && isDigits(end)),
    );

// `0x` and hex digits: 6 or more anywhere once spaces and signs are removed, or 4 or more at the start of a word.
const looksLikeAddressStart = (text: string) =>
    /0x[0-9a-f]{6,}/.test(toStandardForm(text).replace(/[^\p{L}\p{N}]/gu, '')) ||
    /(?:^|[^\p{L}\p{N}])0x[0-9a-f]{4,}/u.test(toSkeleton(text));

/**
 * The one rule that tells whether a name looks like an address, shared by the form, the provider and the app.
 * - `address`, any of:
 *   - after removing every character that is not a letter or a digit, it contains `0x` and 6 or more hex digits;
 *   - read with its look-alikes mapped (`O` as `0`, `×` as `x`, `l` as `1`), a word starts with `0x` and 4 or more hex
 *     characters (`OxAbC1…`);
 *   - read the same way, 3 or more hex characters stand on each side of `…`, `⋯`, 2 or 3 dots or middle dots, the
 *     short form of an address (`AbC1…dEf2`), unless both sides are digits only (`2024..2025`).
 * - `prefix`: it only starts with `0x` (`0xDAO`).
 */
export const classifyAddressLike = (text: string): AddressLikeKind | null => {
    if (looksLikeAddressStart(text) || looksLikeShortAddress(text)) {
        return 'address';
    }

    return toStandardForm(text).trim().startsWith('0x') ? 'prefix' : null;
};

const getUnsafeReason = (text: string): 'empty' | 'too-long' | 'contains-separator' | 'invalid-characters' | null => {
    if (text.trim().length === 0) {
        return 'empty';
    }

    if (text.includes(ADDRESS_TEXT_SEPARATOR)) {
        return 'contains-separator';
    }

    if (hasUnsafeCharacters(text)) {
        return 'invalid-characters';
    }

    return codePointLength(text) > MAX_SAFE_LENGTH ? 'too-long' : null;
};

/**
 * Whether a text can be shown as a name: not empty, at most 64 code points, with no hidden, control or look-alike
 * space character, no stack of combining marks and no `›`.
 */
export const isSafeToDisplay = (text: string) => getUnsafeReason(text) == null;

/**
 * Checks an entry, whatever its source. Returns `ok: false` for an entry that must not be shown, or the warnings of one
 * that can be. The `same-name-as-yours` check needs the other entries, so the provider adds it.
 */
export const checkLabel = (
    entry: Pick<IAddressEntry, 'label' | 'sourceLabel'> & Partial<Pick<IAddressEntry, 'source'>>,
): { ok: true; warnings: Extract<AddressWarning, 'looks-like-address'>[] } | { ok: false; isAddressLike: boolean } => {
    // An empty workspace text is no text: the generic one shows instead. Your own workspace's name is yours,
    // only shown (with its hidden characters revealed): it does not make your names fail.
    const sourceLabel = entry.source === 'workspace' ? undefined : entry.sourceLabel;
    const texts = [entry.label, sourceLabel || undefined].filter((text) => text != null);
    const kind = classifyAddressLike(entry.label);
    // Another workspace named like an address imitates one as much as a name does.
    const isAddressLike = kind === 'address' || (sourceLabel != null && classifyAddressLike(sourceLabel) === 'address');

    if (!texts.every(isSafeToDisplay) || isAddressLike) {
        return { ok: false, isAddressLike };
    }

    return { ok: true, warnings: kind === 'prefix' ? ['looks-like-address'] : [] };
};

const warnedMessages = new Set<string>();

// Warns the developer once per message, never in production.
const warnOnce = (message: string) => {
    // Bundlers write the mode in place of `process.env.NODE_ENV`; without one, `process` may not exist.
    const isProduction = typeof process !== 'undefined' && process.env.NODE_ENV === 'production';

    if (isProduction || warnedMessages.has(message)) {
        return;
    }

    warnedMessages.add(message);
    // biome-ignore lint/suspicious/noConsole: a warning for developers, never shown in production.
    console.warn(message);
};

/**
 * Tells the developer, once per value and never in production, that an override name was dropped by the checks.
 */
export const warnDroppedOverride = (component: string, prop: string, value: string) =>
    warnOnce(`${component}: the ${prop} "${value}" fails the name checks, so the resolved name shows instead.`);

/**
 * Tells the developer, once per value and never in production, that `AddressOutput` got a value that is not an address.
 */
export const warnNotAnAddress = (value: string) =>
    warnOnce(`AddressOutput: "${value}" is not an address. Show it with HashOutput.`);

/**
 * Cuts the name of a workspace at 12 code points, with an ellipsis.
 */
export const truncateSourceLabel = (text: string) => {
    const characters = Array.from(text);

    return characters.length > MAX_SOURCE_LABEL_LENGTH
        ? `${characters.slice(0, MAX_SOURCE_LABEL_LENGTH).join('')}…`
        : text;
};

/**
 * The text form of a name, for places that cannot draw a chip: the label alone, or `<workspace> › <label>` for a name
 * from another workspace.
 */
export const formatAddressText = (entry: Pick<IAddressEntry, 'label' | 'source' | 'sourceLabel'>) =>
    entry.source === 'other-workspace' && entry.sourceLabel != null
        ? `${truncateSourceLabel(entry.sourceLabel)} ${ADDRESS_TEXT_SEPARATOR} ${entry.label}`
        : entry.label;

/**
 * The truncated address, or the value as is when it is not an address.
 */
export const formatShortAddress = (value = '') => addressUtils.truncateHash(addressUtils.truncateAddress(value));

const looksLikeEns = (text: string) => {
    if (/\s/u.test(text)) {
        return false;
    }

    const parts = text.split(/[.。．｡]/u);
    const last = parts.at(-1) ?? '';

    return (
        parts.length >= 2 && parts.every((part) => part.length > 0) && codePointLength(last) >= 2 && /\p{L}/u.test(last)
    );
};

const hasConfusingWord = (text: string) =>
    toStandardForm(text)
        .split(/[^\p{L}\p{N}]+/u)
        .some((word) => CONFUSING_WORDS.has(word));

/**
 * Checks a name typed by a user, or read back from storage, before it is saved.
 */
export const validateName = (text: string): AddressNameResult => {
    const unsafe = getUnsafeReason(text);

    if (unsafe != null && unsafe !== 'too-long') {
        return { ok: false, reason: unsafe };
    }

    if (text !== text.trim() || text.includes('  ')) {
        return { ok: false, reason: 'extra-spaces' };
    }

    if (codePointLength(text) > MAX_NAME_LENGTH) {
        return { ok: false, reason: 'too-long' };
    }

    const kind = classifyAddressLike(text);

    if (kind === 'address') {
        // The short form alone gets its own reason, so the error says why.
        return { ok: false, reason: looksLikeAddressStart(text) ? 'looks-like-address' : 'looks-like-short-address' };
    }

    if (looksLikeEns(text)) {
        return { ok: false, reason: 'looks-like-ens' };
    }

    if (hasConfusingWord(text)) {
        return { ok: false, reason: 'confusing-word' };
    }

    return { ok: true, warnings: kind === 'prefix' ? ['looks-like-address'] : [] };
};

/**
 * The form of a name used to compare it with other names: two names that differ only by look-alike characters compare
 * equal.
 */
export const normalizeName = toComparableName;
