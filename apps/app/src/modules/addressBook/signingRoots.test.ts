import fs from 'node:fs';
import path from 'node:path';

/**
 * Decision surfaces are the places where the user signs, votes, approves or executes. Each root below mounts
 * `AddressDisplayBoundary`, so every address under it shows its name and full address together. Paths are relative to
 * `apps/app/src`.
 */
const decisionSurfaceRoots = [
    // Every transaction dialog renders this shell.
    'shared/components/transactionDialog/transactionDialogShell.tsx',
    // Dialogs that sign without the transaction dialog.
    'modules/governance/dialogs/executeActionsDialog/executeActionsDialog.tsx',
    'modules/safe/dialogs/safeTransactionDialog/safeTransactionDialog.tsx',
    'modules/safe/dialogs/safeCreateTransactionDialog/safeCreateTransactionDialog.tsx',
    // Actions the user votes on, approves or executes.
    'modules/governance/components/proposalActionsItem/proposalActionsItem.tsx',
    'modules/finance/components/transactionExecutionActions/transactionExecutionActions.tsx',
    'actions/crossChainController/components/crossChainControllerNestedActionsList/crossChainControllerNestedActionsList.tsx',
    // Actions being built for a proposal, a direct execution or a Safe transaction, with their address fields.
    'modules/governance/components/proposalActionsEditList/proposalActionsEditList.tsx',
    // Voting.
    'daos/alchemix/components/alchemixSubmitVote/alchemixSubmitVote.tsx',
    'plugins/gaugeVoterPlugin/dialogs/gaugeVoterVoteDialog/gaugeVoterVoteDialog.tsx',
    // Safe transactions.
    'modules/safe/components/safeTransactionReviewContent/safeTransactionReviewContent.tsx',
    'modules/safe/components/safeTransactionVoting/safeTransactionVoting.tsx',
    // Addresses the user enters when setting up a body: an external body, or the token a new body imports.
    'modules/createDao/dialogs/setupBodyDialog/setupBodySialogExternalAddress/setupBodyDialogExternalAddress.tsx',
    'plugins/tokenPlugin/components/tokenSetupMembership/components/tokenSetupMembershipImportToken/tokenSetupMembershipImportToken.tsx',
    'plugins/lockToVotePlugin/components/lockToVoteSetupMembership/lockToVoteSetupMembership.tsx',
    // Screens that review or prepare what a transaction dialog then sends.
    'modules/capitalFlow/dialogs/dispatchDialog/dispatchDialog.tsx',
    'modules/capitalFlow/dialogs/dispatchDialog/dispatchSimulationDialog.tsx',
    'modules/safe/components/safeCreateTransactionWizard/safeCreateTransactionWizard.tsx',
    'plugins/safeMultisigPlugin/components/safeMultisigSubmitVote/safeMultisigSubmitVote.tsx',
    'plugins/gaugeVoterPlugin/dialogs/gaugeVoterExitQueueWithdrawDialog/gaugeVoterExitQueueWithdrawDialog.tsx',
    'plugins/capitalDistributorPlugin/dialogs/capitalDistributorClaimDialog/capitalDistributorClaimDialog.tsx',
    'modules/governance/dialogs/delegateStatementDialog/delegateStatementDialog.tsx',
    'modules/application/dialogs/aragonProfileClaimSubdomainDialog/aragonProfileClaimSubdomainDialog.tsx',
    'modules/application/dialogs/aragonProfileReleaseAlertDialog/aragonProfileReleaseAlertDialog.tsx',
    'modules/application/dialogs/aragonProfileRenameDialog/aragonProfileRenameDialog.tsx',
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

const mountsBoundary = (source: string) =>
    source.includes('<AddressDisplayBoundary>');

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
        // Hooks and helpers render nothing: the components that call them are checked instead.
        const uncovered = findDecisionFiles().filter((file) => {
            if (!file.endsWith('.tsx')) {
                return false;
            }

            const source = readSource(file);

            return (
                !decisionSurfaceRoots.includes(file) &&
                !rendersTransactionDialog.test(source)
            );
        });

        if (uncovered.length > 0) {
            throw new Error(
                `These files sign, are or open a transaction dialog, or render actions, so addresses in them must show a name and the full address. Wrap each one in <AddressDisplayBoundary> and add it to decisionSurfaceRoots (or render it inside <TransactionDialog>): ${uncovered.join(', ')}`,
            );
        }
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
