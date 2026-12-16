import { AddressOutput, addressName, addressUtils } from '@aragon/gov-ui-kit';
import type { Network } from '@/shared/api/daoService';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';

export interface ITokenOutputProps {
    /**
     * Address of the token. The zero address stands for the native token of the network.
     */
    address: string;
    /**
     * Symbol of the token, shown as its name. For the native token, the symbol of the network's currency when unset.
     */
    symbol?: string;
    /**
     * Network of the token.
     */
    network?: Network;
    /**
     * Explorer page of the token.
     */
    href?: string;
}

/**
 * A token: its symbol, named by the address widget with its address in the popover. The native token has no contract:
 * its symbol and "Native token" show, with no address and no popover.
 */
export const TokenOutput: React.FC<ITokenOutputProps> = (props) => {
    const { address, symbol, network, href } = props;

    const { t } = useTranslations();

    if (!addressUtils.isNativeToken(address)) {
        return (
            <AddressOutput
                address={address}
                href={href}
                name={addressName(symbol, 'token')}
            />
        );
    }

    const nativeSymbol =
        symbol ||
        (network == null
            ? undefined
            : networkDefinitions[network].nativeCurrency.symbol);

    return (
        <span className="inline-flex gap-phrase">
            {nativeSymbol != null && <span>{nativeSymbol}</span>}
            <span className="text-surface-secondary">
                {t('app.shared.tokenOutput.nativeToken')}
            </span>
        </span>
    );
};
