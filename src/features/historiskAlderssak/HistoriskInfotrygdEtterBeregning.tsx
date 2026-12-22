import * as RemoteData from '@devexperts/remote-data-ts';
import { Fieldset, VStack } from '@navikt/ds-react';
import { ApiResult } from '~src/lib/hooks';
import { HistoriskInfotrygdRevurdering } from '~src/types/HistoriskInfotrygdRevurdering';
import HistoriskInfotrygdAttestantHandlinger from './HistoriskInfotrygdAttestantHandlinger';
import HistoriskInfotrygdForhåndsvarsel from './HistoriskInfotrygdForhåndsvarsel';
import HistoriskInfotrygdSaksbehandlerAttestering from './HistoriskInfotrygdSaksbehandlerAttestering';
import HistoriskInfotrygdSimulering from './HistoriskInfotrygdSimulering';
import HistoriskInfotrygdVedtaksbrev from './HistoriskInfotrygdVedtaksbrev';

interface Props {
    behandling: HistoriskInfotrygdRevurdering;
    onOppdatert: () => void;
    onIverksatt: (behandling: HistoriskInfotrygdRevurdering) => void;
    simuleringsstatus: ApiResult<HistoriskInfotrygdRevurdering>;
    onSimuler: (revurderingId: string) => void;
    disabled: boolean;
}

const HistoriskInfotrygdEtterBeregning = (props: Props) => {
    const erRedigerbar = ['BEREGNET', 'SIMULERT', 'UNDERKJENT'].includes(props.behandling.status);
    const visAttestantHandlinger = ['TIL_ATTESTERING', 'ATTESTERT'].includes(props.behandling.status);
    if (!erRedigerbar && !visAttestantHandlinger && props.behandling.status !== 'IVERKSATT') return null;

    const harSimulering = (props.behandling.simulering?.resultat.perioder.length ?? 0) > 0;
    const harGyldigSimulering = harSimulering && props.behandling.status !== 'BEREGNET';
    const kallPågår = props.disabled || RemoteData.isPending(props.simuleringsstatus);
    const behandlingsProps = { behandling: props.behandling, onOppdatert: props.onOppdatert };

    return (
        <VStack gap="6">
            {erRedigerbar && (
                <Fieldset legend="Forhåndsvarsel" hideLegend disabled={kallPågår}>
                    <HistoriskInfotrygdForhåndsvarsel {...behandlingsProps} />
                </Fieldset>
            )}
            <HistoriskInfotrygdSimulering
                key={props.behandling.id}
                behandling={props.behandling}
                status={props.simuleringsstatus}
                onSimuler={props.onSimuler}
                disabled={props.disabled}
            />
            {visAttestantHandlinger && (
                <HistoriskInfotrygdAttestantHandlinger
                    {...behandlingsProps}
                    onIverksatt={props.onIverksatt}
                    disabled={kallPågår}
                />
            )}
            {erRedigerbar && harGyldigSimulering && (
                <Fieldset legend="Vedtaksbrev og attestering" hideLegend disabled={kallPågår}>
                    <VStack gap="6">
                        <HistoriskInfotrygdVedtaksbrev {...behandlingsProps} />
                        <HistoriskInfotrygdSaksbehandlerAttestering {...behandlingsProps} />
                    </VStack>
                </Fieldset>
            )}
        </VStack>
    );
};

export default HistoriskInfotrygdEtterBeregning;
