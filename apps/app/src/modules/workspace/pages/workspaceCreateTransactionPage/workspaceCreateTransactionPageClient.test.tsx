import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { QueryClient } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import * as NextNavigation from 'next/navigation';
import type { ISafeCreateTransactionWizardProps } from '@/modules/safe/components/safeCreateTransactionWizard';
import * as safeCreateTransactionWizard from '@/modules/safe/components/safeCreateTransactionWizard';
import { Network } from '@/shared/api/daoService';
import { ReactQueryWrapper } from '@/shared/testUtils';
import { WorkspaceQueryServiceKey } from '../../api/workspaceQueryService';
import {
    type IWorkspaceCreateTransactionPageClientProps,
    WorkspaceCreateTransactionPageClient,
} from './workspaceCreateTransactionPageClient';

describe('<WorkspaceCreateTransactionPageClient /> component', () => {
    const useRouterSpy = jest.spyOn(NextNavigation, 'useRouter');
    const useSearchParamsSpy = jest.spyOn(NextNavigation, 'useSearchParams');
    const wizardSpy = jest.spyOn(
        safeCreateTransactionWizard,
        'SafeCreateTransactionWizard',
    );

    const safeAddress = '0x0000000000000000000000000000000000000001';
    const scope = `${Network.ETHEREUM_SEPOLIA}-${safeAddress}`;

    const pushMock = jest.fn();

    const mockSearchParams = (query: string) =>
        useSearchParamsSpy.mockReturnValue(
            new URLSearchParams(query) as unknown as ReturnType<
                typeof NextNavigation.useSearchParams
            >,
        );

    beforeEach(() => {
        useRouterSpy.mockReturnValue({
            push: pushMock,
        } as unknown as AppRouterInstance);
        mockSearchParams(`ws=demo&scope=${scope}`);
        wizardSpy.mockReturnValue(<div>safe wizard</div>);
    });

    afterEach(() => {
        useRouterSpy.mockReset();
        useSearchParamsSpy.mockReset();
        wizardSpy.mockReset();
        pushMock.mockReset();
    });

    const createTestComponent = (
        props?: Partial<IWorkspaceCreateTransactionPageClientProps>,
        queryClient = new QueryClient(),
    ) => {
        const completeProps: IWorkspaceCreateTransactionPageClientProps = {
            network: Network.ETHEREUM_SEPOLIA,
            address: safeAddress,
            ...props,
        };

        return (
            <GukModulesProvider>
                <ReactQueryWrapper client={queryClient}>
                    <WorkspaceCreateTransactionPageClient {...completeProps} />
                </ReactQueryWrapper>
            </GukModulesProvider>
        );
    };

    const lastWizardProps = () =>
        wizardSpy.mock.lastCall?.[0] as
            | ISafeCreateTransactionWizardProps
            | undefined;

    it('hands the Safe account on the path to the Safe wizard', () => {
        render(createTestComponent());

        expect(screen.getByText('safe wizard')).toBeInTheDocument();
        expect(lastWizardProps()).toEqual(
            expect.objectContaining({
                network: Network.ETHEREUM_SEPOLIA,
                safeAddress,
            }),
        );
    });

    it('refreshes the transactions and returns to the ones of the scope once the transaction is created', () => {
        const queryClient = new QueryClient();
        const invalidateQueriesSpy = jest.spyOn(
            queryClient,
            'invalidateQueries',
        );
        render(createTestComponent(undefined, queryClient));

        act(() => lastWizardProps()?.onCreated?.());

        expect(invalidateQueriesSpy).toHaveBeenCalledWith({
            queryKey: [WorkspaceQueryServiceKey.TRANSACTIONS],
        });
        expect(pushMock).toHaveBeenCalledWith(
            `/transactions?ws=demo&scope=${scope}`,
        );
    });

    it('returns to the transactions of every account when opened from "All accounts"', () => {
        mockSearchParams('ws=demo');
        render(createTestComponent());

        act(() => lastWizardProps()?.onCreated?.());

        expect(pushMock).toHaveBeenCalledWith('/transactions?ws=demo');
    });
});
