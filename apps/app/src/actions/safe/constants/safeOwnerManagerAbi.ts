export const addOwnerWithThresholdAbi = {
    type: 'function',
    name: 'addOwnerWithThreshold',
    inputs: [
        { name: 'owner', type: 'address', internalType: 'address' },
        { name: '_threshold', type: 'uint256', internalType: 'uint256' },
    ],
    outputs: [],
    stateMutability: 'nonpayable',
} as const;

export const removeOwnerAbi = {
    type: 'function',
    name: 'removeOwner',
    inputs: [
        { name: 'prevOwner', type: 'address', internalType: 'address' },
        { name: 'owner', type: 'address', internalType: 'address' },
        { name: '_threshold', type: 'uint256', internalType: 'uint256' },
    ],
    outputs: [],
    stateMutability: 'nonpayable',
} as const;

export const swapOwnerAbi = {
    type: 'function',
    name: 'swapOwner',
    inputs: [
        { name: 'prevOwner', type: 'address', internalType: 'address' },
        { name: 'oldOwner', type: 'address', internalType: 'address' },
        { name: 'newOwner', type: 'address', internalType: 'address' },
    ],
    outputs: [],
    stateMutability: 'nonpayable',
} as const;

export const getOwnersAbi = {
    type: 'function',
    name: 'getOwners',
    inputs: [],
    outputs: [{ name: '', type: 'address[]', internalType: 'address[]' }],
    stateMutability: 'view',
} as const;

export const getThresholdAbi = {
    type: 'function',
    name: 'getThreshold',
    inputs: [],
    outputs: [{ name: '', type: 'uint256', internalType: 'uint256' }],
    stateMutability: 'view',
} as const;

/**
 * Functions of the Safe's OwnerManager used by the Safe owner actions. A Safe only accepts the write functions from
 * itself, so the actions always call the Safe they are executed from.
 */
export const safeOwnerManagerAbi = [
    addOwnerWithThresholdAbi,
    removeOwnerAbi,
    swapOwnerAbi,
    getOwnersAbi,
    getThresholdAbi,
] as const;
