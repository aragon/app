// From the api file, not the barrel: the flag list of the debug panel reads this module without the kit's token map.
import {
    roleLayerLabels,
    roleLayers,
} from '../roleInspectorUtils/roleInspectorUtils.api';
import type { IRoleFlag } from './roleFlagUtils.api';

type Listener = () => void;

const noFlags: IRoleFlag[] = [];

const isRecord = (value: unknown): value is Record<string, unknown> =>
    value != null && typeof value === 'object' && !Array.isArray(value);

const isStringArray = (value: unknown): value is string[] =>
    Array.isArray(value) && value.every((item) => typeof item === 'string');

/**
 * Checks a stored entry has what the panel and the export read: an entry saved by hand, or before a change to
 * `IRoleFlag`, is dropped instead of breaking the page.
 */
const isRoleFlag = (value: unknown): value is IRoleFlag => {
    if (!isRecord(value)) {
        return false;
    }

    const { currentRoles, intendedRoles, previewModes } = value;
    const stringKeys = [
        'id',
        'createdAt',
        'url',
        'pathname',
        'cssPath',
        'text',
        'note',
    ] as const;

    return (
        stringKeys.every((key) => typeof value[key] === 'string') &&
        isStringArray(value.classList) &&
        typeof value.viewportWidth === 'number' &&
        isRecord(previewModes) &&
        isRecord(currentRoles) &&
        roleLayers.every((layer) => isStringArray(currentRoles[layer])) &&
        isRecord(intendedRoles) &&
        roleLayers.every(
            (layer) =>
                intendedRoles[layer] == null ||
                typeof intendedRoles[layer] === 'string',
        )
    );
};

/**
 * The role flags of the debug panel's role inspector: kept in memory, read from this browser's localStorage when the
 * first subscriber arrives and written through on every change. Another tab's change reaches it through the `storage`
 * event while anything subscribes. Exposes a subscribe / snapshot pair for `useSyncExternalStore`.
 */
class RoleFlagUtils {
    storageKey = 'aragon.debug.roleFlags';

    private readonly listeners = new Set<Listener>();

    private flags?: IRoleFlag[];

    subscribe = (listener: Listener) => {
        if (this.listeners.size === 0) {
            // Nothing heard the storage while unsubscribed: read it again.
            this.flags = undefined;
            window.addEventListener('storage', this.handleStorage);
        }
        this.listeners.add(listener);

        return () => {
            this.listeners.delete(listener);
            if (this.listeners.size === 0) {
                window.removeEventListener('storage', this.handleStorage);
            }
        };
    };

    /**
     * Returns the flags, the same array until they change.
     */
    getFlags = (): IRoleFlag[] => {
        this.flags ??= this.load();

        return this.flags;
    };

    getServerFlags = (): IRoleFlag[] => noFlags;

    addFlag = (flag: IRoleFlag) => this.write([...this.getFlags(), flag]);

    /**
     * Replaces the intended roles and the note of a flag; the rest of what it recorded stays.
     */
    updateFlag = (
        id: string,
        changes: Pick<IRoleFlag, 'intendedRoles' | 'note'>,
    ) =>
        this.write(
            this.getFlags().map((flag) =>
                flag.id === id
                    ? { ...flag, ...changes, note: changes.note.trim() }
                    : flag,
            ),
        );

    removeFlag = (id: string) =>
        this.write(this.getFlags().filter((flag) => flag.id !== id));

    clearFlags = () => this.write([]);

    /**
     * Formats the change a flag asks for: `Text: body (exception: unstepped) → supporting`, one item per layer with an
     * intended role.
     */
    formatChanges = (flag: IRoleFlag): string[] =>
        roleLayers
            .filter((layer) => flag.intendedRoles[layer] != null)
            .map((layer) => {
                const current = flag.currentRoles[layer];
                const from = current.length > 0 ? current.join(', ') : 'none';

                return `${roleLayerLabels[layer]}: ${from} → ${flag.intendedRoles[layer]}`;
            });

    /**
     * Formats the flags as a Markdown list a person can read or paste into a ticket.
     */
    toMarkdown = (flags: IRoleFlag[]): string => {
        const items = flags.map((flag, index) => {
            const changes = this.formatChanges(flag);
            const modes = Object.entries(flag.previewModes)
                .map(([axis, mode]) => `${axis} ${mode}`)
                .join(', ');
            const lines = [
                `${index + 1}. **${flag.pathname}**: ${flag.text === '' ? '(no text)' : `“${flag.text}”`}`,
                ...changes.map((change) => `   - Change: ${change}`),
                flag.note === '' ? undefined : `   - Note: ${flag.note}`,
                ...roleLayers.map(
                    (layer) =>
                        `   - ${roleLayerLabels[layer]} now: ${flag.currentRoles[layer].join(', ') || 'none'}`,
                ),
                `   - Element: \`${flag.cssPath}\``,
                `   - Viewport ${flag.viewportWidth}px; preview ${modes}; flagged ${flag.createdAt}`,
                `   - ${flag.url}`,
            ];

            return lines.filter((line) => line != null).join('\n');
        });

        return [`# Role flags (${flags.length})`, '', ...items].join('\n');
    };

    toJson = (flags: IRoleFlag[]): string => JSON.stringify(flags, null, 2);

    private readonly write = (flags: IRoleFlag[]) => {
        this.flags = flags;

        try {
            if (flags.length === 0) {
                window.localStorage.removeItem(this.storageKey);
            } else {
                window.localStorage.setItem(
                    this.storageKey,
                    JSON.stringify(flags),
                );
            }
        } catch {
            // Storage blocked or full: the flags stay in memory for this page view.
        }

        this.notify();
    };

    private readonly handleStorage = (event: StorageEvent) => {
        // A null key: another tab cleared the whole storage.
        if (event.key === this.storageKey || event.key == null) {
            this.flags = this.load();
            this.notify();
        }
    };

    private readonly notify = () =>
        this.listeners.forEach((listener) => listener());

    private readonly load = (): IRoleFlag[] => {
        try {
            const raw = window.localStorage.getItem(this.storageKey);
            const parsed: unknown = raw == null ? noFlags : JSON.parse(raw);

            return Array.isArray(parsed) ? parsed.filter(isRoleFlag) : noFlags;
        } catch {
            // Storage blocked or not JSON.
            return noFlags;
        }
    };
}

export const roleFlagUtils = new RoleFlagUtils();
