import type { RoleLayer } from '../roleInspectorUtils';
import type { IRoleFlag } from './roleFlagUtils.api';

type Listener = () => void;

const layerLabels: Record<RoleLayer, string> = {
    colour: 'Colour',
    text: 'Text',
    spacing: 'Spacing',
};

const layers = Object.keys(layerLabels) as RoleLayer[];

const noFlags: IRoleFlag[] = [];

/**
 * The role flags of the debug panel's role inspector, kept in this browser's localStorage. Exposes a subscribe /
 * snapshot pair for `useSyncExternalStore`; it adds no global listener.
 */
class RoleFlagUtils {
    storageKey = 'aragon.debug.roleFlags';

    private readonly listeners = new Set<Listener>();

    private cache: { raw: string | null; flags: IRoleFlag[] } = {
        raw: null,
        flags: noFlags,
    };

    subscribe = (listener: Listener) => {
        this.listeners.add(listener);

        return () => {
            this.listeners.delete(listener);
        };
    };

    /**
     * Returns the stored flags, the same array while the storage is unchanged.
     */
    getFlags = (): IRoleFlag[] => {
        const raw = this.readRaw();

        if (raw !== this.cache.raw) {
            this.cache = { raw, flags: this.parse(raw) };
        }

        return this.cache.flags;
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
        layers
            .filter((layer) => flag.intendedRoles[layer] != null)
            .map((layer) => {
                const current = flag.currentRoles[layer];
                const from = current.length > 0 ? current.join(', ') : 'none';

                return `${layerLabels[layer]}: ${from} → ${flag.intendedRoles[layer]}`;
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
                ...layers.map(
                    (layer) =>
                        `   - ${layerLabels[layer]} now: ${flag.currentRoles[layer].join(', ') || 'none'}`,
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
            // Storage blocked or full: keep the flags of this page view in memory.
            this.cache = { raw: this.cache.raw, flags };
        }

        this.listeners.forEach((listener) => listener());
    };

    private readonly readRaw = (): string | null => {
        try {
            return window.localStorage.getItem(this.storageKey);
        } catch {
            return this.cache.raw;
        }
    };

    private readonly parse = (raw: string | null): IRoleFlag[] => {
        if (raw == null) {
            return noFlags;
        }

        try {
            const parsed: unknown = JSON.parse(raw);
            return Array.isArray(parsed) ? (parsed as IRoleFlag[]) : noFlags;
        } catch {
            return noFlags;
        }
    };
}

export const roleFlagUtils = new RoleFlagUtils();
