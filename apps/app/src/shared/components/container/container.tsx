import classNames from 'classnames';
import type { ComponentProps } from 'react';

export interface IContainerProps extends ComponentProps<'div'> {}

export const Container: React.FC<IContainerProps> = (props) => {
    const { className, ...otherProps } = props;

    return (
        <div
            className={classNames(
                // One column below `lg`: the content stops at 800px, a reading width (padding outside), instead of running
                // to the breakpoint; from `lg` the two-column page takes the full screen width. The limit counts the
                // padding in, so a container that is also `w-full` stays inside the window.
                'mx-auto max-w-[calc(50rem+2*var(--guk-space-x-inset-page))] px-inset-page md:max-w-[calc(50rem+2*var(--guk-space-md-x-inset-page))] lg:max-w-screen-xl lg:px-inset-page--fixed-40 xl:px-inset-page',
                className,
            )}
            {...otherProps}
        />
    );
};
