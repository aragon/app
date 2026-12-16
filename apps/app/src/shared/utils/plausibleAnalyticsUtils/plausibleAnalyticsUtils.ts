import { addressUtils } from '@aragon/gov-ui-kit';
import { isHash } from 'viem';
import {
    analyticsUtils,
    type IAnalyticsPrivateProps,
} from '@/shared/utils/analyticsUtils';
import { networkUtils } from '@/shared/utils/networkUtils';

/**
 * Matches a value that contains an address or a longer hex value such as a hash: such values never go out as props.
 */
export const addressOrHashPattern = /0x[0-9a-f]{40,}/i;

/**
 * Event names of the catalog. Also the allow-list of the events store (`/api/activity`).
 */
export const plausibleAnalyticsEventNames = [
    'wizard_start',
    'wizard_submit',
    'wizard_step',
    'wizard_validation_blocked',
    'action_added',
    'action_added_batch',
    'transaction_start',
    'transaction_stage',
    'transaction_end',
    'transaction_failed',
    'getting_started_start',
    'getting_started_success',
    'workspace_create_start',
    'workspace_create_success',
    'account_add_start',
    'account_add_success',
    'todo_click',
    'safe_transaction_create_start',
    'safe_transaction_create_success',
    'safe_transaction_create_failed',
    'safe_transaction_sign_start',
    'safe_transaction_sign_success',
    'safe_transaction_sign_failed',
    'safe_transaction_execute_start',
    'safe_transaction_execute_success',
    'safe_transaction_execute_failed',
    'address_book_contact_add',
    'address_book_contact_edit',
    'address_book_contact_remove',
    'workspace_export',
    'workspace_delete',
] as const;

export type PlausibleAnalyticsEventName =
    (typeof plausibleAnalyticsEventNames)[number];

export type PlausibleAnalyticsPropValue = string | number | boolean;

export type PlausibleAnalyticsProps = Record<
    string,
    PlausibleAnalyticsPropValue | null | undefined
>;

export interface IAnalyticsTarget {
    /**
     * Network of the account acted on.
     */
    network?: string;
    /**
     * Address of the account acted on: the Safe a transaction goes through.
     */
    address?: string;
    /**
     * Hash of the Safe transaction acted on.
     */
    safeTxHash?: string;
    /**
     * Hash of the onchain transaction, once there is one.
     */
    transactionHash?: string;
    /**
     * ID of the workspace the event is about.
     */
    workspaceId?: string;
}

/**
 * Typed event catalog for the app's product analytics. This is the taxonomy layer owned by the
 * app (event names + payload shapes); the underlying transport/pipeline is `analyticsUtils`
 * (Plausible tracker + proxied endpoint). Keeping the catalog here gives compile-time safety on
 * event names and centralizes payload hygiene, so a typo can't silently mint a junk goal.
 */
class PlausibleAnalyticsUtils {
    /**
     * `props` go to every destination and must stay free of addresses and hashes;
     * `privateProps` carry those and reach the events store only.
     */
    track = (
        eventName: PlausibleAnalyticsEventName,
        props?: PlausibleAnalyticsProps,
        privateProps?: IAnalyticsPrivateProps,
    ) => {
        analyticsUtils.trackEvent(
            eventName,
            this.normalizeProps(props),
            privateProps,
        );
    };

    /**
     * Identifiers of the account and transaction an event is about, sent as private props: never as Plausible props.
     * The events store refuses an event with a malformed identifier, so an account on an unknown network or with an
     * invalid address, or a value that is not a 32-byte hash, is left out instead.
     */
    getPrivateProps = (target: IAnalyticsTarget): IAnalyticsPrivateProps => {
        const { network, address, safeTxHash, transactionHash, workspaceId } =
            target;
        const isValidAccount =
            networkUtils.isValidNetwork(network) &&
            addressUtils.isAddress(address);

        return {
            ...(isValidAccount && {
                targetNetwork: network,
                targetAddress: address,
            }),
            ...(this.isHash(safeTxHash) && { safeTxHash }),
            ...(this.isHash(transactionHash) && { transactionHash }),
            ...(workspaceId != null && { targetWorkspaceId: workspaceId }),
        };
    };

    private isHash = (value?: string): value is string =>
        value != null && isHash(value);

    // Plausible props are string-valued on the wire, so coerce numbers/booleans and drop nullish
    // entries. Values that look like an address or a hash are dropped too: props reach Plausible,
    // those belong in `privateProps`. Returns undefined when nothing remains so the tracker sends
    // a bare event.
    private normalizeProps = (props?: PlausibleAnalyticsProps) => {
        if (props == null) {
            return undefined;
        }

        const entries = Object.entries(props)
            .filter(([, value]) => value != null)
            .map(([key, value]) => [key, String(value)] as const)
            .filter(([, value]) => !addressOrHashPattern.test(value));

        return entries.length === 0 ? undefined : Object.fromEntries(entries);
    };
}

export const plausibleAnalyticsUtils = new PlausibleAnalyticsUtils();
