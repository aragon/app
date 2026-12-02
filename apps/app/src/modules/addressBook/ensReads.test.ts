import fs from 'node:fs';
import path from 'node:path';

/**
 * Files that may read ENS themselves. Everywhere else the kit names an address (address book and ENS) and fetches
 * its avatar by address. Paths are relative to `apps/app/src`.
 */
const ensReadExceptions = [
    // The ENS hooks themselves.
    'modules/ens/',
    // Profile flows: the connected user's own ENS name, which these screens set, release or invalidate.
    'modules/application/components/aragonProfileOnboardingWatcher/',
    'modules/application/dialogs/aragonProfileDialog/',
    'modules/application/dialogs/aragonProfileReleaseTransactionDialog/',
    'modules/application/dialogs/aragonProfileSetPrimaryEnsTransactionDialog/',
    'modules/application/dialogs/userDialog/',
    // The ENS name keys the text records shown as the member's own (delegate statement, profile). `useEnsName` gives it
    // only when its forward record points back to the address (pinned in `useEnsName.test.ts`).
    'modules/governance/components/delegationStatementCard/',
    'modules/governance/pages/daoMemberDetailsPage/',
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

// The hook names anywhere in the code, however they are imported (barrel, deep path, namespace); comments are left out.
const usesEnsRead = /\buse(EnsName|EnsAvatar)\b/;
const stripComments = (source: string) =>
    source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');

describe('ENS reads', () => {
    it('reads ENS names and avatars only in the listed exceptions', () => {
        const offending = listSourceFiles(sourceRoot).filter(
            (file) =>
                !ensReadExceptions.some((exception) =>
                    file.startsWith(exception),
                ) &&
                usesEnsRead.test(
                    stripComments(
                        fs.readFileSync(path.join(sourceRoot, file), 'utf8'),
                    ),
                ),
        );

        if (offending.length > 0) {
            throw new Error(
                `These files read ENS themselves. Show the address with the kit's AddressOutput (or useResolveAddressText where only text fits), which names it from the address book and ENS, and let MemberAvatar fetch the avatar by address: ${offending.join(', ')}`,
            );
        }
    });
});
