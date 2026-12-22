import {
    AddressOutput,
    Button,
    Card,
    Dropdown,
    type IAddressName,
    IconType,
} from '@aragon/gov-ui-kit';
import type { ReactNode } from 'react';

export interface IWorkspaceAddressRowProps {
    /**
     * Avatar of the address, with its network badge.
     */
    avatar: ReactNode;
    /**
     * First line: the name of the address.
     */
    title: ReactNode;
    /**
     * Second line: the network the address is on, or "All networks".
     */
    networkName: string;
    /**
     * Address shown short after the network, with its popover. None when the title is the address already.
     */
    address?: string;
    /**
     * Network of the address, for its popover.
     */
    chainId?: number;
    /**
     * Own name of the address, such as a DAO's, with where it comes from, for its popover.
     */
    name?: IAddressName;
    /**
     * Lines below the second, such as why a name is not shown elsewhere.
     */
    children?: ReactNode;
    /**
     * The actions on the address, behind a ⋮ button: the row is then a card. Without, the row is its content alone,
     * for a caller that wraps it, such as a link.
     */
    menu?: {
        label: string;
        items: { label: string; onSelect: () => void }[];
    };
}

/**
 * An address in the workspace lists: its avatar, its name, then its network and its short address. The accounts of a
 * workspace and its address book show the same row.
 */
export const WorkspaceAddressRow: React.FC<IWorkspaceAddressRowProps> = (
    props,
) => {
    const {
        avatar,
        title,
        networkName,
        address,
        chainId,
        name,
        children,
        menu,
    } = props;

    const content = (
        <>
            {avatar}
            <div className="flex min-w-0 grow flex-col gap-y-tight--2-4">
                <span className="truncate type-title-item--compact-card text-surface-primary">
                    {title}
                </span>
                <span className="flex gap-phrase truncate type-supporting--compact-meta">
                    <span className="text-surface-primary">{networkName}</span>
                    {address != null && (
                        <span className="min-w-0 text-surface-secondary">
                            <AddressOutput
                                address={address}
                                chainId={chainId}
                                mode="address"
                                name={name}
                            />
                        </span>
                    )}
                </span>
                {children}
            </div>
        </>
    );

    if (menu == null) {
        return content;
    }

    return (
        <Card className="flex items-center gap-related p-inset-surface">
            {content}
            <Dropdown.Container
                constrainContentWidth={false}
                customTrigger={
                    <Button
                        aria-label={menu.label}
                        iconLeft={IconType.DOTS_VERTICAL}
                        size="md"
                        variant="tertiary"
                    />
                }
                size="md"
            >
                {menu.items.map((item) => (
                    <Dropdown.Item key={item.label} onSelect={item.onSelect}>
                        {item.label}
                    </Dropdown.Item>
                ))}
            </Dropdown.Container>
        </Card>
    );
};
