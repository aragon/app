import {
    AddressOutput,
    Button,
    ChainEntityType,
    DefinitionList,
    IconType,
    type IDefinitionListContainerProps,
    revealUnsafeCharacters,
} from '@aragon/gov-ui-kit';
import type { IDao } from '@/shared/api/daoService';
import { FooterInfo } from '@/shared/components/footerInfo';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { useDaoChain } from '@/shared/hooks/useDaoChain';
import { daoUtils } from '@/shared/utils/daoUtils';

export interface IFinanceDetailsListProps
    extends IDefinitionListContainerProps {
    /**
     * DAO to display the details for.
     */
    dao?: IDao;
}

export const FinanceDetailsList: React.FC<IFinanceDetailsListProps> = (
    props,
) => {
    const { dao, ...otherProps } = props;
    const { network, address } = dao!;

    const { t } = useTranslations();

    const { buildEntityUrl } = useDaoChain({ network });
    const daoAddressLink = buildEntityUrl({
        type: ChainEntityType.ADDRESS,
        id: address,
    });

    const daoEns = daoUtils.getDaoEns(dao);

    const octavLink = `https://pro.octav.fi/?addresses=${address}`;

    return (
        <>
            <DefinitionList.Container {...otherProps}>
                <DefinitionList.Item
                    term={t('app.finance.financeDetailsList.chain')}
                >
                    <p className="text-surface-secondary">
                        {networkDefinitions[network].name}
                    </p>
                </DefinitionList.Item>
                <DefinitionList.Item
                    term={t('app.finance.financeDetailsList.vaultAddress')}
                >
                    <AddressOutput
                        address={address}
                        href={daoAddressLink}
                        mode="address"
                    />
                </DefinitionList.Item>
                {daoEns && (
                    <DefinitionList.Item
                        // The ENS name as is: the row above shows the address and its names.
                        link={{ href: daoAddressLink }}
                        term={t('app.finance.financeDetailsList.vaultEns')}
                    >
                        {revealUnsafeCharacters(daoEns)}
                    </DefinitionList.Item>
                )}
            </DefinitionList.Container>
            <div className="flex flex-col items-center gap-y-related">
                <Button
                    className="w-full"
                    href={octavLink}
                    iconRight={IconType.LINK_EXTERNAL}
                    size="md"
                    target="_blank"
                    variant="tertiary"
                >
                    {t('app.finance.financeDetailsList.octavLabel')}
                </Button>
                <FooterInfo
                    text={t('app.finance.financeDetailsList.octavDescription')}
                />
            </div>
        </>
    );
};
