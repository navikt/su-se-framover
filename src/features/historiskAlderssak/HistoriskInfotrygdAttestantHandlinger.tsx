import * as RemoteData from '@devexperts/remote-data-ts';
import { Alert, Box, Button, Heading, Textarea, VStack } from '@navikt/ds-react';
import { useState } from 'react';
import { iverksettHistoriskRevurdering, underkjennHistoriskRevurdering } from '~src/api/historiskAlderssakApi';
import { useUserContext } from '~src/context/userContext';
import { useApiCall } from '~src/lib/hooks';
import { HistoriskInfotrygdRevurdering } from '~src/types/HistoriskInfotrygdRevurdering';
import HistoriskAlderssakApiErrorAlert from './HistoriskAlderssakApiErrorAlert';

interface Props {
    behandling: HistoriskInfotrygdRevurdering;
    onOppdatert: () => void;
    onIverksatt: (behandling: HistoriskInfotrygdRevurdering) => void;
    disabled: boolean;
}

const HistoriskInfotrygdAttestantHandlinger = (props: Props) => {
    const bruker = useUserContext();
    const [begrunnelse, setBegrunnelse] = useState('');
    const [begrunnelseFeil, setBegrunnelseFeil] = useState<string>();
    const [underkjennStatus, underkjenn] = useApiCall(underkjennHistoriskRevurdering);
    const [iverksettStatus, iverksett] = useApiCall(iverksettHistoriskRevurdering);
    const kallPågår = props.disabled || RemoteData.isPending(iverksettStatus) || RemoteData.isPending(underkjennStatus);
    const manglerIdent = !bruker.navIdent || !props.behandling.saksbehandler;
    const erEgenBehandling = bruker.navIdent === props.behandling.saksbehandler;
    const kanBehandle = !manglerIdent && bruker.isAttestant && !erEgenBehandling;
    const visUnderkjenning = props.behandling.status === 'TIL_ATTESTERING';
    const lesemelding = manglerIdent
        ? 'Mangler opplysninger om innlogget bruker eller behandlingens saksbehandler. Hent behandlingen på nytt.'
        : erEgenBehandling
          ? 'Du er saksbehandler på denne behandlingen. En annen attestant må behandle den.'
          : 'Du må ha attestantrollen for å behandle denne revurderingen.';

    const handleUnderkjenn = () => {
        if (!kanBehandle || !visUnderkjenning || kallPågår) return;
        const trimmetBegrunnelse = begrunnelse.trim();
        if (!trimmetBegrunnelse) {
            setBegrunnelseFeil('Skriv hvorfor behandlingen underkjennes.');
            return;
        }
        setBegrunnelseFeil(undefined);
        underkjenn({ revurderingId: props.behandling.id, begrunnelse: trimmetBegrunnelse }, props.onOppdatert);
    };

    return (
        <Box background="surface-default" borderWidth="1" borderRadius="medium" padding="5">
            <VStack gap="4" align="start">
                <Heading level="2" size="medium">
                    Attestering
                </Heading>
                {!kanBehandle ? (
                    <Alert variant={manglerIdent ? 'warning' : 'info'}>{lesemelding}</Alert>
                ) : (
                    <>
                        {visUnderkjenning && (
                            <>
                                <Textarea
                                    label="Begrunnelse for underkjenning"
                                    value={begrunnelse}
                                    onChange={(event) => setBegrunnelse(event.target.value)}
                                    error={begrunnelseFeil}
                                />
                                {RemoteData.isFailure(underkjennStatus) && (
                                    <HistoriskAlderssakApiErrorAlert error={underkjennStatus.error} />
                                )}
                            </>
                        )}
                        {RemoteData.isFailure(iverksettStatus) && (
                            <HistoriskAlderssakApiErrorAlert error={iverksettStatus.error} />
                        )}
                        <VStack gap="3" align="start">
                            <Button
                                type="button"
                                loading={RemoteData.isPending(iverksettStatus)}
                                disabled={kallPågår}
                                onClick={() => !kallPågår && iverksett(props.behandling.id, props.onIverksatt)}
                            >
                                Iverksett
                            </Button>
                            {visUnderkjenning && (
                                <Button
                                    type="button"
                                    variant="secondary"
                                    loading={RemoteData.isPending(underkjennStatus)}
                                    disabled={kallPågår}
                                    onClick={handleUnderkjenn}
                                >
                                    Underkjenn
                                </Button>
                            )}
                        </VStack>
                    </>
                )}
            </VStack>
        </Box>
    );
};

export default HistoriskInfotrygdAttestantHandlinger;
