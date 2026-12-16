import {
    Avatar,
    addressUtils,
    revealUnsafeCharacters,
} from '@aragon/gov-ui-kit';
import classNames from 'classnames';
import type { ComponentProps } from 'react';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import type { IToken } from '../../api/financeService';

export interface IAssetInputTokenProps extends ComponentProps<'div'> {
    /**
     * The token to name, by its symbol as plain text (its short address when it has none): the button only says which
     * token is picked.
     */
    token?: IToken;
}

// The token's symbol, its hidden characters (bidi, zero-width) made visible. With none: for the native token, the
// symbol of its network's currency; for an ERC-20 token, such as an imported one whose token could not be read, its
// short address.
const getSymbol = (token: IToken) => {
    if (token.symbol) {
        return revealUnsafeCharacters(token.symbol);
    }

    return addressUtils.isNativeToken(token.address)
        ? networkDefinitions[token.network].nativeCurrency.symbol
        : addressUtils.truncateAddress(token.address);
};

export const AssetInputToken: React.FC<IAssetInputTokenProps> = (props) => {
    const { token, className, ...otherProps } = props;

    const { t } = useTranslations();

    return (
        <div
            className={classNames(
                'flex items-center gap-x-tight--fixed-6',
                className,
            )}
            {...otherProps}
        >
            {token && <Avatar size="xs" src={token.logo || undefined} />}
            {token
                ? getSymbol(token)
                : t('app.finance.assetInput.token.trigger')}
        </div>
    );
};
