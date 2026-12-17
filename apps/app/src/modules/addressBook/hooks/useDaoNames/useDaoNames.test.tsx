import { QueryClient } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import * as NextNavigation from 'next/navigation';
import type { ReactNode } from 'react';
import * as workspaceQueryServiceModule from '@/modules/workspace/api/workspaceQueryService';
import { daoServiceKeys, Network } from '@/shared/api/daoService';
import { generateDao, ReactQueryWrapper } from '@/shared/testUtils';
import { useDaoNames } from './useDaoNames';

describe('useDaoNames hook', () => {
    const useParamsSpy = jest.spyOn(NextNavigation, 'useParams');
    const useWorkspaceAccountsSpy = jest.spyOn(
        workspaceQueryServiceModule,
        'useWorkspaceAccounts',
    );

    const address = '0xA5733dbAc90D5656A915b26C91746Ca89c79F1c0';
    const network = Network.KATANA_MAINNET;

    beforeEach(() => {
        useParamsSpy.mockReturnValue({ network, addressOrEns: address });
        useWorkspaceAccountsSpy.mockReturnValue({
            data: undefined,
        } as ReturnType<
            typeof workspaceQueryServiceModule.useWorkspaceAccounts
        >);
    });

    afterEach(() => {
        useParamsSpy.mockReset();
        useWorkspaceAccountsSpy.mockReset();
    });

    const renderWithDao = (dao: ReturnType<typeof generateDao>) => {
        const client = new QueryClient();
        client.setQueryData(
            daoServiceKeys.dao({ urlParams: { id: dao.id } }),
            dao,
        );
        const wrapper = ({ children }: { children: ReactNode }) => (
            <ReactQueryWrapper client={client}>{children}</ReactQueryWrapper>
        );

        return renderHook(() => useDaoNames([]), { wrapper });
    };

    it('returns the name of the route DAO', () => {
        const dao = generateDao({ address, network, name: 'Katana DAO' });

        const { result } = renderWithDao(dao);

        expect(result.current).toEqual([
            { address, network, name: 'Katana DAO' },
        ]);
    });

    it('gives no name for a route DAO whose metadata has none', () => {
        const dao = generateDao({ address, network, name: null });

        const { result } = renderWithDao(dao);

        expect(result.current).toEqual([]);
    });
});
