export interface INavigationTodoCountProps {
    /**
     * Number of to-dos waiting on the wallet. Nothing renders at zero.
     */
    count: number;
}

/**
 * Number of to-dos waiting on the wallet, pinned to the top-right corner of the closest positioned ancestor (the
 * avatar of the sidebar account card, the wallet button of the navigation bar). Not interactive and hidden from
 * assistive technologies: the To do item of the user menu carries the same count.
 */
export const NavigationTodoCount: React.FC<INavigationTodoCountProps> = (
    props,
) => {
    const { count } = props;

    if (count <= 0) {
        return null;
    }

    return (
        <span
            aria-hidden={true}
            // biome-ignore lint/plugin/noPrimitiveTypography: count badge, no 10px role
            className="pointer-events-none absolute -top-1 -right-1 h-4 min-w-4 rounded-round bg-critical-subtle px-inset-tight--fixed-4 text-center text-[10px]/4 type-strong text-critical-default shadow-[0_0_0_2px_var(--guk-bg-surface-primary)]"
        >
            {count}
        </span>
    );
};
