import type { ReactNode } from 'react';
import { Icon, IconType } from '../icon';
import { Link } from '../link';
import { type ITagProps, Tag } from '../tag';

export interface IBreadcrumbsLink {
    /**
     * Label to be displayed in the Breadcrumbs.
     */
    label: string;
    /**
     * Optional href to be used in the Link component for clickable navigation.
     */
    href?: string;
    /**
     * Optional avatar rendered before the label, inside the link, e.g. the avatar of the entity the link leads to.
     */
    avatar?: ReactNode;
}

export interface IBreadcrumbsProps {
    /**
     * Array of BreadcrumbsLink objects (@see IBreadcrumbsLink).
     * The array indicates depth from the current position to be displayed in the Breadcrumbs.
     * Starting at index 0 you must define the root up to the current location.
     * The final index which will render as non-active and without separator.
     */
    links: IBreadcrumbsLink[];
    /**
     * Optional tag pill to be displayed at the end of the Breadcrumbs for extra info.
     */
    tag?: ITagProps;
}

export const Breadcrumbs: React.FC<IBreadcrumbsProps> = (props) => {
    const { links, tag, ...otherProps } = props;

    const currentPage = links.at(-1);
    const pathLinks = links.slice(0, -1);

    return (
        <nav aria-label="breadcrumbs" className="flex min-w-0 items-center gap-x-tight--fixed-8" {...otherProps}>
            <ol className="flex min-w-0 items-center gap-x-tight--fixed-2">
                {pathLinks.map((link) => (
                    // min-w-0 lets a link shrink and truncate: without it, a long trail collapses the current page.
                    <li className="flex min-w-0 items-center gap-x-tight whitespace-nowrap" key={link.href}>
                        <Link href={link.href}>
                            {link.avatar == null ? (
                                link.label
                            ) : (
                                <span className="flex min-w-0 items-center gap-x-tight--fixed-8">
                                    <span className="flex shrink-0">{link.avatar}</span>
                                    <span className="truncate">{link.label}</span>
                                </span>
                            )}
                        </Link>
                        {/* biome-ignore lint/plugin/noPrimitiveColors: no icon role for a decorative separator at neutral-200 */}
                        <Icon className="text-neutral-200" icon={IconType.SLASH} responsiveSize={{ md: 'lg' }} />
                    </li>
                ))}
                <li aria-current="page" className="truncate type-control--stepped-nav text-surface-secondary">
                    {currentPage?.label}
                </li>
            </ol>
            {tag && <Tag {...tag} />}
        </nav>
    );
};
