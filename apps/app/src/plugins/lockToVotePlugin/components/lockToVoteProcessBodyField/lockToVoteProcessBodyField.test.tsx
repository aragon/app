import { DefinitionList, GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { BodyType } from '@/modules/createDao/types/enum';
import * as governanceService from '@/modules/governance/api/governanceService';
import * as daoService from '@/shared/api/daoService';
import * as useDaoChain from '@/shared/hooks/useDaoChain';
import * as useDaoPluginInfo from '@/shared/hooks/useDaoPluginInfo';
import * as useTokenTotalSupply from '@/shared/hooks/useTokenTotalSupply';
import {
    generateDao,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import { AddressBookWrapper } from '@/shared/testUtils/addressBookTestUtils';
import { DaoLockToVoteVotingMode } from '../../types';
import {
    type ILockToVoteProcessBodyFieldProps,
    LockToVoteProcessBodyField,
} from './lockToVoteProcessBodyField';

describe('<LockToVoteProcessBodyField /> component', () => {
    const tokenAddress = '0x1F01e6fe406295c9fe42189A2ef999636a04132a';

    beforeEach(() => {
        jest.spyOn(daoService, 'useDao').mockReturnValue(
            generateReactQueryResultSuccess({ data: generateDao() }),
        );
        jest.spyOn(governanceService, 'useMemberList').mockReturnValue(
            generateReactQueryResultSuccess({
                data: { pages: [{ metadata: { totalRecords: 3 } }] },
            }) as never,
        );
        jest.spyOn(useDaoChain, 'useDaoChain').mockReturnValue({
            chainId: 1,
            buildEntityUrl: ({ id }) => `https://explorer/${id}`,
        } as ReturnType<typeof useDaoChain.useDaoChain>);
        jest.spyOn(useDaoPluginInfo, 'useDaoPluginInfo').mockReturnValue([]);
        jest.spyOn(useTokenTotalSupply, 'useTokenTotalSupply').mockReturnValue(
            generateReactQueryResultSuccess({
                data: '1000000000000000000000',
            }) as never,
        );
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    const body = {
        type: BodyType.EXISTING,
        address: '0x2222222222222222222222222222222222222222',
        membership: {
            members: [],
            token: {
                address: tokenAddress,
                name: 'Governance Token',
                symbol: 'GOV',
                decimals: 18,
            },
        },
        governance: {
            votingMode: DaoLockToVoteVotingMode.STANDARD,
            supportThreshold: 50,
            minParticipation: 10,
            minDuration: 86_400,
        },
    } as unknown as ILockToVoteProcessBodyFieldProps['body'];

    it('shows the token through the address widget when read-only, its symbol as its name, unless you named it', () => {
        const { rerender } = render(
            <GukModulesProvider>
                <DefinitionList.Container>
                    <LockToVoteProcessBodyField
                        body={body}
                        daoId="dao"
                        readOnly={true}
                    />
                </DefinitionList.Container>
            </GukModulesProvider>,
        );

        expect(screen.getByRole('link', { name: /GOV/ })).toHaveAttribute(
            'href',
            `https://explorer/${tokenAddress}`,
        );
        expect(
            screen.getByText(/lockToVoteProcessBodyField\.tokenNameAndSymbol/),
        ).toBeInTheDocument();

        rerender(
            <GukModulesProvider>
                <AddressBookWrapper names={{ [tokenAddress]: 'Our token' }}>
                    <DefinitionList.Container>
                        <LockToVoteProcessBodyField
                            body={body}
                            daoId="dao"
                            readOnly={true}
                        />
                    </DefinitionList.Container>
                </AddressBookWrapper>
            </GukModulesProvider>,
        );

        expect(screen.getByText('Our token')).toBeInTheDocument();
    });
});
