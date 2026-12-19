'use client';

import classNames from 'classnames';
import { type ComponentProps, type ReactNode, useEffect, useRef } from 'react';
import { Container } from '@/shared/components/container';

export interface INavigationContainerProps extends ComponentProps<'nav'> {
    /**
     * Classes for the navigation container.
     */
    containerClasses?: string;
    /**
     * Content pinned to the trailing edge of the bar, outside the centered container (e.g. the
     * support chat trigger sitting next to the chat panel).
     */
    trailing?: ReactNode;
}

/**
 * Name of the CSS variable holding the height of the top bar, for elements that stick beneath it.
 */
const topBarHeightVariable = '--app-top-bar-height';

export const NavigationContainer: React.FC<INavigationContainerProps> = (
    props,
) => {
    const { className, containerClasses, children, trailing, ...otherProps } =
        props;

    const navRef = useRef<HTMLElement>(null);

    // The bar's height follows its content, the theme's type and spacing, and the window width, so it is measured
    // rather than written down: elements that stick beneath the bar read it from the root.
    useEffect(() => {
        const nav = navRef.current;

        if (nav == null || typeof ResizeObserver === 'undefined') {
            return;
        }

        const { style } = document.documentElement;
        const observer = new ResizeObserver(() =>
            style.setProperty(topBarHeightVariable, `${nav.offsetHeight}px`),
        );
        observer.observe(nav);

        return () => {
            observer.disconnect();
            style.removeProperty(topBarHeightVariable);
        };
    }, []);

    return (
        <nav
            className={classNames(
                'sticky top-0 z-10 flex w-full border-b border-surface-secondary bg-surface-primary',
                className,
            )}
            ref={navRef}
            {...otherProps}
        >
            <Container className={classNames('w-full grow', containerClasses)}>
                {children}
            </Container>
            {trailing}
        </nav>
    );
};
