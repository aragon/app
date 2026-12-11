import { Avatar } from '@aragon/gov-ui-kit';
import classNames from 'classnames';
import type { ComponentProps } from 'react';
import { TokenOutput } from '@/shared/components/tokenOutput';
import { useTranslations } from '@/shared/components/translationsProvider';
import type { IToken } from '../../api/financeService';

export interface IAssetInputTokenProps extends ComponentProps<'div'> {
    /**
     * The token to be rendered.
     */
    token?: IToken;
}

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
            {token ? (
                <TokenOutput
                    address={token.address}
                    network={token.network}
                    symbol={token.symbol}
                />
            ) : (
                t('app.finance.assetInput.token.trigger')
            )}
        </div>
    );
};
