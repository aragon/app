import { Avatar, addressUtils } from '@aragon/gov-ui-kit';
import classNames from 'classnames';
import type { ComponentProps } from 'react';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import type { IToken } from '../../api/financeService';

export interface IAssetInputTokenProps extends ComponentProps<'div'> {
    /**
     * The token to name, by its symbol as plain text: the button only says which token is picked.
     */
    token?: IToken;
}

// The token's symbol; for the native token with none, the symbol of its network's currency.
const getSymbol = (token: IToken) =>
    !token.symbol && addressUtils.isNativeToken(token.address)
        ? networkDefinitions[token.network].nativeCurrency.symbol
        : token.symbol;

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
