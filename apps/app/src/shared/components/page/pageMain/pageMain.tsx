import {
    Button,
    Heading,
    type IButtonProps,
    IconType,
} from '@aragon/gov-ui-kit';
import classNames from 'classnames';
import type { ComponentProps } from 'react';

export interface IPageMainAction {
    /**
     * Label of the action.
     */
    label: string;
    /**
     * Variant of the action button.
     * @default primary
     */
    variant?: IButtonProps['variant'];
    /**
     * Icon displayed before the label.
     * @default IconType.PLUS
     */
    iconLeft?: IconType;
    /**
     * Callback called on action click.
     */
    onClick?: () => void;
    /**
     * Link to navigate to on action click.
     */
    href?: string;
    /**
     * Hides the action when set to true.
     */
    hidden?: boolean;
}

export interface IPageMainProps extends ComponentProps<'main'> {
    /**
     * Label of the main section of the page, to be used for pages without header.
     */
    title?: string;
    /**
     * Action displayed beside the title. The action won't be displayed if the title is not defined.
     */
    action?: IPageMainAction;
    /**
     * Group of actions displayed beside the title, in place of `action`. The group wraps under the title when the
     * header runs out of room. The actions won't be displayed if the title is not defined.
     */
    actions?: IPageMainAction[];
    /**
     * Renders a full-width page layout when set to true.
     */
    fullWidth?: boolean;
}

export const PageMain: React.FC<IPageMainProps> = (props) => {
    const {
        className,
        children,
        title,
        action,
        actions,
        fullWidth,
        ...otherProps
    } = props;

    const isActionGroup = actions != null;
    const headerActions = (actions ?? (action == null ? [] : [action])).filter(
        (headerAction) => !headerAction.hidden,
    );
    const actionButtons = headerActions.map((headerAction) => (
        <Button
            href={headerAction.href}
            iconLeft={headerAction.iconLeft ?? IconType.PLUS}
            key={headerAction.label}
            onClick={headerAction.onClick}
            size="md"
            variant={headerAction.variant ?? 'primary'}
        >
            {headerAction.label}
        </Button>
    ));

    return (
        <main
            className={classNames(
                'flex min-w-0 flex-col',
                { 'w-full': !fullWidth },
                {
                    // biome-ignore lint/plugin/noPrimitiveSpacing: page main top and bottom padding and its lg gutter: no role has them
                    'm-auto h-full max-w-[1024px] px-inset-page pt-6 pb-10 md:pb-20 lg:px-28':
                        fullWidth,
                },
                { 'gap-section-wide--fixed-48': title == null },
                { 'gap-section': title != null },
                className,
            )}
            {...otherProps}
        >
            {title && (
                <header
                    className={classNames(
                        'flex flex-row justify-between',
                        isActionGroup
                            ? 'flex-wrap items-center gap-group'
                            : 'gap-section',
                    )}
                >
                    <Heading as="h1" typeClassName="type-title-page">
                        {title}
                    </Heading>
                    {isActionGroup && actionButtons.length > 0 ? (
                        <div className="flex flex-wrap gap-related--fixed-8">
                            {actionButtons}
                        </div>
                    ) : (
                        actionButtons
                    )}
                </header>
            )}
            {children}
        </main>
    );
};
