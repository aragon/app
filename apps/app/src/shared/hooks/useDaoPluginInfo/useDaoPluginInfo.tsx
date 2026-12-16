import {
    AddressOutput,
    ChainEntityType,
    DateFormat,
    formatterUtils,
    type IDefinitionSetting,
} from '@aragon/gov-ui-kit';
import { PluginInterfaceType, useDao } from '@/shared/api/daoService';
import { useTranslations } from '@/shared/components/translationsProvider';
import { daoUtils } from '@/shared/utils/daoUtils';
import { useDaoChain } from '../useDaoChain';
import { useDaoPlugins } from '../useDaoPlugins';
import { useIsMounted } from '../useIsMounted';

export interface IUseDaoPluginInfoParams {
    /**
     * ID of the DAO to get the plugin info for.
     */
    daoId: string;
    /**
     * Address of the plugin to build the info for.
     */
    address: string;
    /**
     * Additional settings to be appended to the plugin info.
     */
    settings?: IDefinitionSetting[];
}

export const useDaoPluginInfo = (
    params: IUseDaoPluginInfoParams,
): IDefinitionSetting[] => {
    const { daoId, address, settings = [] } = params;

    const { t } = useTranslations();

    const { data: dao } = useDao({ urlParams: { id: daoId } });
    const plugin = useDaoPlugins({
        daoId,
        pluginAddress: address,
        includeSubPlugins: true,
        includeLinkedAccounts: true,
    })?.[0];

    const { buildEntityUrl } = useDaoChain({ network: dao?.network });

    // Dates are formatted in the viewer's timezone while the server renders in UTC —
    // render them only after mount to avoid a hydration mismatch.
    const isMounted = useIsMounted();

    if (dao == null || plugin == null) {
        return settings;
    }

    const { blockTimestamp, transactionHash, release, build } = plugin.meta;
    const pluginLaunchedAt = isMounted
        ? formatterUtils.formatDate(blockTimestamp * 1000, {
              format: DateFormat.YEAR_MONTH,
          })!
        : '-';

    const pluginCreationLink = buildEntityUrl({
        type: ChainEntityType.TRANSACTION,
        id: transactionHash,
    });

    const name =
        plugin.meta.interfaceType === PluginInterfaceType.SAFE
            ? daoUtils.getPluginName(plugin.meta)
            : daoUtils.getPluginContractName(plugin.meta);
    const pluginLink = buildEntityUrl({
        type: ChainEntityType.ADDRESS,
        id: address,
    });

    return [
        {
            term: t('app.shared.daoPluginInfo.plugin'),
            description:
                plugin.meta.interfaceType === PluginInterfaceType.SAFE
                    ? name
                    : t('app.shared.daoPluginInfo.pluginVersionInfo', {
                          name,
                          release,
                          build,
                      }),
            definition: (
                <AddressOutput
                    address={address}
                    href={pluginLink}
                    mode="address"
                />
            ),
        },
        {
            term: t('app.shared.daoPluginInfo.launchedAt'),
            link: { href: pluginCreationLink },
            definition: pluginLaunchedAt,
        },
        ...settings,
    ];
};
