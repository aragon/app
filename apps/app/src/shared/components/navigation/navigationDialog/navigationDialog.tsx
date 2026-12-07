import { Dialog, type IDialogRootProps } from '@aragon/gov-ui-kit';
import { type INavigationLink, NavigationLinks } from '../navigationLinks';

export interface INavigationDialogProps extends IDialogRootProps {
    /**
     * Links of the application.
     */
    links: INavigationLink[];
}

export const NavigationDialog: React.FC<INavigationDialogProps> = (props) => {
    const { links, children, onOpenChange, ...otherProps } = props;

    const handleLinksClick = () => onOpenChange?.(false);

    return (
        <Dialog.Root onOpenChange={onOpenChange} {...otherProps}>
            <Dialog.Content
                className="flex flex-col gap-nav-group pt-inset-nav-bar--fixed-32 pb-inset-nav-bar--fixed-16"
                noInset={true}
            >
                {children}
                <NavigationLinks
                    className="px-inset-nav-bar--fixed-16"
                    links={links}
                    onClick={handleLinksClick}
                    variant="column"
                />
            </Dialog.Content>
        </Dialog.Root>
    );
};
