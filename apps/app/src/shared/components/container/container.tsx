import classNames from 'classnames';
import type { ComponentProps } from 'react';

export interface IContainerProps extends ComponentProps<'div'> {}

export const Container: React.FC<IContainerProps> = (props) => {
    const { className, ...otherProps } = props;

    return (
        <div
            className={classNames(
                'mx-auto max-w-screen-xl px-inset-page lg:px-inset-page--fixed-40 xl:px-inset-page',
                className,
            )}
            {...otherProps}
        />
    );
};
