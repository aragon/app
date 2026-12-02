import {
    encodeAbiParameters,
    encodeFunctionData,
    type Hex,
    parseEventLogs,
    type TransactionReceipt,
    zeroAddress,
} from 'viem';
import { adminPlugin } from '@/plugins/adminPlugin/constants/adminPlugin';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';
import {
    type ITransactionRequest,
    transactionUtils,
} from '@/shared/utils/transactionUtils';
import type {
    ICreateDaoFormData,
    ICreateDaoFormMetadataData,
} from '../../components/createDaoForm';
import type { ICreateDaoPluginSettings } from '../../types';
import { adminPluginSetupAbi } from './adminPluginSetupAbi';
import { daoFactoryAbi } from './daoFactoryAbi';
import { daoRegistryAbi } from './daoRegistryAbi';

export interface IBuildTransactionParams {
    /**
     * Values of the create-dao form.
     */
    values: ICreateDaoFormData;
    /**
     * CID of the DAO metadata pinned on IPFS.
     */
    metadataCid: string;
    /**
     * Connected user to be used as admin.
     */
    connectedAddress: string;
    /**
     * Plugins to install on the DAO, defaults to the admin plugin.
     */
    pluginSettings?: ICreateDaoPluginSettings[];
}

export type PublishDaoDialogMetadataDetails = Pick<
    ICreateDaoFormMetadataData,
    'name' | 'description' | 'resources'
>;

class PublishDaoDialogUtils {
    /**
     * Metadata of an account pinned on IPFS when it is created: its name, description, links and logo. Shared by the
     * Aragon account, whose DAO references it onchain, and the Safe, which keeps it with its workspace account.
     */
    prepareMetadata = (
        details: PublishDaoDialogMetadataDetails,
        avatarCid?: string,
    ) => {
        const { name, description, resources } = details;
        const processedAvatar = ipfsUtils.cidToUri(avatarCid);

        return {
            name,
            description,
            links: resources,
            avatar: processedAvatar,
        };
    };

    buildTransaction = (
        params: IBuildTransactionParams,
    ): Promise<ITransactionRequest> => {
        const { values, metadataCid, connectedAddress, pluginSettings } =
            params;
        const { network, ens } = values;

        const { daoFactory } = networkDefinitions[network].addresses;
        const adminPluginRepo = adminPlugin.repositoryAddresses[network];

        const daoSettings = this.buildDaoSettingsParams(metadataCid, ens);
        const installSettings =
            pluginSettings ??
            this.buildPluginSettingsParams(adminPluginRepo, connectedAddress);

        const transactionData = encodeFunctionData({
            abi: daoFactoryAbi,
            functionName: 'createDao',
            args: [daoSettings, installSettings],
        });

        const transaction = {
            to: daoFactory,
            data: transactionData,
            value: BigInt(0),
        };

        return Promise.resolve(transaction);
    };

    getDaoAddress = (receipt: TransactionReceipt) => {
        const [daoCreationLog] = parseEventLogs({
            abi: daoRegistryAbi,
            eventName: 'DAORegistered',
            logs: receipt.logs,
            strict: false,
        });

        const { dao: daoAddress } = daoCreationLog.args;

        return daoAddress;
    };

    private buildDaoSettingsParams = (metadataCid: string, ens?: string) => {
        const metadata = transactionUtils.stringToMetadataHex(metadataCid);

        const createDaoParams = {
            subdomain: ens ?? '',
            metadata,
            daoURI: '',
            trustedForwarder: zeroAddress,
        };

        return createDaoParams;
    };

    private buildPluginSettingsParams = (
        adminPluginRepo: Hex,
        connectedAddress: string,
    ) => {
        const pluginSettingsData = encodeAbiParameters(adminPluginSetupAbi, [
            connectedAddress as Hex,
            { target: zeroAddress, operation: 0 },
        ]);

        const pluginSettingsParams = {
            pluginSetupRef: {
                pluginSetupRepo: adminPluginRepo,
                versionTag: adminPlugin.installVersion,
            },
            data: pluginSettingsData,
        };

        return [pluginSettingsParams];
    };
}

export const publishDaoDialogUtils = new PublishDaoDialogUtils();
