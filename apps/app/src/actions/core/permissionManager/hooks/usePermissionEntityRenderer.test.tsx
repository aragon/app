import { DefinitionList } from '@aragon/gov-ui-kit';
import { render, renderHook, screen } from '@testing-library/react';
import * as smartContractService from '@/modules/governance/api/smartContractService';
import {
    ALLOW_FLAG,
    ANY_ADDR,
} from '@/modules/settings/constants/permissionSentinels';
import * as daoService from '@/shared/api/daoService';
import * as featureFlagsProvider from '@/shared/components/featureFlagsProvider';
import * as useDaoPluginsModule from '@/shared/hooks/useDaoPlugins';
import { generateDao, generateReactQueryResultError } from '@/shared/testUtils';
import { usePermissionEntityRenderer } from './usePermissionEntityRenderer';

jest.mock('@/shared/hooks/useDaoChain', () => ({
    useDaoChain: () => ({
        buildEntityUrl: () => 'https://explorer.test/address',
    }),
}));

jest.mock('./usePermissionConditionResolver', () => ({
    usePermissionConditionResolver: () => () => undefined,
}));

describe('usePermissionEntityRenderer hook', () => {
    const useDaoSpy = jest.spyOn(daoService, 'useDao');
    const useDaoPluginsSpy = jest.spyOn(useDaoPluginsModule, 'useDaoPlugins');
    const useFeatureFlagsSpy = jest.spyOn(
        featureFlagsProvider,
        'useFeatureFlags',
    );
    const useSmartContractAbiSpy = jest.spyOn(
        smartContractService,
        'useSmartContractAbi',
    );

    beforeEach(() => {
        useDaoSpy.mockReturnValue({
            data: generateDao({ id: 'test-dao' }),
        } as unknown as ReturnType<typeof daoService.useDao>);
        useDaoPluginsSpy.mockReturnValue([]);
        useFeatureFlagsSpy.mockReturnValue({
            isEnabled: () => false,
        } as unknown as ReturnType<
            typeof featureFlagsProvider.useFeatureFlags
        >);
        useSmartContractAbiSpy.mockReturnValue(
            generateReactQueryResultError({ error: new Error() }),
        );
    });

    afterEach(() => {
        useDaoSpy.mockReset();
        useDaoPluginsSpy.mockReset();
        useFeatureFlagsSpy.mockReset();
        useSmartContractAbiSpy.mockReset();
    });

    it('names a sentinel of a decoded grant by the part it plays', () => {
        const { result } = renderHook(() =>
            usePermissionEntityRenderer({ daoId: 'test-dao', chainId: 1 }),
        );
        const renderEntity = result.current;

        render(
            <DefinitionList.Container>
                {renderEntity('Who', ANY_ADDR, 'who')}
                {renderEntity('Where', ANY_ADDR, 'where')}
                {renderEntity('Condition', ALLOW_FLAG, 'condition')}
            </DefinitionList.Container>,
        );

        expect(
            screen.getByText('app.settings.permissionSentinel.anyone'),
        ).toBeInTheDocument();
        expect(
            screen.getByText('app.settings.permissionSentinel.anyContract'),
        ).toBeInTheDocument();
        expect(
            screen.getByText('app.settings.permissionSentinel.noCondition'),
        ).toBeInTheDocument();
    });

    it('links an ordinary address to the explorer, never a sentinel', () => {
        const ordinary = '0x1111111111111111111111111111111111111111';
        const { result } = renderHook(() =>
            usePermissionEntityRenderer({ daoId: 'test-dao', chainId: 1 }),
        );
        const renderEntity = result.current;

        render(
            <DefinitionList.Container>
                {renderEntity('Who', ANY_ADDR, 'who')}
                {renderEntity('Where', ordinary, 'where')}
            </DefinitionList.Container>,
        );

        // Only the ordinary address is a link.
        const links = screen.getAllByRole('link');
        expect(links).toHaveLength(1);
        expect(links[0]).toHaveAttribute(
            'href',
            'https://explorer.test/address',
        );
        expect(links[0]).toHaveTextContent('0x1111…1111');
    });
});
