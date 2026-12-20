import {
    type CSSProperties,
    type ReactNode,
    useCallback,
    useEffect,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react';
import tokenPreviews from '../tokenPreviews.json';
import { cssVar, literalOf, modeAliasOf, pathOfVar, type TokenAxis } from './tokenSource';

export {
    aliasLabelOf,
    aliasTargetOf,
    cssVar,
    descriptionOf,
    literalOf,
    modeAliasOf,
    pathOfVar,
    type TokenAxis,
    varOfPath,
} from './tokenSource';

/**
 * Shared building blocks of the semantic-token pages (`src/theme/tokens/semantic/*.mdx`). Names and descriptions come
 * from the token source (DTCG JSON), values from the browser, so a page never repeats a value by hand.
 *
 * Everything here styles itself inline with CSS variables (`cssVar`), never with a Tailwind class: the pages are left
 * out of Tailwind's scan (`@source not` in the root `index.css`), so a class written only on a page does not exist.
 */

// ---------------------------------------------------------------------------------------------------------------------
// Source helpers

export interface IFlatToken {
    /**
     * Dot path of the token in its source file, without the root group (`bg.surface.primary`).
     */
    path: string;
    /**
     * The `$description` of the token itself, if it has one.
     */
    description?: string;
    /**
     * The `$description` of its closest group that has one, if the token has none of its own.
     */
    groupDescription?: string;
    /**
     * The raw `$value` in the source (a reference such as `{color.neutral.0}`, or a literal).
     */
    value: unknown;
}

interface TokenGroup {
    [key: string]: unknown;
}

/**
 * Flattens a DTCG group into its tokens, in source order.
 */
export const flattenTokens = (group: TokenGroup, prefix = '', inherited?: string): IFlatToken[] => {
    const groupDescription = typeof group.$description === 'string' ? group.$description : inherited;

    return Object.entries(group).flatMap(([key, child]) => {
        if (key.startsWith('$') || child == null || typeof child !== 'object') {
            return [];
        }

        const node = child as TokenGroup;
        const path = prefix ? `${prefix}.${key}` : key;

        if ('$value' in node) {
            const description = typeof node.$description === 'string' ? node.$description : undefined;
            return [
                { path, description, groupDescription: description ? undefined : groupDescription, value: node.$value },
            ];
        }

        return flattenTokens(node, path, groupDescription);
    });
};

/**
 * The own keys of a group, without its `$` properties.
 */
export const ownKeys = (group: unknown) =>
    Object.keys((group as TokenGroup | undefined) ?? {}).filter((key) => !key.startsWith('$'));

// ---------------------------------------------------------------------------------------------------------------------
// Modes

export interface IAxisMode {
    /**
     * The value of the `data-*` attribute, none for Current.
     */
    mode?: string;
    /**
     * The name people see.
     */
    label: string;
}

/**
 * The modes of an axis, Current first, each with its label and the attribute value to set (none for Current).
 */
export const getAxisModes = (axis: TokenAxis): IAxisMode[] => {
    const entry = tokenPreviews.find(({ attribute }) => attribute === axis);
    const labels = (entry?.labels ?? {}) as Record<string, string | undefined>;

    return [
        { mode: undefined, label: labels.today ?? 'Current' },
        ...(entry?.modes ?? []).map((mode) => ({ mode, label: labels[mode] ?? mode })),
    ];
};

/**
 * The modes of an axis as prose: "Current, Sio – Light and Sio – Dark".
 */
export const AxisModeNames: React.FC<{ axis: TokenAxis }> = ({ axis }) => {
    const labels = getAxisModes(axis).map(({ label }) => label);
    return <>{labels.length > 1 ? `${labels.slice(0, -1).join(', ')} and ${labels.at(-1)}` : labels[0]}</>;
};

const currentLabel = (axis?: TokenAxis) => (axis ? getAxisModes(axis)[0].label : 'Value');

/**
 * The attribute that scopes an element to a mode of an axis.
 */
export const modeAttributes = (axis: TokenAxis | undefined, mode?: string): Record<string, string> =>
    axis && mode ? { [`data-${axis}`]: mode } : {};

/**
 * Clears the preview attributes a story may have left on the document root, so the Current column of a page really
 * shows Current, and the page chrome takes the Current colours.
 */
export const useResetRootPreviews = () => {
    useEffect(() => {
        const { dataset } = document.documentElement;
        for (const { attribute } of tokenPreviews) {
            delete dataset[attribute];
        }
    }, []);
};

/**
 * `useResetRootPreviews` as an element, for the top of an MDX page.
 */
export const ResetRootPreviews: React.FC = () => {
    useResetRootPreviews();
    return null;
};

export interface IModeColumnsProps {
    /**
     * The axis whose modes are shown side by side; none for a single column.
     */
    axis?: TokenAxis;
    /**
     * Renders the content of one column. It is placed inside an element carrying the mode's `data-*` attribute, so
     * CSS variables inside it resolve to that mode.
     */
    children: (column: IAxisMode) => ReactNode;
    /**
     * Style of each column.
     */
    columnStyle?: CSSProperties;
}

/**
 * One column per mode of an axis (Current, then the previews), each scoped to its mode through its `data-*` attribute.
 */
export const ModeColumns: React.FC<IModeColumnsProps> = ({ axis, children, columnStyle }) => {
    const modes = axis ? getAxisModes(axis) : [{ mode: undefined, label: currentLabel() }];

    return (
        <div style={{ display: 'grid', gap: 12, gridTemplateColumns: `repeat(${modes.length}, minmax(0, 1fr))` }}>
            {modes.map(({ mode, label }) => (
                <div key={label} {...modeAttributes(axis, mode)} style={{ minWidth: 0, ...columnStyle }}>
                    {children({ mode, label })}
                </div>
            ))}
        </div>
    );
};

// ---------------------------------------------------------------------------------------------------------------------
// Page chrome: colour roles read through `cssVar`, so the chrome follows the mode of the element it sits in.

export const chrome = {
    text: cssVar('--guk-text-surface-primary'),
    muted: cssVar('--guk-text-surface-secondary'),
    subtle: cssVar('--guk-text-surface-tertiary'),
    accent: cssVar('--guk-text-accent-primary'),
    critical: cssVar('--guk-text-critical-primary'),
    border: cssVar('--guk-border-surface-default'),
    surface: cssVar('--guk-bg-surface-primary'),
    well: cssVar('--guk-bg-surface-secondary'),
    body: cssVar('--guk-bg-body'),
};

export const mono = 'ui-monospace, SFMono-Regular, Menlo, monospace';

/**
 * A panel in the mode of its column: the mode's page background and text colour.
 */
export const panelStyle: CSSProperties = {
    background: chrome.body,
    color: chrome.text,
    border: `1px solid ${chrome.border}`,
    borderRadius: 8,
    padding: 12,
    height: '100%',
    boxSizing: 'border-box',
    minWidth: 0,
};

// ---------------------------------------------------------------------------------------------------------------------
// Links between the pages

/**
 * A link to another docs page of the Storybook, by its title (`Theme/Tokens/Semantic/Colors`). It opens in the
 * Storybook manager, not inside the docs iframe.
 */
export const DocLink: React.FC<{ title: string; children: ReactNode }> = ({ title, children }) => {
    const id = `${title
        .toLowerCase()
        .replace(/[^a-z0-9/]+/g, '-')
        .replaceAll('/', '-')}--docs`;
    const base = typeof window === 'undefined' ? '/' : window.parent.location.pathname;
    return (
        <a href={`${base}?path=/docs/${id}`} target="_top">
            {children}
        </a>
    );
};

// ---------------------------------------------------------------------------------------------------------------------
// Markers

/**
 * Marks a value that differs from the Current column.
 */
export const DiffMarker: React.FC = () => (
    <span
        aria-label="differs from Current"
        role="img"
        style={{ color: chrome.accent, fontWeight: 700 }}
        title="Differs from Current"
    >
        {' ●'}
    </span>
);

/**
 * Marks a value that is not in the compiled CSS: the page shows the value of the token source instead.
 */
export const SourceMarker: React.FC = () => (
    <span
        aria-label="not in the compiled CSS"
        role="img"
        style={{ color: chrome.muted, fontWeight: 700 }}
        title="Not in the compiled CSS. No kit class reads this variable, so the value comes from the token source."
    >
        {' *'}
    </span>
);

export interface IRowLegendProps {
    /**
     * The axis whose modes are the columns; none for a single value column.
     */
    axis?: TokenAxis;
    /**
     * More items for the page's own columns.
     */
    extra?: ReactNode;
    /**
     * Whether the rows name the primitive they alias (default true).
     */
    aliases?: boolean;
    /**
     * Whether a row can spell out its description from its name (gray), for a role the source has none for.
     */
    derivedDescriptions?: boolean;
}

/**
 * The "how to read a row" legend every page shows above its tables.
 */
export const RowLegend: React.FC<IRowLegendProps> = ({ axis, extra, aliases = true, derivedDescriptions }) => (
    <ul>
        <li>
            <strong>Name</strong>: first the class that you write, then the CSS variable and the path in the token
            source. Click any of them to copy it.
        </li>
        <li>
            <strong>Use for</strong>: the token's description in the source.
            {derivedDescriptions &&
                " A description in gray is spelled out from the role's name, because the source doesn't have one yet."}
        </li>
        {aliases && (
            <li>
                <strong>Aliases</strong>: the primitive that the token points to in Current. If a mode points it
                somewhere else, the column of that mode says so.
            </li>
        )}
        <li>
            {axis ? (
                <>
                    <strong>
                        One column per mode (<AxisModeNames axis={axis} />)
                    </strong>
                    , side by side: a preview of the token in use, and then its value as the browser reads it in that
                    mode.
                </>
            ) : (
                <>
                    <strong>Value</strong>: a preview of the token in use, and then its value as the browser reads it.
                </>
            )}
        </li>
        <li>
            <DiffMarker /> marks a value that differs from Current.
        </li>
        <li>
            <SourceMarker /> marks a value that isn't in the compiled CSS. Tailwind only writes a theme variable when
            one of the classes it compiles reads it. For these values, the page shows what the token source says, and{' '}
            <code>var(--…)</code> of the variable resolves to nothing in Current. So use the class.
        </li>
        {extra}
    </ul>
);

// ---------------------------------------------------------------------------------------------------------------------
// Reading values

export interface IReadValue {
    /**
     * The value, as the browser computes it, or the token source's literal when the CSS does not have the variable.
     */
    value: string;
    /**
     * Whether the value comes from the token source, not from the CSS.
     */
    fromSource: boolean;
}

/**
 * Reads a CSS variable on an element; an empty one falls back to the token source.
 */
export const readVar = (element: Element, name: string): IReadValue => {
    const value = getComputedStyle(element).getPropertyValue(name).trim();
    if (value) {
        return { value, fromSource: false };
    }
    const path = pathOfVar(name);
    const literal = path ? literalOf(path) : undefined;
    return { value: literal ?? '', fromSource: literal != null };
};

/**
 * Calls `read(element)` after mount, and again when the root's preview attributes or the width change.
 */
export const useElementRead = <T,>(read: (element: HTMLElement) => T) => {
    const ref = useRef<HTMLDivElement>(null);
    const [value, setValue] = useState<T>();
    const update = useCallback(() => {
        if (ref.current) {
            setValue(read(ref.current));
        }
    }, [read]);
    useEffect(() => {
        update();
        const frame = requestAnimationFrame(update);
        const observer = new MutationObserver(update);
        observer.observe(document.documentElement, { attributes: true });
        window.addEventListener('resize', update);
        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
            window.removeEventListener('resize', update);
        };
    }, [update]);
    return [ref, value] as const;
};

let colorContext: CanvasRenderingContext2D | null | undefined;

/**
 * A colour as `#rrggbb`, with its opacity when it has one (`#000000 · 40%`). Any CSS colour goes through a canvas, so
 * hex, rgb() and oklch() literals compare equal when they are the same colour.
 */
const byteHex = (byte: number) => Math.round(byte).toString(16).padStart(2, '0');

const colorText = (bytes: number[], alpha: number) => {
    const hex = `#${bytes.map(byteHex).join('')}`;
    return alpha < 1 ? `${hex} · ${Number((alpha * 100).toFixed(1))}%` : hex;
};

// Hex and rgb()/rgba() literals, read exactly; the canvas below rounds the channels of a nearly transparent colour.
const parseColor = (raw: string) => {
    const hex = /^#([0-9a-f]{3,8})$/i.exec(raw)?.[1];
    if (hex && [3, 4, 6, 8].includes(hex.length)) {
        const pairs = hex.length <= 4 ? [...hex].map((digit) => digit + digit) : (hex.match(/../g) ?? []);
        const [r, g, b, a = 255] = pairs.map((pair) => Number.parseInt(pair, 16));
        return colorText([r, g, b], a / 255);
    }
    const rgb = /^rgba?\(([^)]+)\)$/i.exec(raw)?.[1];
    if (rgb) {
        const [r, g, b, a = '1'] = rgb.split(/[\s,/]+/).filter(Boolean);
        const alpha = a.endsWith('%') ? Number.parseFloat(a) / 100 : Number.parseFloat(a);
        return colorText([r, g, b].map(Number.parseFloat), alpha);
    }
    return undefined;
};

/**
 * A colour as `#rrggbb`, with its opacity when it has one (`#000000 · 40%`), so hex, rgb() and other literals compare
 * equal when they are the same colour. Other CSS colours (oklch(), names) go through a canvas.
 */
export const formatColor = (raw: string) => {
    if (!raw || raw === 'transparent') {
        return raw;
    }
    const parsed = parseColor(raw.trim());
    if (parsed) {
        return parsed;
    }
    const rgba = rgbaOf(raw);
    return rgba ? colorText(rgba.slice(0, 3), rgba[3]) : raw;
};

/**
 * A CSS colour as `[r, g, b, alpha]` (channels 0–255, alpha 0–1), through the same canvas as `formatColor`.
 */
const rgbaOf = (raw: string): [number, number, number, number] | undefined => {
    if (!raw) {
        return undefined;
    }
    colorContext ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    if (colorContext == null) {
        return undefined;
    }
    colorContext.clearRect(0, 0, 1, 1);
    colorContext.fillStyle = '#00000000';
    colorContext.fillStyle = raw;
    colorContext.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = colorContext.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
};

const luminance = ([r, g, b]: number[]) => {
    const [lr, lg, lb] = [r, g, b].map((byte) => {
        const channel = byte / 255;
        return channel <= 0.039_28 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
};

/**
 * The WCAG 2 contrast ratio of a foreground colour on a background colour. A see-through foreground is laid over the
 * background first; a see-through background over white, the way a page shows it.
 */
export const contrastRatio = (foreground: string, background: string) => {
    const fg = rgbaOf(foreground);
    const bg = rgbaOf(background);
    if (fg == null || bg == null) {
        return undefined;
    }
    const over = (top: number[], alpha: number, bottom: number[]) =>
        top.slice(0, 3).map((channel, index) => channel * alpha + bottom[index] * (1 - alpha));
    const base = over(bg, bg[3], [255, 255, 255]);
    const [lighter, darker] = [luminance(over(fg, fg[3], base)), luminance(base)].sort((a, b) => b - a);
    return (lighter + 0.05) / (darker + 0.05);
};

export const rootFontSize = () => Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

/**
 * A length in px (`1.5rem` → `24px`); other values unchanged.
 */
export const toPx = (value: string) => {
    const match = /^(-?[\d.]+)(px|rem|em)?$/.exec(value.trim());
    if (!match) {
        return value.trim();
    }
    const number = Number.parseFloat(match[1]) * (match[2] === 'rem' || match[2] === 'em' ? rootFontSize() : 1);
    return `${Number(number.toFixed(2))}px`;
};

/**
 * A unitless ratio (`calc(20 / 14)` → `1.429`); other values unchanged.
 */
export const toRatio = (value: string) => {
    const calc = /^calc\(\s*([\d.]+)\s*\/\s*([\d.]+)\s*\)$/.exec(value.trim());
    const number = calc ? Number.parseFloat(calc[1]) / Number.parseFloat(calc[2]) : Number.parseFloat(value);
    return Number.isNaN(number) ? value.trim() : String(Number(number.toFixed(3)));
};

// ---------------------------------------------------------------------------------------------------------------------
// Filter

let filterText = '';
const filterListeners = new Set<() => void>();

const subscribeFilter = (listener: () => void) => {
    filterListeners.add(listener);
    return () => filterListeners.delete(listener);
};

/**
 * The text of the page's filter box, lower-cased and trimmed.
 */
export const useTokenFilter = () => useSyncExternalStore(subscribeFilter, () => filterText);

const matchesFilter = (row: ITokenRow, filter: string) =>
    filter === '' ||
    [row.id, ...row.names, row.variable ?? '', row.source ?? '', row.description ?? '', row.alias ?? '']
        .join(' ')
        .toLowerCase()
        .includes(filter);

let sectionId: string | undefined;
const sectionListeners = new Set<() => void>();

const subscribeSection = (listener: () => void) => {
    sectionListeners.add(listener);
    return () => sectionListeners.delete(listener);
};

const setSection = (id: string) => {
    sectionId = id;
    for (const listener of sectionListeners) {
        listener();
    }
};

/**
 * The section of a long page that is shown, picked in the page's `TokenFilter`; undefined for every section.
 */
export const useTokenSection = () => useSyncExternalStore(subscribeSection, () => sectionId);

export interface ITokenSectionOption {
    /**
     * The id that `TokenSection` takes.
     */
    id: string;
    /**
     * The name on the button.
     */
    label: string;
}

const allSections = 'all';

const chipStyle = (pressed: boolean): CSSProperties => ({
    fontSize: 13,
    padding: '4px 12px',
    borderRadius: 999,
    cursor: 'pointer',
    border: `1px solid ${pressed ? chrome.text : chrome.border}`,
    background: pressed ? chrome.text : chrome.surface,
    color: pressed ? chrome.surface : chrome.text,
});

export interface ITokenFilterProps {
    /**
     * The hint in the empty box.
     */
    placeholder?: string;
    /**
     * The sections of a long page. With them, the bar also picks the one section the page shows (the first one at
     * first, or all of them); a filter looks through every section.
     */
    sections?: ITokenSectionOption[];
}

/**
 * A box that narrows every table of the page to the rows whose name, variable, source path or description contains
 * the text. Folded rows that match open up. The bar stays at the top of the window while the page scrolls.
 */
export const TokenFilter: React.FC<ITokenFilterProps> = ({ placeholder, sections }) => {
    const value = useTokenFilter();
    const section = useTokenSection();
    const first = sections?.[0]?.id;
    useEffect(() => {
        if (first) {
            setSection(first);
        }
        return () => {
            filterText = '';
            sectionId = undefined;
        };
    }, [first]);
    const shown = section ?? allSections;
    const anchorRef = useRef<HTMLDivElement>(null);
    return (
        <>
            <div ref={anchorRef} />
            <div
                className="sb-unstyled"
                style={{
                    position: 'sticky',
                    top: 0,
                    zIndex: 3,
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: 8,
                    margin: '16px 0',
                    padding: '10px 0',
                    background: chrome.surface,
                    borderBottom: `1px solid ${chrome.border}`,
                }}
            >
                <input
                    aria-label="Filter tokens"
                    onChange={(event) => {
                        filterText = event.target.value.trim().toLowerCase();
                        for (const listener of filterListeners) {
                            listener();
                        }
                    }}
                    placeholder={placeholder ?? 'Filter by name or description'}
                    style={{
                        flex: '1 1 260px',
                        maxWidth: 420,
                        boxSizing: 'border-box',
                        padding: '8px 12px',
                        fontSize: 14,
                        border: `1px solid ${chrome.border}`,
                        borderRadius: 8,
                        background: chrome.surface,
                        color: chrome.text,
                    }}
                    type="search"
                />
                {sections && (
                    <fieldset style={{ display: 'flex', flexWrap: 'wrap', gap: 6, border: 0, margin: 0, padding: 0 }}>
                        <legend style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }}>Show</legend>
                        {[...sections, { id: allSections, label: 'All' }].map((option) => (
                            <button
                                aria-pressed={value === '' && shown === option.id}
                                disabled={value !== ''}
                                key={option.id}
                                onClick={() => {
                                    setSection(option.id);
                                    // Back to the start of the sections, if the page has scrolled past it.
                                    const top = (anchorRef.current?.getBoundingClientRect().top ?? 0) + window.scrollY;
                                    if (window.scrollY > top) {
                                        window.scrollTo({ top });
                                    }
                                }}
                                style={{ ...chipStyle(value === '' && shown === option.id), opacity: value ? 0.5 : 1 }}
                                type="button"
                            >
                                {option.label}
                            </button>
                        ))}
                    </fieldset>
                )}
                {value && (
                    <span style={{ fontSize: 13, color: chrome.muted }}>
                        {sections ? 'Showing the rows that match, in every section.' : 'Showing the rows that match.'}
                    </span>
                )}
            </div>
        </>
    );
};

/**
 * A part of a long page that shows only while it is picked in the page's `TokenFilter` (or All is), or while the
 * filter has text.
 */
export const TokenSection: React.FC<{ id: string; children: ReactNode }> = ({ id, children }) => {
    const filter = useTokenFilter();
    const section = useTokenSection();
    const shown = filter !== '' || section == null || section === allSections || section === id;
    return shown ? <div data-token-section={id}>{children}</div> : null;
};

// ---------------------------------------------------------------------------------------------------------------------
// Names

const codeStyle: CSSProperties = {
    fontFamily: mono,
    fontSize: 12,
    lineHeight: '18px',
    background: 'none',
    border: 0,
    padding: 0,
    cursor: 'copy',
    textAlign: 'left',
    color: 'inherit',
    overflowWrap: 'anywhere',
};

const CopyName: React.FC<{ text: string; strong?: boolean; struck?: boolean }> = ({ text, strong, struck }) => {
    const [copied, setCopied] = useState(false);
    const copy = () => {
        void navigator.clipboard?.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1200);
    };
    return (
        <button
            onClick={copy}
            style={{
                ...codeStyle,
                fontSize: strong ? 13 : 12,
                fontWeight: strong ? 600 : 400,
                color: strong ? chrome.text : chrome.muted,
                textDecoration: struck ? 'line-through' : undefined,
            }}
            title="Copy"
            type="button"
        >
            {copied ? 'Copied' : text}
        </button>
    );
};

export interface ITokenNameProps {
    /**
     * The spellings people type, usually Tailwind classes (`bg-surface-primary`); the first is the usual one.
     */
    names: string[];
    /**
     * The CSS variable.
     */
    variable?: string;
    /**
     * The path in the token source (`semantic.bg.surface.primary`).
     */
    source?: string;
    /**
     * Strikes the names through (deprecated).
     */
    struck?: boolean;
}

/**
 * A token's names with copy-on-click: the class first, then the CSS variable and the source path.
 */
export const TokenName: React.FC<ITokenNameProps> = ({ names, variable, source, struck }) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 1, alignItems: 'flex-start', minWidth: 0 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', columnGap: 10 }}>
            {names.map((name, index) => (
                <CopyName key={name} strong={index === 0} struck={struck} text={name} />
            ))}
        </div>
        {variable && <CopyName text={variable} />}
        {source && <CopyName text={source} />}
    </div>
);

// ---------------------------------------------------------------------------------------------------------------------
// Rows

export interface IValueLine {
    /**
     * What the line is (`base`, `x`, `weight`); lines are compared with Current by label.
     */
    label?: string;
    /**
     * The value as shown.
     */
    text: string;
    /**
     * Whether the value comes from the token source, not from the CSS.
     */
    fromSource?: boolean;
    /**
     * Whether the line is left out of the comparison with Current.
     */
    noCompare?: boolean;
    /**
     * Whether the value is a problem, such as a contrast below the minimum; it shows in the critical colour.
     */
    warn?: boolean;
}

export interface ITokenCellContext extends IAxisMode {
    /**
     * Reads a variable inside the column.
     */
    read: (name: string) => IReadValue;
}

export interface ITokenRow {
    /**
     * A unique id: the source path, or the class.
     */
    id: string;
    /**
     * The spellings people type, first the usual one; for a token with no class, its `var(--…)`.
     */
    names: string[];
    /**
     * The CSS variable.
     */
    variable?: string;
    /**
     * The token path in the source file.
     */
    source?: string;
    /**
     * What to use it for.
     */
    description?: string;
    /**
     * Whether the description is spelled out from the name, not read from the source.
     */
    descriptionDerived?: boolean;
    /**
     * The primitive it aliases in Current, or its literal.
     */
    alias?: string;
    /**
     * What to use instead, for a deprecated token.
     */
    replacement?: string;
    /**
     * Whether the token is deprecated.
     */
    deprecated?: boolean;
    /**
     * Extra lines under the description.
     */
    note?: ReactNode;
    /**
     * The value lines of a column, read in that column's mode.
     */
    values: (context: ITokenCellContext) => IValueLine[];
    /**
     * The preview of a column, rendered in that column's mode.
     */
    preview?: (column: IAxisMode) => ReactNode;
    /**
     * A line under the values of a column, such as what the mode aliases.
     */
    footer?: (column: IAxisMode) => ReactNode;
}

// The name column takes the room the mode columns don't need, so a description wraps less and a row stays short.
const nameColumn = 'minmax(220px, 1.3fr)';

const rowGrid = (count: number): CSSProperties => ({
    display: 'grid',
    gridTemplateColumns: `${nameColumn} repeat(${count}, minmax(0, 1fr))`,
    columnGap: 12,
});

const modesOf = (axis?: TokenAxis) => (axis ? getAxisModes(axis) : [{ mode: undefined, label: currentLabel() }]);

interface ITokenCellProps {
    row: ITokenRow;
    axis?: TokenAxis;
    column: IAxisMode;
    current?: IValueLine[];
    onLines: (label: string, lines: IValueLine[]) => void;
}

const TokenCell: React.FC<ITokenCellProps> = ({ row, axis, column, current, onLines }) => {
    const { values } = row;
    const { mode, label } = column;
    const read = useCallback(
        (element: HTMLElement) => values({ mode, label, read: (name) => readVar(element, name) }),
        [values, mode, label],
    );
    const [ref, lines] = useElementRead(read);
    const key = JSON.stringify(lines);
    // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for `lines`, which is a new array per read.
    useEffect(() => {
        if (lines) {
            onLines(column.label, lines);
        }
    }, [key, column.label, onLines]);
    const isCurrent = column.mode == null;

    return (
        <div
            ref={ref}
            {...modeAttributes(axis, column.mode)}
            data-mode={column.label}
            data-token-cell={row.id}
            style={{
                background: chrome.surface,
                color: chrome.text,
                padding: '10px 10px 8px',
                borderBottom: `1px solid ${chrome.border}`,
                minWidth: 0,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
            }}
        >
            {row.preview?.(column)}
            <div style={{ fontFamily: mono, fontSize: 12, lineHeight: '18px' }}>
                {(lines ?? []).map((line, index) => {
                    const before = current?.find((entry) => entry.label === line.label);
                    // A line Current does not have (a letter spacing Current leaves at 0, a second shadow layer) differs too.
                    const differs =
                        !isCurrent &&
                        !line.noCompare &&
                        current != null &&
                        (before == null || before.text !== line.text);
                    return (
                        <div
                            data-value={line.label ?? 'value'}
                            key={line.label ?? index}
                            style={{ display: 'flex', gap: 8, overflowWrap: 'anywhere' }}
                        >
                            {line.label && <span style={{ color: chrome.muted, flexShrink: 0 }}>{line.label}</span>}
                            <span
                                style={{
                                    fontWeight: differs || line.warn ? 700 : 400,
                                    color: line.warn ? chrome.critical : undefined,
                                }}
                            >
                                {line.text || '–'}
                                {line.fromSource && <SourceMarker />}
                                {differs && <DiffMarker />}
                            </span>
                        </div>
                    );
                })}
            </div>
            {row.footer?.(column)}
        </div>
    );
};

const TokenRowView: React.FC<{ row: ITokenRow; axis?: TokenAxis }> = ({ row, axis }) => {
    const modes = modesOf(axis);
    const [byMode, setByMode] = useState<Record<string, IValueLine[]>>({});
    const onLines = useCallback((label: string, lines: IValueLine[]) => {
        setByMode((previous) => ({ ...previous, [label]: lines }));
    }, []);
    const current = byMode[modes[0].label];

    return (
        <div data-token-row={row.id} style={rowGrid(modes.length)}>
            <div
                style={{
                    padding: '10px 0 8px',
                    borderBottom: `1px solid ${chrome.border}`,
                    minWidth: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                }}
            >
                <TokenName names={row.names} source={row.source} struck={row.deprecated} variable={row.variable} />
                {row.deprecated && (
                    <div style={{ fontSize: 13, lineHeight: 1.4, fontWeight: 600 }}>
                        Deprecated{row.replacement ? ': use ' : ''}
                        {row.replacement && <CopyName strong={true} text={row.replacement} />}
                    </div>
                )}
                <div
                    style={{
                        fontSize: 13,
                        lineHeight: 1.45,
                        color: row.descriptionDerived ? chrome.muted : chrome.text,
                        fontStyle: row.descriptionDerived ? 'italic' : undefined,
                    }}
                >
                    {row.description ?? 'No description in the token source yet.'}
                </div>
                {row.alias && (
                    <div style={{ fontFamily: mono, fontSize: 11, color: chrome.muted, overflowWrap: 'anywhere' }}>
                        aliases {row.alias}
                    </div>
                )}
                {row.note}
            </div>
            {modes.map((column) => (
                <TokenCell
                    axis={axis}
                    column={column}
                    current={current}
                    key={column.label}
                    onLines={onLines}
                    row={row}
                />
            ))}
        </div>
    );
};

const HeaderRow: React.FC<{ axis?: TokenAxis; title?: string }> = ({ axis, title = 'Token' }) => {
    const modes = modesOf(axis);
    const cell: CSSProperties = {
        fontSize: 12,
        fontWeight: 600,
        padding: '6px 10px',
        borderBottom: `2px solid ${chrome.border}`,
    };
    return (
        <div style={rowGrid(modes.length)}>
            <div style={{ ...cell, paddingInline: 0, color: chrome.muted }}>{title}</div>
            {modes.map(({ mode, label }) => (
                <div
                    key={label}
                    {...modeAttributes(axis, mode)}
                    style={{ ...cell, background: chrome.surface, color: chrome.text, borderRadius: '8px 8px 0 0' }}
                >
                    {label}
                </div>
            ))}
        </div>
    );
};

export interface ITokenTableProps {
    /**
     * The axis whose modes are the columns; none for a single value column.
     */
    axis?: TokenAxis;
    /**
     * The rows, already filtered.
     */
    rows: ITokenRow[];
    /**
     * Heading of the name column.
     */
    title?: string;
}

/**
 * A table of token rows: the names, use and alias on the left, then one column per mode.
 */
export const TokenTable: React.FC<ITokenTableProps> = ({ axis, rows, title }) => (
    <div className="sb-unstyled" style={{ margin: '12px 0 24px', color: chrome.text }}>
        <HeaderRow axis={axis} title={title} />
        {rows.map((row) => (
            <TokenRowView axis={axis} key={row.id} row={row} />
        ))}
    </div>
);

export interface ITokenFold {
    /**
     * The summary of the fold, without the count.
     */
    label: string;
    /**
     * Its rows.
     */
    rows: ITokenRow[];
}

export interface ITokenGroupProps {
    /**
     * The heading of the group.
     */
    title?: string;
    /**
     * A short label beside the heading, such as the token path of the group.
     */
    tag?: string;
    /**
     * One or two sentences on when to use the group.
     */
    guidance?: ReactNode;
    /**
     * The axis whose modes are the columns.
     */
    axis?: TokenAxis;
    /**
     * The rows shown open.
     */
    rows: ITokenRow[];
    /**
     * Rows folded away under a summary, opened when the filter matches them.
     */
    folds?: ITokenFold[];
}

/**
 * A group of tokens by job: heading, guidance, a table, and folded rows. Hidden when the filter matches none of it.
 */
export const TokenGroup: React.FC<ITokenGroupProps> = ({ title, tag, guidance, axis, rows, folds = [] }) => {
    const filter = useTokenFilter();
    const shown = rows.filter((row) => matchesFilter(row, filter));
    const shownFolds = folds
        .map((fold) => ({ ...fold, shown: fold.rows.filter((row) => matchesFilter(row, filter)) }))
        .filter((fold) => fold.shown.length > 0);
    if (shown.length === 0 && shownFolds.length === 0) {
        return null;
    }
    return (
        <section data-token-group={title ?? ''} style={{ marginBlock: 24 }}>
            {title && (
                <h3>
                    {title}
                    {tag && (
                        <code style={{ marginLeft: 8, fontSize: 12, fontWeight: 400, color: chrome.muted }}>{tag}</code>
                    )}
                </h3>
            )}
            {guidance && <p>{guidance}</p>}
            {shown.length > 0 && <TokenTable axis={axis} rows={shown} />}
            {shownFolds.map((fold) => (
                <details
                    className="sb-unstyled"
                    key={`${fold.label}-${filter === '' ? 'closed' : 'open'}`}
                    open={filter !== '' || undefined}
                    style={{ margin: '8px 0 16px', color: chrome.text }}
                >
                    <summary style={{ cursor: 'pointer', fontSize: 14, padding: '6px 0' }}>
                        {fold.label} ({fold.shown.length})
                    </summary>
                    <TokenTable axis={axis} rows={fold.shown} />
                </details>
            ))}
        </section>
    );
};

/**
 * Shown when the filter hides every group of a section.
 */
export const NoMatch: React.FC<{ rows: ITokenRow[] }> = ({ rows }) => {
    const filter = useTokenFilter();
    if (filter === '' || rows.some((row) => matchesFilter(row, filter))) {
        return null;
    }
    return <p style={{ color: chrome.muted, fontSize: 14 }}>No token here matches the filter.</p>;
};

// ---------------------------------------------------------------------------------------------------------------------
// In use

export interface IInUseProps {
    /**
     * The axis whose modes are the columns.
     */
    axis?: TokenAxis;
    /**
     * A sentence on the pairing.
     */
    guidance?: ReactNode;
    /**
     * The heading of the example.
     */
    title?: string;
    /**
     * The tokens it uses, listed under it.
     */
    uses?: string[];
    /**
     * The example in one column.
     */
    children: (column: IAxisMode) => ReactNode;
}

/**
 * A composition in every mode side by side, each column on the mode's page background, with the classes it uses.
 */
export const InUse: React.FC<IInUseProps> = ({ axis, guidance, title, uses, children }) => (
    <section style={{ marginBlock: 16 }}>
        {title && <h3>{title}</h3>}
        {guidance && <p>{guidance}</p>}
        <div className="sb-unstyled">
            <ModeColumns axis={axis}>
                {(column) => (
                    <div style={panelStyle}>
                        <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 10, color: chrome.muted }}>
                            {column.label}
                        </div>
                        {children(column)}
                    </div>
                )}
            </ModeColumns>
            {uses && (
                <div style={{ fontFamily: mono, fontSize: 12, lineHeight: 1.7, marginTop: 8, color: chrome.muted }}>
                    {uses.join('  ·  ')}
                </div>
            )}
        </div>
    </section>
);

/**
 * A small label under or beside a part of a composition, naming its token.
 */
export const RoleLabel: React.FC<{ children: ReactNode; style?: CSSProperties }> = ({ children, style }) => (
    <span style={{ fontFamily: mono, fontSize: 10, lineHeight: '14px', color: chrome.muted, ...style }}>
        {children}
    </span>
);

/**
 * A column footer naming what a preview mode points the token to, when it is not what Current aliases.
 */
export const ModeAlias: React.FC<{ path: string; axis: TokenAxis; mode?: string }> = ({ path, axis, mode }) => {
    const alias = modeAliasOf(path, axis, mode);
    return alias ? (
        <div style={{ fontFamily: mono, fontSize: 11, color: chrome.muted, overflowWrap: 'anywhere' }}>
            aliases {alias}
        </div>
    ) : null;
};
