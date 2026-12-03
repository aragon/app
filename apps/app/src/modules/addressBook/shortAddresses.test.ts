import fs from 'node:fs';
import path from 'node:path';

/**
 * Files that may build a short address as a string, where no component fits. Everywhere else an address shows with
 * the kit's `AddressOutput`: with `mode="address"` beside an entity's own name, so it keeps its popover and copy. Paths are
 * relative to `apps/app/src`.
 */
const shortAddressExceptions = [
    // Names in plain text: a DAO, a workspace account option or tab, a permission graph node.
    'shared/utils/daoUtils/daoUtils.ts',
    'modules/workspace/hooks/useWorkspaceAccountOptions/useWorkspaceAccountOptions.ts',
    'modules/workspace/hooks/useWorkspaceMemberTabs/useWorkspaceMemberTabs.ts',
    'modules/settings/utils/buildPermissionGraph/buildPermissionGraph.ts',
    // An account in a title or a translated sentence: its name, else its short address.
    'modules/workspace/hooks/useWorkspaceAccountText/useWorkspaceAccountText.ts',
    'modules/workspace/components/workspaceTodoPreview/workspaceTodoPreviewItem.tsx',
    // Props that take a string: avatar initials, a checkbox name, translated messages, a radio card description.
    'plugins/gaugeVoterPlugin/components/gaugeVoterGaugeList/gaugeVoterGaugeListItemStructure.tsx',
    'modules/workspace/dialogs/workspaceSelectAccountDialog/workspaceSelectAccountDialogItem.tsx',
    'modules/workspace/dialogs/workspaceAliasDialog/workspaceAliasDialog.tsx',
    'modules/capitalFlow/dialogs/setupStrategyDialog/setupStrategyDialogSourceVault/setupStrategyDialogSourceVault.tsx',
    // A comparison, not a display: whether a label is only the short address.
    'actions/core/permissionManager/components/permissionEntityItem.tsx',
];

// biome-ignore lint/correctness/noGlobalDirnameFilename: Jest runs tests as CommonJS, where `import.meta` does not parse.
const sourceRoot = path.resolve(__dirname, '../..');

const listSourceFiles = (directory: string): string[] =>
    fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
        const entryPath = path.join(directory, entry.name);

        if (entry.isDirectory()) {
            return listSourceFiles(entryPath);
        }

        const isSource =
            /\.tsx?$/.test(entry.name) &&
            !/\.(test|spec|stories)\.tsx?$/.test(entry.name);

        return isSource ? [path.relative(sourceRoot, entryPath)] : [];
    });

// The call anywhere in the code, however `addressUtils` is reached; comments are left out.
const usesTruncateAddress = /\btruncateAddress\s*\(/;
const stripComments = (source: string) =>
    source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');

describe('short addresses', () => {
    it('builds short address strings only in the listed exceptions', () => {
        const offending = listSourceFiles(sourceRoot).filter(
            (file) =>
                !shortAddressExceptions.includes(file) &&
                usesTruncateAddress.test(
                    stripComments(
                        fs.readFileSync(path.join(sourceRoot, file), 'utf8'),
                    ),
                ),
        );

        if (offending.length > 0) {
            throw new Error(
                `These files show a plain short address. Use the kit's AddressOutput instead, with mode="address" beside an entity's own name, so the address keeps its popover and copy; where only a string fits, add the file to shortAddressExceptions with the reason: ${offending.join(', ')}`,
            );
        }
    });

    it('lists only files that still build a short address', () => {
        const stale = shortAddressExceptions.filter(
            (file) =>
                !usesTruncateAddress.test(
                    stripComments(
                        fs.readFileSync(path.join(sourceRoot, file), 'utf8'),
                    ),
                ),
        );

        expect(stale).toEqual([]);
    });
});

// The pages of a workspace list accounts of several networks, where a name saved for one network (a DAO's name, a
// network-bound alias) shows only when the address says its network.
describe('addresses of a workspace', () => {
    it('pass their network to every AddressOutput', () => {
        // The opening tag, self-closing or not, with any `>` inside its `{}` props (up to two levels deep).
        const element =
            /<AddressOutput\b(?:[^<>{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\/?>/g;
        const offending = listSourceFiles(
            path.join(sourceRoot, 'modules/workspace'),
        ).filter((file) =>
            (
                stripComments(
                    fs.readFileSync(path.join(sourceRoot, file), 'utf8'),
                ).match(element) ?? []
            ).some((output) => !output.includes('chainId=')),
        );

        expect(offending).toEqual([]);
    });
});
