import { addressUtils } from '@aragon/gov-ui-kit';
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import * as daoService from '@/shared/api/daoService';
import { FeatureFlagsProvider } from '@/shared/components/featureFlagsProvider';
import type { FeatureFlagSnapshot } from '@/shared/featureFlags';
import {
    generateDao,
    generateLinkedAccount,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import * as useFilterUrlParamModule from '../useFilterUrlParam';
import { useDaoFilterUrlParam } from './useDaoFilterUrlParam';

describe('useDaoFilterUrlParam hook', () => {
    const useDaoSpy = jest.spyOn(daoService, 'useDao');
    const useFilterUrlParamSpy = jest.spyOn(
        useFilterUrlParamModule,
        'useFilterUrlParam',
    );

    const featureFlagSnapshot: FeatureFlagSnapshot[] = [
        {
            key: 'linkedAccount',
            name: 'Linked account support',
            description: '',
            enabled: true,
        },
    ];

    const wrapper = ({ children }: { children: ReactNode }) => (
        <FeatureFlagsProvider initialSnapshot={featureFlagSnapshot}>
            {children}
        </FeatureFlagsProvider>
    );

    beforeEach(() => {
        useFilterUrlParamSpy.mockReturnValue(['', jest.fn()]);
    });

    afterEach(() => {
        useDaoSpy.mockReset();
        useFilterUrlParamSpy.mockReset();
    });

    it('labels the parent DAO and its linked accounts by name', () => {
        const linkedAccount = generateLinkedAccount({
            id: 'linked-id',
            name: 'Linked DAO',
        });
        const dao = generateDao({
            name: 'Parent DAO',
            linkedAccounts: [linkedAccount],
        });
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );

        const { result } = renderHook(
            () => useDaoFilterUrlParam({ daoId: dao.id, name: 'dao' }),
            { wrapper },
        );

        expect(result.current.options?.map(({ label }) => label)).toEqual([
            '',
            'Parent DAO',
            'Linked DAO',
        ]);
    });

    it('labels a DAO or a linked account whose metadata has no name by its short address', () => {
        const linkedAddress = '0x1111111111111111111111111111111111111111';
        const parentAddress = '0x2222222222222222222222222222222222222222';
        const linkedAccount = generateLinkedAccount({
            id: 'linked-id',
            address: linkedAddress,
            name: null,
        });
        const dao = generateDao({
            address: parentAddress,
            name: null,
            linkedAccounts: [linkedAccount],
        });
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );

        const { result } = renderHook(
            () => useDaoFilterUrlParam({ daoId: dao.id, name: 'dao' }),
            { wrapper },
        );

        expect(result.current.options?.map(({ label }) => label)).toEqual([
            '',
            addressUtils.truncateAddress(parentAddress),
            addressUtils.truncateAddress(linkedAddress),
        ]);
    });
});
