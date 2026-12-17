import classNames from 'classnames';
import type { ComponentProps } from 'react';

export interface IContainerProps extends ComponentProps<'div'> {}

export const Container: React.FC<IContainerProps> = (props) => {
    const { className, ...otherProps } = props;

    return (
        <div
            className={classNames(
                // One column below `lg`: the content stops at 800px, a reading width (padding outside), instead of running
                // to the breakpoint; from `lg` the two-column page takes the full screen width.
                'mx-auto box-content max-w-200 px-inset-page lg:box-border lg:max-w-screen-xl lg:px-inset-page--fixed-40 xl:px-inset-page',
                className,
            )}
            {...otherProps}
        />
    );
};
