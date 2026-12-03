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
        sourceKnownAccount: 'Known account',
        sourceDao: 'DAO',
        sourceDaoSelfReported: 'Name set by the DAO',
        selfReported: '(self-reported)',
        sourceEns: 'ENS',
        alsoKnownAs: 'Also known as',
        showAddress: (parts: string[]) => `${parts.join(', ')}, show address`,
        nameThisAddress: 'Name this address',
        rename: 'Rename',
        copyAddress: 'Copy address',
        copied: 'Copied',
    },
};

export type CoreCopy = typeof coreCopy;
