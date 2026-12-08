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
        addressLikeNameOnSigning: 'This address has an ENS name that looks like an address. It is not shown.',
        sameNameAsYours: 'You saved this name for a different address. Check the address below.',
        otherNetwork: 'This name was saved for another network. The same address can be a different contract here.',
        otherNetworkOnSigning: (network: string) => `Saved for ${network}. May be a different contract here.`,
        unknownNetwork: (chainId: number | string) => `Network ${chainId}`,
        warning: 'Warning',
        sourceWorkspace: 'Your workspace',
        sourceOtherWorkspace: (name: string) => `Workspace “${name}”`,
        sourceDao: 'DAO',
        sourceDaoSelfReported: 'Self-reported name',
        selfReported: '(self-reported)',
        sourceEns: 'ENS',
        inWorkspace: (name: string) => `in ${name}`,
        onEns: 'on ENS',
        alsoKnownAs: 'Also known as',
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
