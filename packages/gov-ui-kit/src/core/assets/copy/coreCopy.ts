/**
 * Object representing the structure of copy texts used in various parts of the GovKit Core package.
 * Each property in the object corresponds to a specific component or feature, containing the necessary
 * text labels or functions that return text strings.
 */
export const coreCopy = {
    inputContainer: {
        optionalLabel: 'Optional',
    },
    dataListFilter: {
        filter: 'Filter',
        sort: 'Sort',
        reset: 'Reset all filters',
    },
    dataListFilterStatus: {
        found: 'Found',
        loadingEntity: (entityLabel: string) => `Loading ${entityLabel}`,
        filteringEntity: (entityLabel: string) => `Filtering ${entityLabel}`,
    },
    dataListPagination: {
        more: 'More',
        outOf: ({ total, entityLabel }: { total: number; entityLabel: string }) =>
            `of ${total.toString()} ${entityLabel}`,
    },
    inputNumberMax: {
        max: 'Max',
    },
    clipboard: {
        copy: 'Copy',
    },
    hashOutput: {
        // The popover title of a value. The kit does not know what kind of value it is.
        title: 'Value',
        // The popover title of a value that the caller's link shows as a transaction.
        transactionTitle: 'Transaction',
    },
    addressOutput: {
        looksLikeAddress: 'This name starts with 0x. Check the address below.',
        invalidLabel: 'This name may not be safe. Check the address.',
        addressLikeName: 'This name looks like an address. Check the address.',
        sameNameAsYours: 'You saved this name for a different address. Check the address below.',
        warning: 'Warning',
        sourceWorkspace: 'Your workspace',
        sourceOtherWorkspace: (name: string) => `Workspace “${name}”`,
        inWorkspace: (name: string) => `in ${name}`,
        // Where a name comes from, after it: the resolver's DAO and ENS names, and the sources a caller gives.
        nameSource: {
            token: 'from token metadata',
            contract: 'from verified contract',
            ens: 'on ENS',
            osx: 'from OSx metadata',
            gauge: 'from gauge metadata',
            profile: 'from Aragon profile',
        },
        showAddress: (parts: string[]) => `${parts.join(', ')}, show address`,
        unnamedAddress: 'Unnamed address',
        nameThisAddress: 'Name this address',
        rename: 'Rename',
        copyAddress: 'Copy address',
        openInExplorer: 'Open in block explorer',
        copied: 'Copied',
    },
};

export type CoreCopy = typeof coreCopy;
