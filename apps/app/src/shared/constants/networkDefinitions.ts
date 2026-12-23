import type { Chain, Hex } from 'viem';
import {
    arbitrum,
    avalanche,
    base,
    baseSepolia,
    bsc,
    bscTestnet,
    chiliz,
    citrea,
    hemi,
    hoodi,
    katana,
    mainnet,
    monad,
    optimism,
    polygon,
    polygonAmoy,
    robinhood,
    sepolia,
    zksync,
} from 'viem/chains';
import { Network } from '@/shared/api/daoService';
import type { IContractVersionInfo } from '../types';

export interface INetworkDefinitionAddresses {
    /**
     * Address of the base DAO contract used for OSx updates.
     */
    dao: Hex;
    /**
     * Factory address used for deploying DAOs.
     */
    daoFactory: Hex;
    /**
     * Address of the plugin setup processor.
     */
    pluginSetupProcessor: Hex;
    /**
     * Executor address for SPP sub-plugins.
     */
    globalExecutor: Hex;
    /**
     * Address of the condition factory.
     */
    conditionFactory: Hex;
}

export interface INetworkDefinition extends Chain {
    /**
     * Name of the network.
     */
    name: string;
    /**
     * Logo of the network.
     */
    logo: string;
    /**
     * Configuration for the private RPC endpoint to use.
     */
    privateRpcConfig?: {
        /**
         * RPC provider to use.
         */
        rpcProvider: RpcProvider;
        /**
         * URL of the private RPC endpoint to use.
         */
        rpcUrl: string;
    };
    /**
     * Addresses for the network.
     */
    addresses: INetworkDefinitionAddresses;
    /**
     * Latest version of the OSx framework.
     */
    protocolVersion: IContractVersionInfo;
    /**
     * Order of the network in the network selection.
     */
    order: number;
    /**
     * Whether the network has beta support or not.
     */
    beta?: boolean;
    /**
     * Whether the network is disabled in DAO creation.
     */
    disabled?: boolean;
    /**
     * Whether the network is supported by Tenderly.
     */
    tenderlySupport: boolean;
}

export enum RpcProvider {
    ALCHEMY = 'alchemy',
    ANKR = 'ankr',
    DRPC = 'drpc',
}

const latestProtocolVersion: IContractVersionInfo = {
    release: 1,
    build: 4,
    patch: 0,
    releaseNotes: 'https://github.com/aragon/osx/releases/tag/v1.4.0',
    description:
        "This optional upgrade introduces minor features that make the DAO compatible with the StagedProposalProcessor plugin, enabling complex multi-body governance structures. The upgrade also includes minor bug fixes and ensures full compatibility with Aragon's governance features.",
};

export const networkDefinitions: Record<Network, INetworkDefinition> = {
    // Mainnets
    [Network.ETHEREUM_MAINNET]: {
        ...mainnet,
        name: 'Ethereum',
        logo: '/networks/ethereum.svg',
        privateRpcConfig: {
            rpcProvider: RpcProvider.ALCHEMY,
            rpcUrl: 'https://eth-mainnet.g.alchemy.com/v2/',
        },
        order: 1,
        protocolVersion: latestProtocolVersion,
        tenderlySupport: true,
        addresses: {
            dao: '0x58C1F7Bc62Bb63fb137bc8F6d8ea6321a0501d29',
            daoFactory: '0x246503df057A9a85E0144b6867a828c99676128B',
            pluginSetupProcessor: '0xE978942c691e43f65c1B7c7F8f1dc8cDF061B13f',
            globalExecutor: '0x56ce4D8006292Abf418291FaE813C1E3769240A4',
            conditionFactory: '0x988B0e1542d5e9494897778ebc444E9FfDa58Ddb',
        },
    },
    [Network.POLYGON_MAINNET]: {
        ...polygon,
        name: 'Polygon',
        logo: '/networks/polygon.svg',
        privateRpcConfig: {
            rpcProvider: RpcProvider.ALCHEMY,
            rpcUrl: 'https://polygon-mainnet.g.alchemy.com/v2/',
        },
        order: 7,
        protocolVersion: latestProtocolVersion,
        tenderlySupport: true,
        addresses: {
            dao: '0xDC5E714720797Fa0B453Bc9eF5049548C79031C3',
            daoFactory: '0x9BC7f1dc3cFAD56a0EcD924D1f9e70f5C7aF0039',
            pluginSetupProcessor: '0x879D9dfe3F36d7684BeC1a2bB4Aa8E8871A7245B',
            globalExecutor: '0xD24Bdf1573605C3Df87430F240cB580015f197B5',
            conditionFactory: '0x988B0e1542d5e9494897778ebc444E9FfDa58Ddb',
        },
    },
    [Network.BASE_MAINNET]: {
        ...base,
        name: 'Base',
        logo: '/networks/base.svg',
        privateRpcConfig: {
            rpcProvider: RpcProvider.ALCHEMY,
            rpcUrl: 'https://base-mainnet.g.alchemy.com/v2/',
        },
        order: 2,
        protocolVersion: latestProtocolVersion,
        tenderlySupport: true,
        addresses: {
            dao: '0xBeb2271224D22BdA388B513268873387E5BfC27f',
            daoFactory: '0xcc602EA573a42eBeC290f33F49D4A87177ebB8d2',
            pluginSetupProcessor: '0x91a851E9Ed7F2c6d41b15F76e4a88f5A37067cC9',
            globalExecutor: '0x304eBcA6a98F3a2d4424388814ddbFf8904Bd1cE',
            conditionFactory: '0x988B0e1542d5e9494897778ebc444E9FfDa58Ddb',
        },
    },
    [Network.ARBITRUM_MAINNET]: {
        ...arbitrum,
        name: 'Arbitrum',
        logo: '/networks/arbitrum.svg',
        privateRpcConfig: {
            rpcProvider: RpcProvider.ALCHEMY,
            rpcUrl: 'https://arb-mainnet.g.alchemy.com/v2/',
        },
        order: 6,
        protocolVersion: latestProtocolVersion,
        tenderlySupport: true,
        addresses: {
            dao: '0xc3F1f4d3B4E24b6F019120205e12A01D733BEb55',
            daoFactory: '0x49e04AB7af7A263b8ac802c1cAe22f5b4E4577Cd',
            pluginSetupProcessor: '0x308a1DC5020c4B5d992F5543a7236c465997fecB',
            globalExecutor: '0x198b64a53b39f454e56626d9262cBf67E7C13138',
            conditionFactory: '0x988B0e1542d5e9494897778ebc444E9FfDa58Ddb',
        },
    },
    [Network.OPTIMISM_MAINNET]: {
        ...optimism,
        name: 'Optimism',
        logo: '/networks/optimism.svg',
        privateRpcConfig: {
            rpcProvider: RpcProvider.ALCHEMY,
            rpcUrl: 'https://opt-mainnet.g.alchemy.com/v2/',
        },
        order: 9,
        protocolVersion: latestProtocolVersion,
        tenderlySupport: true,
        addresses: {
            dao: '0x42D24803D8697050CA59f6E306322eC9fce8D7e9',
            daoFactory: '0xB001Bd6A21056c2a7FB5A5b9005cf896b181e74d',
            pluginSetupProcessor: '0x2379Dc18B4A939a2B76F5c79f58aa49193DA56C2',
            globalExecutor: '0x3A8bd3C4Dd02340868c75b5B671673EA094a75bB',
            conditionFactory: '0x988B0e1542d5e9494897778ebc444E9FfDa58Ddb',
        },
    },
    [Network.AVAX_MAINNET]: {
        ...avalanche,
        name: 'Avalanche',
        logo: '/networks/avalanche.svg',
        privateRpcConfig: {
            rpcProvider: RpcProvider.ALCHEMY,
            rpcUrl: 'https://avax-mainnet.g.alchemy.com/v2/',
        },
        order: 8,
        protocolVersion: latestProtocolVersion,
        tenderlySupport: true,
        addresses: {
            dao: '0x9b8B929b961C53168B0321540005bE7F1b47FD8c',
            daoFactory: '0xb393ED8e7ACDe6bC3d38a8d3548B99c152AaC912',
            pluginSetupProcessor: '0x95902780BD390A32f2E1EDf02623F8e636CEE518',
            globalExecutor: '0xAcdA1352B005031ffFaa80A8B16f8fDC91fbF5F1',
            conditionFactory: '0x3AB0866601fD82f255432D2Bb78E37C115537aB5',
        },
    },
    [Network.KATANA_MAINNET]: {
        ...katana,
        name: 'Katana',
        logo: '/networks/katana.svg',
        privateRpcConfig: {
            rpcProvider: RpcProvider.DRPC,
            rpcUrl: 'https://lb.drpc.live/katana/',
        },
        order: 10,
        protocolVersion: latestProtocolVersion,
        beta: false,
        tenderlySupport: true,
        addresses: {
            dao: '0xb8Be55076350164C62aE0CFB69560B0f0A9B8a33',
            daoFactory: '0xd59D2bEF6465cC71efEc40afd2D72901470Dd835',
            pluginSetupProcessor: '0xfD4dBD760e253b7ee0CE81d47946DAdd2531F1fC',
            globalExecutor: '0x7b73F551167AbFE2585a6baE6def948489c1855C',
            conditionFactory: '0xE22884A20f9aCECB5174Cb55F6AA36600C13E87a',
        },
    },
    [Network.CITREA_MAINNET]: {
        ...citrea,
        name: 'Citrea',
        logo: '/networks/citrea.svg',
        order: 12,
        protocolVersion: latestProtocolVersion,
        tenderlySupport: false,
        addresses: {
            dao: '0x0e30F6A8119E2528511C7B2d034d89dAb1cEC6b8',
            daoFactory: '0x4ca8230AbD9427618f3A6bca7c814C0E59821235',
            pluginSetupProcessor: '0xc3a857B614D5B79B936Ce6640E5351dF8fA262eD',
            globalExecutor: '0xC8837F6B124D8dF780f5CF9aF343b25643040110',
            conditionFactory: '0x150D61DdC7a6Df80fE2d3F7b7f58B36B69B25fdB',
        },
    },
    [Network.ZKSYNC_MAINNET]: {
        ...zksync,
        blockExplorers: {
            default: {
                ...zksync.blockExplorers.default,
                url: 'https://explorer.zksync.io',
            },
        },
        name: 'zkSync',
        logo: '/networks/zksync.svg',
        privateRpcConfig: {
            rpcProvider: RpcProvider.ALCHEMY,
            rpcUrl: 'https://zksync-mainnet.g.alchemy.com/v2/',
        },
        order: 11,
        protocolVersion: latestProtocolVersion,
        tenderlySupport: true,
        addresses: {
            dao: '0x9B43625b28fa32CaB68d84F1B46E2721DD70Ba42',
            daoFactory: '0x01019505E3B87340d7Fa69EF3E2510A7642f067A',
            pluginSetupProcessor: '0x8E3e98ECF5CdBF2bEcCD91d3BA580D472df5A0cB',
            globalExecutor: '0x581F87d3d3aE015c912Cb6E7B521A130493Cc497',
            conditionFactory: '0x988B0e1542d5e9494897778ebc444E9FfDa58Ddb',
        },
    },
    [Network.CHILIZ_MAINNET]: {
        ...chiliz,
        name: 'Chiliz',
        logo: '/networks/chiliz.svg',
        privateRpcConfig: {
            rpcProvider: RpcProvider.ANKR,
            rpcUrl: 'https://rpc.ankr.com/chiliz/',
        },
        order: 13,
        protocolVersion: latestProtocolVersion,
        tenderlySupport: false,
        addresses: {
            dao: '0x221B2d4fF2dEf7Bb1Da68460760B299e4c2D8AdD',
            daoFactory: '0xdD68D6b46b887AcB795eCC3Fc7bb3fEf2Dfebf8f',
            pluginSetupProcessor: '0xD39Fd78987000C1aa96209d76bec576F31DbC9bE',
            globalExecutor: '0xcF34b77813f5d5daBa0A6F085bf0911e00E7b99A',
            conditionFactory: '0x988B0e1542d5e9494897778ebc444E9FfDa58Ddb',
        },
    },
    [Network.HEMI_MAINNET]: {
        ...hemi,
        name: 'Hemi',
        logo: '/networks/hemi.svg',
        privateRpcConfig: {
            rpcProvider: RpcProvider.DRPC,
            rpcUrl: 'https://lb.drpc.live/hemi/',
        },
        order: 14,
        protocolVersion: latestProtocolVersion,
        tenderlySupport: false,
        addresses: {
            dao: '0x458112b8f2B9C69c889800d138f306Bfa0d143d7',
            daoFactory: '0xF4F964d5d9D612322E0da27D3a4E934BC3ADDF1A',
            pluginSetupProcessor: '0x4ca8230AbD9427618f3A6bca7c814C0E59821235',
            globalExecutor: '0x938DA6B9B16078a999E33FE4E37b243C40c7680b',
            conditionFactory: '0x62BD83766EdA81dba2F8B7DbCc72500BD46CbADD',
        },
    },
    [Network.MONAD_MAINNET]: {
        ...monad,
        name: 'Monad',
        logo: '/networks/monad.svg',
        privateRpcConfig: {
            rpcProvider: RpcProvider.DRPC,
            rpcUrl: 'https://lb.drpc.live/monad/',
        },
        order: 4,
        protocolVersion: latestProtocolVersion,
        tenderlySupport: true,
        addresses: {
            dao: '0xe16516d16602C45D7f1A7e7874CE9F35850B40B5',
            daoFactory: '0xc3a857B614D5B79B936Ce6640E5351dF8fA262eD',
            pluginSetupProcessor: '0x8C719Ef523C7e8Cb3Cf03540D6FDf537B0F09f28',
            globalExecutor: '0x4320503ED37A32B918a37D2C9A8eDf7202fbAf0C',
            conditionFactory: '0x85EF9798Cc403f956860Fe23A5545e98dde010f7',
        },
    },
    [Network.ROBINHOOD_MAINNET]: {
        ...robinhood,
        logo: '/networks/robinhood.svg',
        privateRpcConfig: {
            rpcProvider: RpcProvider.DRPC,
            rpcUrl: 'https://lb.drpc.live/robinhood/',
        },
        order: 5,
        protocolVersion: latestProtocolVersion,
        tenderlySupport: true,
        addresses: {
            dao: '0xbe0ac805395e9CeAc1f445CDe380B23b86fA3742',
            daoFactory: '0xF4F964d5d9D612322E0da27D3a4E934BC3ADDF1A',
            pluginSetupProcessor: '0x4ca8230AbD9427618f3A6bca7c814C0E59821235',
            globalExecutor: '0x938DA6B9B16078a999E33FE4E37b243C40c7680b',
            conditionFactory: '0x85EF9798Cc403f956860Fe23A5545e98dde010f7',
        },
    },
    [Network.BNB_MAINNET]: {
        ...bsc,
        name: 'BNB Smart Chain',
        logo: '/networks/bnb.svg',
        privateRpcConfig: {
            rpcProvider: RpcProvider.DRPC,
            rpcUrl: 'https://lb.drpc.live/bsc/',
        },
        order: 3,
        protocolVersion: latestProtocolVersion,
        tenderlySupport: true,
        addresses: {
            dao: '0x0D9A4098271Af5B0CEaF65e395A9097272565a58',
            daoFactory: '0x8D53E6c8379CE927a975Cb36c0883681a139A50a',
            pluginSetupProcessor: '0x2E138899d4Fc8a306F2c42256dB9F73B29e2582a',
            globalExecutor: '0xd94b2c12fBD1371d157c8c8fcC51080Fb630D95A',
            conditionFactory: '0xdAe329E97A386DBab3A52836d33c8d5A8403566C',
        },
    },

    // Testnets
    [Network.ETHEREUM_SEPOLIA]: {
        ...sepolia,
        name: 'Ethereum Sepolia',
        logo: '/networks/sepolia.svg',
        privateRpcConfig: {
            rpcProvider: RpcProvider.ALCHEMY,
            rpcUrl: 'https://eth-sepolia.g.alchemy.com/v2/',
        },
        order: 15,
        protocolVersion: latestProtocolVersion,
        tenderlySupport: true,
        addresses: {
            dao: '0x824d4AAD1cbF2327c4C429E3c97F968Ee19344F8',
            daoFactory: '0xB815791c233807D39b7430127975244B36C19C8e',
            pluginSetupProcessor: '0xC24188a73dc09aA7C721f96Ad8857B469C01dC9f',
            globalExecutor: '0x7a20760b89EF507759DD2c5A0d1f1657614341A9',
            conditionFactory: '0x988B0e1542d5e9494897778ebc444E9FfDa58Ddb',
        },
    },
    [Network.BNB_TESTNET]: {
        ...bscTestnet,
        name: 'BNB Smart Chain Testnet',
        logo: '/networks/bnb_testnet.svg',
        privateRpcConfig: {
            rpcProvider: RpcProvider.DRPC,
            rpcUrl: 'https://lb.drpc.live/bsc-testnet/',
        },
        order: 18,
        protocolVersion: latestProtocolVersion,
        tenderlySupport: true,
        addresses: {
            dao: '0xbe0ac805395e9CeAc1f445CDe380B23b86fA3742',
            daoFactory: '0xF4F964d5d9D612322E0da27D3a4E934BC3ADDF1A',
            pluginSetupProcessor: '0x4ca8230AbD9427618f3A6bca7c814C0E59821235',
            globalExecutor: '0x938DA6B9B16078a999E33FE4E37b243C40c7680b',
            conditionFactory: '0x85EF9798Cc403f956860Fe23A5545e98dde010f7',
        },
    },
    [Network.ETHEREUM_HOODI]: {
        ...hoodi,
        name: 'Ethereum Hoodi',
        logo: '/networks/hoodi.svg',
        // Wallets receive this URL on add-chain. The viem default (ethpandaops) rate-limits them.
        rpcUrls: { default: { http: ['https://hoodi.drpc.org'] } },
        privateRpcConfig: {
            rpcProvider: RpcProvider.DRPC,
            rpcUrl: 'https://lb.drpc.live/hoodi/',
        },
        order: 16,
        protocolVersion: latestProtocolVersion,
        tenderlySupport: true,
        addresses: {
            dao: '0xbe0ac805395e9CeAc1f445CDe380B23b86fA3742',
            daoFactory: '0xF4F964d5d9D612322E0da27D3a4E934BC3ADDF1A',
            pluginSetupProcessor: '0x4ca8230AbD9427618f3A6bca7c814C0E59821235',
            globalExecutor: '0x938DA6B9B16078a999E33FE4E37b243C40c7680b',
            conditionFactory: '0x85EF9798Cc403f956860Fe23A5545e98dde010f7',
        },
    },
    [Network.BASE_SEPOLIA]: {
        ...baseSepolia,
        name: 'Base Sepolia',
        logo: '/networks/base_sepolia.svg',
        privateRpcConfig: {
            rpcProvider: RpcProvider.DRPC,
            rpcUrl: 'https://lb.drpc.live/base-sepolia/',
        },
        order: 17,
        protocolVersion: latestProtocolVersion,
        tenderlySupport: true,
        addresses: {
            dao: '0xbe0ac805395e9CeAc1f445CDe380B23b86fA3742',
            daoFactory: '0xF4F964d5d9D612322E0da27D3a4E934BC3ADDF1A',
            pluginSetupProcessor: '0x4ca8230AbD9427618f3A6bca7c814C0E59821235',
            globalExecutor: '0x938DA6B9B16078a999E33FE4E37b243C40c7680b',
            conditionFactory: '0x85EF9798Cc403f956860Fe23A5545e98dde010f7',
        },
    },
    [Network.POLYGON_AMOY]: {
        ...polygonAmoy,
        name: 'Polygon Amoy',
        logo: '/networks/polygon_amoy.svg',
        privateRpcConfig: {
            rpcProvider: RpcProvider.DRPC,
            rpcUrl: 'https://lb.drpc.live/polygon-amoy/',
        },
        order: 19,
        protocolVersion: latestProtocolVersion,
        tenderlySupport: true,
        addresses: {
            dao: '0xbe0ac805395e9CeAc1f445CDe380B23b86fA3742',
            daoFactory: '0xF4F964d5d9D612322E0da27D3a4E934BC3ADDF1A',
            pluginSetupProcessor: '0x4ca8230AbD9427618f3A6bca7c814C0E59821235',
            globalExecutor: '0x938DA6B9B16078a999E33FE4E37b243C40c7680b',
            conditionFactory: '0x85EF9798Cc403f956860Fe23A5545e98dde010f7',
        },
    },
};
