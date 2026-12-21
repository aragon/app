import classNames from 'classnames';
import type { ComponentProps } from 'react';
import { Container } from '../../container';

export interface IPageContentProps extends ComponentProps<'div'> {}

export const PageContent: React.FC<IPageContentProps> = (props) => {
    const { children, className, ...otherProps } = props;

    return (
        <Container
            className={classNames(
                'flex flex-col gap-layout--40-64 pt-inset-page pb-inset-page--fixed-80 lg:flex-row lg:gap-layout--fixed-40 xl:gap-layout--40-64',
                className,
            )}
            {...otherProps}
        >
            {children}
        </Container>
    );
};
