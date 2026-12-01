import type { Meta, StoryObj } from '@storybook/react-vite';
import { Avatar } from '../avatars';
import { Breadcrumbs } from './breadcrumbs';

const meta: Meta<typeof Breadcrumbs> = {
    title: 'Core/Breadcrumbs',
    component: Breadcrumbs,
    parameters: {
        design: {
            type: 'figma',
            url: 'https://www.figma.com/file/ISSDryshtEpB7SUSdNqAcw/branch/P0GeJKqILL7UXvaqu5Jj7V/Governance-UI-Kit?type=design&node-id=15704%3A53630&mode=design&t=wK3Bn7hqwwBM55IZ-1',
        },
    },
};

type Story = StoryObj<typeof Breadcrumbs>;

/**
 * Default usage example of the Breadcrumb component.
 */
export const Default: Story = {
    args: {
        links: [{ label: 'Root', href: '/' }],
    },
};

/**
 * Usage example of the Breadcrumb component with multiple links.
 */
export const MultipleLinks: Story = {
    args: {
        links: [
            { label: 'Root', href: '/' },
            { label: 'Page', href: '/page' },
            { label: 'Subpage', href: '/page/subpage' },
            { label: 'Current page', href: '/page/subpage/current' },
        ],
        tag: { label: 'Tag', variant: 'info' },
    },
};

/**
 * Usage example of the Breadcrumb component with an avatar before the label of a link.
 */
export const WithAvatar: Story = {
    args: {
        links: [
            {
                label: 'Aragon X Treasury',
                href: '/account',
                avatar: (
                    <Avatar
                        fallback={
                            <span className="flex size-full items-center justify-center bg-accent-solid text-accent-inverse">
                                AX
                            </span>
                        }
                        size="sm"
                    />
                ),
            },
            { label: 'Proposals', href: '/proposals' },
            { label: 'MULTISIG-69' },
        ],
        tag: { label: 'Active', variant: 'info' },
    },
};

/**
 *
 */
export const LongLinks: Story = {
    args: {
        links: [
            { label: 'Page', href: '/page' },
            { label: 'Landing page', href: '/landing' },
            {
                label: '57315882981128814746779425043803154429950896059301423809907842839317903353083978465312',
                href: '/landing/long',
            },
        ],
        tag: { label: 'Long', variant: 'warning' },
    },
};

export default meta;
