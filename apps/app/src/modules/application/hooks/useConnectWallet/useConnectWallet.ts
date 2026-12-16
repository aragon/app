import { modal } from '@reown/appkit/react';
import { useParams } from 'next/navigation';
import { useCallback } from 'react';
import type { Network } from '@/shared/api/daoService';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';

export interface IUseConnectWalletParams {
    /**
     * Callback called once when the wallet connects.
     */
    onSuccess?: () => void;
    /**
     * Callback called when the wallet modal closes and no wallet is connected.
     */
    onError?: () => void;
}

export interface IConnectWalletRequest extends IUseConnectWalletParams {
    /**
     * Set once the wallet modal has been seen open for this request: only then does its closing end the request.
     */
    isModalOpened: boolean;
    /**
     * The opening of the wallet modal by this request, pending while the modal loads. Not set when the modal was
     * already open.
     */
    modalOpening?: Promise<unknown>;
}

let pendingRequest: IConnectWalletRequest | undefined;

/**
 * The connect request waiting for its outcome, settled by `ConnectWalletWatcher`. It lives outside the caller, so
 * the callbacks still run when the caller unmounts while the wallet modal is open. A new request replaces the
 * pending one, so one connection never settles two requests.
 */
export const connectWalletRequest = {
    start: (params?: IUseConnectWalletParams): IConnectWalletRequest => {
        pendingRequest = { ...params, isModalOpened: false };

        return pendingRequest;
    },
    get: () => pendingRequest,
    clear: () => {
        pendingRequest = undefined;
    },
};

/**
 * Opens the AppKit wallet modal on its Connect view. On a DAO route (`/dao/[network]/...`) the modal is pinned to
 * the DAO's network first, so the wallet does not ask for permission on whatever chain AppKit last persisted.
 */
export const useConnectWallet = () => {
    const { close } = useDialogContext();
    const { network } = useParams<{ network?: Network }>();

    const connect = useCallback(
        (params?: IUseConnectWalletParams) => {
            const request = connectWalletRequest.start(params);

            // A modal already open keeps its view: reopening it would reset a connection in progress.
            if (modal == null || modal.isOpen()) {
                return;
            }

            // AppKit cannot be used over an Aragon dialog: the dialog's focus trap and outside-click dismissal
            // catch the events of the modal.
            close();

            const daoNetwork =
                network != null ? networkDefinitions[network] : undefined;

            if (daoNetwork != null) {
                void modal.switchNetwork(daoNetwork);
            }

            // Forces the Connect view: AppKit may otherwise restore another view when its state is out of sync
            // with the wagmi store.
            request.modalOpening = modal.open({ view: 'Connect' });
        },
        [close, network],
    );

    return { connect };
};
