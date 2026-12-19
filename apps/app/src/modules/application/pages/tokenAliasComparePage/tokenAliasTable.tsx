'use client';

import { Button, Heading } from '@aragon/gov-ui-kit';
import classNames from 'classnames';
import { useId, useMemo, useState } from 'react';
import {
    type ITokenAliasCell,
    type ITokenAliasRow,
    type ITokenUsage,
    tokenAliasUtils,
} from '../../utils/tokenAliasUtils';

export interface ITokenAliasTableMode {
    /**
     * Value of the mode's `data-theme` attribute.
     */
    name: string;
    /**
     * Column label.
     */
    label: string;
}

export interface ITokenAliasTableProps {
    /**
     * Colour modes, one column each.
     */
    modes: ITokenAliasTableMode[];
    /**
     * Colour roles with their alias per mode.
     */
    rows: ITokenAliasRow[];
    /**
     * Where each role is used, undefined when no source files could be read.
     */
    usage?: Record<string, ITokenUsage>;
    /**
     * Number of source files the usage check read.
     */
    scannedFiles: number;
}

type UsageFilter = 'all' | 'unused' | 'used';

// Background the contrast of a text, icon, border or ring role is measured against.
const contrastBackground = 'bg.surface.primary';
// WCAG 2.2 AA minimum per family: text 4.5:1 (1.4.3), icons, borders and focus rings 3:1 (1.4.11).
const minContrast: Record<string, number> = {
    text: 4.5,
    icon: 3,
    border: 3,
    ring: 3,
};

const isUnused = (usage?: ITokenUsage) =>
    usage != null && usage.files.length === 0 && usage.viaAlias.length === 0;

const shortAlias = (cell?: ITokenAliasCell) =>
    cell?.chain.at(-1)?.replace(/^(palette|color)\./, '') ?? 'literal';

const swatchColor = ({ hex, alpha }: ITokenAliasCell) =>
    alpha == null
        ? hex
        : `${hex}${Math.round(alpha * 255)
              .toString(16)
              .padStart(2, '0')}`;

export const TokenAliasTable: React.FC<ITokenAliasTableProps> = (props) => {
    const { modes, rows, usage, scannedFiles } = props;

    const defaultBaseline =
        modes.find(({ name }) => name === 'next-v3-sio')?.name ?? modes[0].name;

    const [baseline, setBaseline] = useState(defaultBaseline);
    // The light modes by default: a dark column differs from a light baseline in every row.
    const defaultModes = modes
        .map(({ name }) => name)
        .filter((name) => !name.startsWith('dark'));
    const [visibleModes, setVisibleModes] = useState(defaultModes);
    const [onlyChanged, setOnlyChanged] = useState(false);
    const [query, setQuery] = useState('');
    const [usageFilter, setUsageFilter] = useState<UsageFilter>('all');

    const baselineId = useId();
    const searchId = useId();
    const usageId = useId();

    const columns = modes.filter(({ name }) => visibleModes.includes(name));

    const backgrounds = useMemo(
        () => rows.find(({ role }) => role === contrastBackground)?.cells,
        [rows],
    );

    const filteredRows = rows.filter(
        ({ role, cells }) =>
            role.includes(query.trim()) &&
            (usageFilter === 'all' ||
                (usageFilter === 'unused') === isUnused(usage?.[role])) &&
            (!onlyChanged ||
                columns.some(({ name }) =>
                    tokenAliasUtils.isChanged(cells[name], cells[baseline]),
                )),
    );

    const activeFilters = [
        query.trim() === '' ? undefined : `role contains “${query.trim()}”`,
        usageFilter === 'all' ? undefined : `${usageFilter} roles only`,
        onlyChanged
            ? `only rows that differ from ${modes.find(({ name }) => name === baseline)?.label} in a visible column`
            : undefined,
        `${columns.length} of ${modes.length} columns`,
    ].filter((filter) => filter != null);

    const resetFilters = () => {
        setQuery('');
        setUsageFilter('all');
        setOnlyChanged(false);
        setVisibleModes(defaultModes);
    };

    const unusedCount = rows.filter(({ role }) =>
        isUnused(usage?.[role]),
    ).length;

    const families = Object.groupBy(filteredRows, ({ family }) => family);

    const toggleMode = (name: string) =>
        setVisibleModes((current) =>
            current.includes(name)
                ? current.filter((mode) => mode !== name)
                : modes
                      .map((mode) => mode.name)
                      .filter(
                          (mode) => mode === name || current.includes(mode),
                      ),
        );

    const renderContrast = (
        family: string,
        mode: string,
        cell: ITokenAliasCell,
    ) => {
        const minimum = minContrast[family];
        const background = backgrounds?.[mode]?.hex;

        if (minimum == null || background == null || cell.hex == null) {
            return null;
        }

        const ratio = tokenAliasUtils.contrastRatio(cell.hex, background);
        const passes = ratio >= minimum;

        return (
            <span
                className={classNames(
                    'type-caption type-numeric',
                    passes ? 'text-surface-tertiary' : 'text-critical-primary',
                )}
            >
                {ratio.toFixed(2)}:1{passes ? '' : ` · below ${minimum}:1`}
            </span>
        );
    };

    const renderUsage = (role: string) => {
        const roleUsage = usage?.[role];

        if (roleUsage == null) {
            return null;
        }

        if (isUnused(roleUsage)) {
            return (
                <span className="type-caption type-strong text-warning-primary">
                    unused
                </span>
            );
        }

        const { files, viaAlias } = roleUsage;
        const label =
            files.length > 0
                ? `${files.length} ${files.length === 1 ? 'file' : 'files'}`
                : `via ${viaAlias.join(', ')}`;

        return (
            <span
                className="type-caption text-surface-tertiary"
                title={[
                    ...files,
                    ...viaAlias.map((alias) => `via ${alias}`),
                ].join('\n')}
            >
                {label}
            </span>
        );
    };

    const renderCell = (row: ITokenAliasRow, mode: string) => {
        const cell = row.cells[mode];
        const isChanged =
            mode !== baseline &&
            tokenAliasUtils.isChanged(cell, row.cells[baseline]);

        return (
            <td
                className={classNames(
                    'border-b border-surface-secondary px-inset-tight py-inset-tight align-top',
                    { 'bg-warning-subtle': isChanged },
                )}
                key={mode}
                title={cell?.chain.join(' → ')}
            >
                {cell?.hex == null ? (
                    <span className="type-caption text-surface-tertiary">
                        —
                    </span>
                ) : (
                    <div className="flex items-start gap-related">
                        <span
                            aria-hidden="true"
                            className="size-5 shrink-0 rounded-sm border border-surface-secondary"
                            style={{ backgroundColor: swatchColor(cell) }}
                        />
                        <div className="flex flex-col">
                            <span className="type-body-compact type-mono text-surface-primary">
                                {shortAlias(cell)}
                            </span>
                            <span className="type-caption type-mono text-surface-tertiary">
                                {cell.hex}
                                {cell.alpha == null
                                    ? ''
                                    : ` · ${Math.round(cell.alpha * 100)}%`}
                            </span>
                            {renderContrast(row.family, mode, cell)}
                            {isChanged && (
                                <span className="type-caption text-warning-primary">
                                    changed
                                </span>
                            )}
                        </div>
                    </div>
                )}
            </td>
        );
    };

    return (
        <main className="flex flex-col gap-section px-inset-surface py-inset-surface">
            <header className="flex flex-col gap-related">
                <Heading size="h1">Colour roles by mode</Heading>
                <p className="type-body text-surface-secondary">
                    Every semantic colour role of the GovKit tokens, read from
                    the token source. Each cell shows the alias the role ends
                    on, its colour and, for text, icon, border and ring roles,
                    the contrast against {contrastBackground} of the same mode.
                    Cells that differ from the baseline are marked “changed”.
                    Under each role: the number of source files that use it
                    (hover for the list), or “unused”. Hover a cell for the full
                    alias chain. The table reads the token files directly:
                    reload after editing one. The app's preview modes also need{' '}
                    <code className="type-mono">pnpm tokens:generate</code>.
                </p>
            </header>

            <section
                aria-label="Filters"
                className="flex flex-wrap items-end gap-group"
            >
                <div className="flex flex-col gap-tight">
                    <label
                        className="type-label text-surface-secondary"
                        htmlFor={baselineId}
                    >
                        Compare against
                    </label>
                    <select
                        className="h-control-md rounded-lg border border-surface-default bg-surface-default px-control-md type-body-compact text-surface-primary"
                        id={baselineId}
                        onChange={(event) => setBaseline(event.target.value)}
                        value={baseline}
                    >
                        {modes.map(({ name, label }) => (
                            <option key={name} value={name}>
                                {label}
                            </option>
                        ))}
                    </select>
                </div>
                <div className="flex flex-col gap-tight">
                    <label
                        className="type-label text-surface-secondary"
                        htmlFor={searchId}
                    >
                        Filter roles
                    </label>
                    <input
                        className="h-control-md rounded-lg border border-surface-default bg-surface-default px-control-md type-body-compact text-surface-primary"
                        id={searchId}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="e.g. text.surface"
                        type="search"
                        value={query}
                    />
                </div>
                {usage != null && (
                    <div className="flex flex-col gap-tight">
                        <label
                            className="type-label text-surface-secondary"
                            htmlFor={usageId}
                        >
                            Usage
                        </label>
                        <select
                            className="h-control-md rounded-lg border border-surface-default bg-surface-default px-control-md type-body-compact text-surface-primary"
                            id={usageId}
                            onChange={(event) =>
                                setUsageFilter(
                                    event.target.value as UsageFilter,
                                )
                            }
                            value={usageFilter}
                        >
                            <option value="all">All roles</option>
                            <option value="unused">Unused only</option>
                            <option value="used">Used only</option>
                        </select>
                    </div>
                )}
                <label className="flex h-control-md items-center gap-tight type-body-compact text-surface-primary">
                    <input
                        checked={onlyChanged}
                        onChange={(event) =>
                            setOnlyChanged(event.target.checked)
                        }
                        type="checkbox"
                    />
                    Only rows that differ from the baseline
                </label>
                <fieldset className="flex flex-wrap items-center gap-related">
                    <legend className="type-label text-surface-secondary">
                        Columns
                    </legend>
                    {modes.map(({ name, label }) => (
                        <label
                            className="flex h-control-md items-center gap-tight type-body-compact text-surface-primary"
                            key={name}
                        >
                            <input
                                checked={visibleModes.includes(name)}
                                onChange={() => toggleMode(name)}
                                type="checkbox"
                            />
                            {label}
                        </label>
                    ))}
                </fieldset>
            </section>

            <p className="type-body-compact text-surface-secondary">
                {filteredRows.length} of {rows.length} roles ·{' '}
                {usage == null
                    ? 'usage check unavailable: no source files found'
                    : `${unusedCount} unused in ${scannedFiles} source files (app, docs, GovKit, assistant chat; tests and stories excluded)`}
            </p>

            {filteredRows.length === 0 || columns.length === 0 ? (
                <div className="flex flex-col items-start gap-related rounded-xl border border-surface-secondary px-inset-surface py-inset-surface">
                    <p className="type-body text-surface-primary">
                        {columns.length === 0
                            ? 'No mode column is selected.'
                            : 'No role matches the filters.'}
                    </p>
                    <p className="type-body-compact text-surface-secondary">
                        Active: {activeFilters.join(', ')}.
                    </p>
                    <Button
                        onClick={resetFilters}
                        size="sm"
                        variant="secondary"
                    >
                        Reset filters
                    </Button>
                </div>
            ) : (
                <div className="overflow-x-auto rounded-xl border border-surface-secondary">
                    <table className="w-full border-collapse text-left">
                        <caption className="sr-only">
                            Colour roles and their alias per mode
                        </caption>
                        <thead>
                            <tr>
                                <th
                                    className="sticky left-0 border-b border-surface-secondary bg-surface-secondary px-inset-tight py-inset-tight type-label text-surface-primary"
                                    scope="col"
                                >
                                    Role
                                </th>
                                {columns.map(({ name, label }) => (
                                    <th
                                        className="min-w-44 border-b border-surface-secondary bg-surface-secondary px-inset-tight py-inset-tight type-label text-surface-primary"
                                        key={name}
                                        scope="col"
                                    >
                                        {label}
                                        {name === baseline && (
                                            <span className="type-caption text-surface-tertiary">
                                                {' '}
                                                · baseline
                                            </span>
                                        )}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        {Object.entries(families).map(
                            ([family, familyRows]) => (
                                <tbody key={family}>
                                    <tr>
                                        <th
                                            className="bg-surface-tertiary px-inset-tight py-inset-tight type-title-item text-surface-primary"
                                            colSpan={columns.length + 1}
                                            scope="colgroup"
                                        >
                                            {family}
                                        </th>
                                    </tr>
                                    {familyRows?.map((row) => (
                                        <tr key={row.role}>
                                            <th
                                                className="sticky left-0 border-b border-surface-secondary bg-surface-primary px-inset-tight py-inset-tight align-top type-body-compact type-mono text-surface-primary"
                                                scope="row"
                                            >
                                                <div className="flex flex-col">
                                                    <span>{row.role}</span>
                                                    {renderUsage(row.role)}
                                                </div>
                                            </th>
                                            {columns.map(({ name }) =>
                                                renderCell(row, name),
                                            )}
                                        </tr>
                                    ))}
                                </tbody>
                            ),
                        )}
                    </table>
                </div>
            )}
        </main>
    );
};
