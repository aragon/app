'use client';

import { Button, Heading } from '@aragon/gov-ui-kit';
import { useState, useSyncExternalStore } from 'react';
import { roleFlagUtils } from '../../../utils/roleFlagUtils';

const buildExportFilename = () =>
    `aragon-role-flags-${new Date().toISOString().slice(0, 19).replaceAll(':', '-')}Z.json`;

const downloadJson = (json: string) => {
    const url = URL.createObjectURL(
        new Blob([json], { type: 'application/json' }),
    );
    const link = document.createElement('a');
    link.download = buildExportFilename();
    link.href = url;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/**
 * The role flags saved in this browser, with export to Markdown (clipboard) and JSON (download).
 */
export const RoleFlagList: React.FC = () => {
    const flags = useSyncExternalStore(
        roleFlagUtils.subscribe,
        roleFlagUtils.getFlags,
        roleFlagUtils.getServerFlags,
    );
    const [status, setStatus] = useState<string>();

    const handleExport = async () => {
        downloadJson(roleFlagUtils.toJson(flags));

        try {
            await navigator.clipboard.writeText(
                roleFlagUtils.toMarkdown(flags),
            );
            setStatus('Markdown copied, JSON downloaded.');
        } catch {
            setStatus('JSON downloaded; the clipboard was not available.');
        }
    };

    const handleClear = () => {
        if (window.confirm('Delete every role flag from this browser?')) {
            roleFlagUtils.clearFlags();
            setStatus(undefined);
        }
    };

    return (
        <section className="flex flex-col gap-related">
            <Heading as="h3" typeClassName="type-title-group">
                Role flags ({flags.length})
            </Heading>
            <p className="type-body-compact text-surface-secondary">
                With Show roles on, Option/Alt + click an element, or use Flag
                in its label, to note the role it should have.
            </p>
            {flags.length > 0 && (
                <ul className="flex flex-col gap-related">
                    {flags.map((flag) => {
                        const changes = roleFlagUtils.formatChanges(flag);

                        return (
                            <li
                                className="flex items-start justify-between gap-related rounded-lg border border-surface-secondary p-inset-tight"
                                key={flag.id}
                            >
                                <div className="flex min-w-0 flex-col">
                                    <span className="type-caption type-mono break-all text-surface-tertiary">
                                        {flag.pathname}
                                    </span>
                                    {changes.length === 0 ? (
                                        <span className="type-body-compact text-surface-primary">
                                            No role change picked
                                        </span>
                                    ) : (
                                        changes.map((change) => (
                                            <span
                                                className="type-body-compact text-surface-primary"
                                                key={change}
                                            >
                                                {change}
                                            </span>
                                        ))
                                    )}
                                    {flag.note !== '' && (
                                        <span className="type-body-compact text-surface-secondary">
                                            {flag.note}
                                        </span>
                                    )}
                                </div>
                                <Button
                                    onClick={() =>
                                        roleFlagUtils.removeFlag(flag.id)
                                    }
                                    size="sm"
                                    variant="tertiary"
                                >
                                    Delete
                                </Button>
                            </li>
                        );
                    })}
                </ul>
            )}
            <div className="flex flex-wrap gap-related">
                <Button
                    disabled={flags.length === 0}
                    onClick={handleExport}
                    size="sm"
                    variant="secondary"
                >
                    Export
                </Button>
                <Button
                    disabled={flags.length === 0}
                    onClick={handleClear}
                    size="sm"
                    variant="tertiary"
                >
                    Clear all
                </Button>
            </div>
            {status != null && (
                <p
                    className="type-caption text-surface-secondary"
                    role="status"
                >
                    {status}
                </p>
            )}
        </section>
    );
};
