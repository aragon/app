import fs from 'node:fs';
import path from 'node:path';

/**
 * Decision surfaces are the places where the user signs, votes, approves or executes. Each root below mounts
 * `AddressDisplayBoundary`, so every address under it shows its name and full address together once the boundary's
 * layout is on again (it is off for now; this test is then the only proof that a root is wrapped). A dialog is a root
 * through its definition instead (`addressDisplayBoundary: true`, see `flaggedDialogComponents`). Paths are relative to
 * `apps/app/src`.
 */
const decisionSurfaceRoots = [
    // Every transaction dialog renders this shell.
    'shared/components/transactionDialog/transactionDialogShell.tsx',
    // Actions the user votes on, approves or executes.
    'modules/governance/components/proposalActionsItem/proposalActionsItem.tsx',
    'modules/finance/components/transactionExecutionActions/transactionExecutionActions.tsx',
    'actions/crossChainController/components/crossChainControllerNestedActionsList/crossChainControllerNestedActionsList.tsx',
    // Actions being built for a proposal, a direct execution or a Safe transaction, with their address fields.
    'modules/governance/components/proposalActionsEditList/proposalActionsEditList.tsx',
    // Voting.
    'daos/alchemix/components/alchemixSubmitVote/alchemixSubmitVote.tsx',
    // Safe transactions.
    'modules/safe/components/safeTransactionReviewContent/safeTransactionReviewContent.tsx',
    'modules/safe/components/safeTransactionVoting/safeTransactionVoting.tsx',
    // Addresses the user enters when setting up a body: an external body, or the token a new body imports.
    'modules/createDao/dialogs/setupBodyDialog/setupBodySialogExternalAddress/setupBodyDialogExternalAddress.tsx',
    'plugins/tokenPlugin/components/tokenSetupMembership/components/tokenSetupMembershipImportToken/tokenSetupMembershipImportToken.tsx',
    'plugins/lockToVotePlugin/components/lockToVoteSetupMembership/lockToVoteSetupMembership.tsx',
    // Screens that review or prepare what a transaction dialog then sends.
    'modules/safe/components/safeCreateTransactionWizard/safeCreateTransactionWizard.tsx',
    'plugins/safeMultisigPlugin/components/safeMultisigSubmitVote/safeMultisigSubmitVote.tsx',
    // A dialog that wraps itself: its "already registered" view, with no transaction, stays outside the boundary.
    'modules/application/dialogs/aragonProfileClaimSubdomainDialog/aragonProfileClaimSubdomainDialog.tsx',
];

// biome-ignore lint/correctness/noGlobalDirnameFilename: Jest runs tests as CommonJS, where `import.meta` does not parse.
const sourceRoot = path.resolve(__dirname, '../..');

const readSource = (file: string) =>
    fs.readFileSync(path.join(sourceRoot, file), 'utf8');

const listSourceFiles = (directory: string): string[] =>
    fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
        const entryPath = path.join(directory, entry.name);

        if (entry.isDirectory()) {
            return listSourceFiles(entryPath);
        }

        const isSource =
            /\.tsx?$/.test(entry.name) &&
            !/\.(test|spec|stories)\.tsx?$/.test(entry.name) &&
            !entry.name.endsWith('.d.ts');

        return isSource ? [path.relative(sourceRoot, entryPath)] : [];
    });

// The source without its comments, so a commented-out wrapper or flag does not count. A `//` right after `:` or a quote
// is kept: it is part of a URL in a string.
const stripComments = (source: string) =>
    source.replace(/\/\*[\s\S]*?\*\/|(^|[^:'"])\/\/.*$/gm, '$1');

const mountsBoundary = (source: string) =>
    stripComments(source).includes('<AddressDisplayBoundary>');

// The source file a module specifier points to, from the file that imports it.
const resolveModule = (fromFile: string, specifier: string) => {
    const base = specifier.startsWith('@/')
        ? specifier.slice(2)
        : path.join(path.dirname(fromFile), specifier);
    const candidates = [`${base}.tsx`, `${base}.ts`, `${base}/index.ts`];

    return candidates.find((file) =>
        fs.existsSync(path.join(sourceRoot, file)),
    );
};

/**
 * The file that defines a component, following its import from `fromFile` through barrels: a re-export
 * (`export { Name } from './file'`) or a lazy import (`dynamic(() => import('./file').then((mod) => mod.Name))`).
 */
const findComponentFile = (
    fromFile: string,
    name: string,
): string | undefined => {
    const source = readSource(fromFile);
    const specifier =
        new RegExp(
            `import\\s*\\{[^}]*\\b${name}\\b[^}]*\\}\\s*from\\s*'([^']+)'`,
        ).exec(source)?.[1] ??
        new RegExp(
            `export\\s*\\{[^}]*\\b${name}\\b[^}]*\\}\\s*from\\s*'([^']+)'`,
        ).exec(source)?.[1] ??
        new RegExp(
            `import\\('([^']+)'\\)\\s*\\.then\\(\\s*\\(\\w+\\)\\s*=>\\s*\\w+\\.${name}\\b`,
        ).exec(source)?.[1];

    if (specifier == null) {
        return new RegExp(`export const ${name}\\b`).test(source)
            ? fromFile
            : undefined;
    }

    const file = resolveModule(fromFile, specifier);

    return file == null ? undefined : findComponentFile(file, name);
};

/**
 * Every entry of every `*DialogsDefinitions` file: its id as written (`XDialogId.MEMBER` in the app), its component, the
 * file that defines the component, and whether it sets `addressDisplayBoundary: true`.
 */
const findDialogEntries = () =>
    listSourceFiles(sourceRoot)
        .filter((file) => /Dialogs?Definitions\.tsx?$/.test(file))
        .flatMap((definitionFile) =>
            [
                ...stripComments(readSource(definitionFile)).matchAll(
                    /(\[[^\]]+\]|['"]?[\w-]+['"]?)\s*:\s*\{([^{}]*\bComponent:[^{}]*)\}/g,
                ),
            ].map(([, key, entry]) => {
                const id = key.replace(/^\[|\]$/g, '');
                const name = /\bComponent:\s*(\w+)/.exec(entry)![1];

                return {
                    id,
                    name,
                    file: findComponentFile(definitionFile, name),
                    isFlagged: /\baddressDisplayBoundary:\s*true\b/.test(entry),
                };
            }),
        );

/**
 * The flagged dialogs: `DialogRoot` renders them inside the boundary. A component counts only when every entry that
 * renders it is flagged, since an unflagged id would render it without the boundary.
 */
const findFlaggedDialogs = () => {
    const entries = findDialogEntries();
    const isAlwaysFlagged = (file?: string) =>
        entries
            .filter((entry) => entry.file === file)
            .every((entry) => entry.isFlagged);

    return entries.filter(
        (entry) => entry.isFlagged && isAlwaysFlagged(entry.file),
    );
};

// The value of each dialog id (`XDialogId.MEMBER`), read from the `*DialogId` enums.
const readDialogIdValues = () =>
    new Map(
        listSourceFiles(sourceRoot).flatMap((file) =>
            [
                ...readSource(file).matchAll(
                    /export enum (\w+DialogId)\s*\{([^}]*)\}/g,
                ),
            ].flatMap(([, enumName, body]) =>
                [...body.matchAll(/(\w+)\s*=\s*'([^']+)'/g)].map(
                    ([, member, value]) => [`${enumName}.${member}`, value],
                ),
            ),
        ),
    );

// Calls that send a transaction or sign: the wagmi hooks and actions, Safe signing, and the app's pending transaction
// manager, which sends through wagmi.
const signingCall =
    /\b(useSendTransaction|useWriteContract|useSendCalls|useSignTypedData|signTypedData|sendTransaction|writeContract|sendCalls|pendingTransactionManager\.send)\s*\(/;
const rendersRegistryAction = /actionViewRegistry\s*\.\s*get\w*View/;
// Opens a transaction dialog by its id, after a screen of its own the user decides on.
const opensTransactionDialog = /\bopen\(\s*\w+DialogId\.\w*TRANSACTION\b/;
// The transaction dialog always renders the shell, which is a root.
const rendersTransactionDialog = /<TransactionDialog(Shell)?\b/;

/**
 * The files a decision is made in: those that sign or call a hook that signs, the transaction dialogs, those that open
 * one by its id, and those that render an action from the registry. A hook that signs passes it on to every file that
 * calls it.
 */
const findDecisionFiles = () => {
    const sources = new Map(
        listSourceFiles(sourceRoot).map((file) => [file, readSource(file)]),
    );
    const decisionFiles = new Set(
        [...sources]
            .filter(
                ([file, source]) =>
                    signingCall.test(source) ||
                    file.endsWith('TransactionDialog.tsx') ||
                    opensTransactionDialog.test(source) ||
                    rendersRegistryAction.test(source),
            )
            .map(([file]) => file),
    );

    const pending = [...decisionFiles];
    while (pending.length > 0) {
        const file = pending.pop()!;
        const hooks = [
            ...sources
                .get(file)!
                .matchAll(/export (?:const|function) (use\w+)/g),
        ].map((match) => match[1]);

        for (const hook of hooks) {
            const callsHook = new RegExp(`\\b${hook}\\b`);
            for (const [caller, source] of sources) {
                if (!decisionFiles.has(caller) && callsHook.test(source)) {
                    decisionFiles.add(caller);
                    pending.push(caller);
                }
            }
        }
    }

    return [...decisionFiles];
};

describe('decision surfaces', () => {
    it.each(decisionSurfaceRoots)(
        '%s mounts AddressDisplayBoundary',
        (root) => {
            expect(mountsBoundary(readSource(root))).toBe(true);
        },
    );

    it('puts every component that signs, is a transaction dialog or renders a registry action under a root', () => {
        const flaggedFiles = new Set(
            findFlaggedDialogs().map((dialog) => dialog.file),
        );
        // Hooks and helpers render nothing: the components that call them are checked instead.
        const uncovered = findDecisionFiles().filter((file) => {
            if (!file.endsWith('.tsx')) {
                return false;
            }

            return (
                !decisionSurfaceRoots.includes(file) &&
                !flaggedFiles.has(file) &&
                !rendersTransactionDialog.test(readSource(file))
            );
        });

        if (uncovered.length > 0) {
            throw new Error(
                `These files sign, are or open a transaction dialog, or render actions, so addresses in them must show a name and the full address. For a dialog, set addressDisplayBoundary: true in its definition; otherwise wrap the component in <AddressDisplayBoundary> and add it to decisionSurfaceRoots (or render it inside <TransactionDialog>): ${uncovered.join(', ')}`,
            );
        }
    });

    it('reads the dialogs flagged in their definitions, with the file that defines each one', () => {
        const flagged = findFlaggedDialogs();

        expect(flagged.map((dialog) => dialog.name).sort()).toEqual([
            'AragonProfileReleaseAlertDialog',
            'AragonProfileRenameDialog',
            'CapitalDistributorClaimDialog',
            'DelegateStatementDialog',
            'DispatchDialog',
            'DispatchSimulationDialog',
            'ExecuteActionsDialog',
            'GaugeVoterExitQueueWithdrawDialog',
            'GaugeVoterVoteDialog',
            'SafeCreateTransactionDialog',
            'SafeTransactionDialog',
        ]);
        expect(flagged.map((dialog) => dialog.file)).toContain(
            'modules/safe/dialogs/safeTransactionDialog/safeTransactionDialog.tsx',
        );
        expect(flagged.every((dialog) => dialog.file != null)).toBe(true);
    });

    it('renders the flagged dialogs only through DialogRoot', () => {
        // Rendered inline, a flagged dialog would skip DialogRoot and its boundary.
        const sources = listSourceFiles(sourceRoot).map(
            (file) => [file, readSource(file)] as const,
        );
        const inlineUses = findFlaggedDialogs().flatMap(({ name, file }) =>
            sources
                .filter(
                    ([other, source]) =>
                        other !== file &&
                        new RegExp(`<${name}\\b`).test(source),
                )
                .map(([other]) => `${name} in ${other}`),
        );

        expect(inlineUses).toEqual([]);
    });

    it('gives every dialog its own id across the definitions', () => {
        // The definitions are merged by spreading: a second entry with the same id replaces the first, and its flag.
        const idValues = readDialogIdValues();
        const values = findDialogEntries().map(({ id }) => idValues.get(id));

        expect(values).not.toContain(undefined);
        expect(
            values.filter((value, index) => values.indexOf(value) !== index),
        ).toEqual([]);
    });

    it('finds the files that open a transaction dialog by its id', () => {
        expect(findDecisionFiles()).toContain(
            'modules/capitalFlow/dialogs/dispatchDialog/dispatchDialog.tsx',
        );
    });

    it('finds the files that sign through a hook', () => {
        // It sends only through useManagedTransaction, which calls the pending transaction manager.
        expect(findDecisionFiles()).toContain(
            'shared/components/transactionDialog/managedTransactionController.tsx',
        );
    });
});
