import { render, screen } from '@testing-library/react';
import { notFound } from 'next/navigation-server';
import { Network } from '@/shared/api/daoService';
import { WorkspaceAccountType } from '../../api/workspaceService';
import { workspaceAccountInfoUtils } from '../../utils/workspaceAccountInfoUtils';
import type { WorkspaceAccountSection } from '../../utils/workspaceUtils';
import {
    type IWorkspaceSectionGuardProps,
    WorkspaceSectionGuard,
} from './workspaceSectionGuard';

jest.mock('next/navigation-server', () => ({
    notFound: jest.fn(() => {
        throw new Error('NEXT_HTTP_ERROR_FALLBACK;404');
    }),
}));

describe('<WorkspaceSectionGuard /> component', () => {
    const address = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';
    const accountId = `${Network.ETHEREUM_SEPOLIA}-${address}`;

    const notFoundMock = notFound as jest.MockedFunction<typeof notFound>;
    const resolveAccountTypeSpy = jest.spyOn(
        workspaceAccountInfoUtils,
        'resolveAccountType',
    );

    const mockAccount = (accountType: WorkspaceAccountType) =>
        resolveAccountTypeSpy.mockResolvedValue(accountType);

    afterEach(() => {
        resolveAccountTypeSpy.mockReset();
        notFoundMock.mockClear();
    });

    const createTestComponent = async (
        props?: Partial<IWorkspaceSectionGuardProps>,
    ) => {
        const completeProps: IWorkspaceSectionGuardProps = {
            accountId,
            section: 'permissions',
            children: <div data-testid="page-mock" />,
            ...props,
        };

        return await WorkspaceSectionGuard(completeProps);
    };

    it('renders the page of a DAO-only section for a DAO', async () => {
        mockAccount(WorkspaceAccountType.DAO);

        render(await createTestComponent());

        expect(screen.getByTestId('page-mock')).toBeInTheDocument();
        expect(notFoundMock).not.toHaveBeenCalled();
    });

    it.each<WorkspaceAccountSection>(['permissions', 'proposals'])(
        'renders the 404 page for a Safe on %s',
        async (section) => {
            mockAccount(WorkspaceAccountType.SAFE);

            await expect(createTestComponent({ section })).rejects.toThrow(
                'NEXT_HTTP_ERROR_FALLBACK;404',
            );
        },
    );

    it('renders the page of a section every account type has for a Safe', async () => {
        mockAccount(WorkspaceAccountType.SAFE);

        render(await createTestComponent({ section: 'members' }));

        expect(screen.getByTestId('page-mock')).toBeInTheDocument();
        expect(notFoundMock).not.toHaveBeenCalled();
    });

    it('renders a subsection page for the account type it is restricted to', async () => {
        mockAccount(WorkspaceAccountType.DAO);

        render(
            await createTestComponent({
                section: 'create',
                subsection: 'execute',
            }),
        );

        expect(screen.getByTestId('page-mock')).toBeInTheDocument();
        expect(notFoundMock).not.toHaveBeenCalled();
    });

    it('renders the 404 page for an account type the subsection is not restricted to, although it has the section', async () => {
        mockAccount(WorkspaceAccountType.SAFE);

        await expect(
            createTestComponent({ section: 'create', subsection: 'execute' }),
        ).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
    });

    it('renders the 404 page for an account the lookup does not find', async () => {
        resolveAccountTypeSpy.mockImplementation(() => notFound());

        await expect(createTestComponent()).rejects.toThrow(
            'NEXT_HTTP_ERROR_FALLBACK;404',
        );
    });

    it('looks up the account on the path', async () => {
        mockAccount(WorkspaceAccountType.DAO);

        await createTestComponent();

        expect(resolveAccountTypeSpy).toHaveBeenCalledWith(accountId);
    });
});
