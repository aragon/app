import {
    listSourceFiles,
    readSource,
    sourceRoot,
    stripComments,
} from '@/shared/testUtils/sourceScanTestUtils';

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
    // The connected user as the user dialog and the user menu show it, with its own profile name.
    'modules/application/hooks/useConnectedUser/',
    // The ENS name keys the text records shown as the member's own (delegate statement, profile). `useEnsName` gives it
    // only when its forward record points back to the address (pinned in `useEnsName.test.ts`).
    'modules/governance/components/delegationStatementCard/',
    'modules/governance/pages/daoMemberDetailsPage/',
];

// The hook names anywhere in the code, however they are imported (barrel, deep path, namespace); comments are left out.
const usesEnsRead = /\buse(EnsName|EnsAvatar)\b/;

describe('ENS reads', () => {
    it('reads ENS names and avatars only in the listed exceptions', () => {
        const offending = listSourceFiles(sourceRoot).filter(
            (file) =>
                !ensReadExceptions.some((exception) =>
                    file.startsWith(exception),
                ) && usesEnsRead.test(stripComments(readSource(file))),
        );

        if (offending.length > 0) {
            throw new Error(
                `These files read ENS themselves. Show the address with the kit's AddressOutput (or useResolveAddressText where only text fits), which names it from the address book and ENS, and let MemberAvatar fetch the avatar by address: ${offending.join(', ')}`,
            );
        }
    });
});
