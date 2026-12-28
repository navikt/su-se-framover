import * as RemoteData from '@devexperts/remote-data-ts';
import { Alert, BodyShort, Button, ExpansionCard, VStack } from '@navikt/ds-react';

import { ApiResult } from '~src/lib/hooks';
import { HistoriskInfotrygdRevurdering } from '~src/types/HistoriskInfotrygdRevurdering';
import { formatDate } from '~src/utils/date/dateUtils';

import HistoriskAlderssakApiErrorAlert from './HistoriskAlderssakApiErrorAlert';
import HistoriskInfotrygdSimuleringsresultat from './HistoriskInfotrygdSimuleringsresultat';

type Props = {
    behandling: HistoriskInfotrygdRevurdering;
} & (
    | { lesemodus: true; status?: never; onSimuler?: never; disabled?: never }
    | {
          lesemodus?: false;
          status: ApiResult<HistoriskInfotrygdRevurdering>;
          onSimuler: (revurderingId: string) => void;
          disabled: boolean;
      }
);

const HistoriskInfotrygdSimulering = ({
    behandling,
    status = RemoteData.initial,
    onSimuler,
    disabled,
    lesemodus,
}: Props) => {
    const kanSimulere = !lesemodus && ['BEREGNET', 'SIMULERT', 'UNDERKJENT'].includes(behandling.status);
    const venterPåSvar = RemoteData.isPending(status);
    const utilgjengelig = disabled || venterPåSvar;
    const statusTekst = venterPåSvar
        ? 'Simulerer beregningen'
        : RemoteData.isFailure(status)
          ? 'Siste simuleringsforsøk feilet'
          : behandling.simulering
            ? 'Simuleringsresultat lagret'
            : 'Beregningen er ikke simulert';

    return (
        <ExpansionCard aria-label="Simulering" defaultOpen>
            <ExpansionCard.Header>
                <ExpansionCard.Title as="h2">Simulering</ExpansionCard.Title>
                <ExpansionCard.Description>{statusTekst}</ExpansionCard.Description>
            </ExpansionCard.Header>
            <ExpansionCard.Content>
                <VStack gap="5">
                    <div>
                        <BodyShort>
                            {lesemodus
                                ? 'Simuleringen er ikke en bekreftelse på utbetaling.'
                                : 'Simuleringen bruker den siste lagrede beregningen. Den sender ingen utbetaling.'}
                        </BodyShort>
                        <BodyShort>
                            Periode: {formatDate(behandling.periode.fraOgMed)}–{formatDate(behandling.periode.tilOgMed)}
                            .
                        </BodyShort>
                    </div>
                    {kanSimulere && onSimuler && (
                        <div>
                            <Button
                                type="button"
                                loading={venterPåSvar}
                                disabled={utilgjengelig}
                                onClick={() => !utilgjengelig && onSimuler(behandling.id)}
                            >
                                {behandling.simulering ? 'Simuler på nytt' : 'Simuler'}
                            </Button>
                        </div>
                    )}
                    {RemoteData.isInitial(status) && behandling.simulering === null && (
                        <BodyShort>
                            {lesemodus
                                ? 'Behandlingen har ingen lagret simulering.'
                                : 'Simuler beregningen før du går videre til vedtaksbrev og attestering.'}
                        </BodyShort>
                    )}
                    {venterPåSvar && <BodyShort role="status">Simulerer beregningen.</BodyShort>}
                    {RemoteData.isFailure(status) && <HistoriskAlderssakApiErrorAlert error={status.error} />}
                    {RemoteData.isSuccess(status) && behandling.simulering === null && (
                        <Alert variant="error">
                            Svaret mangler simuleringsresultat. Hent behandlingen på nytt før du fortsetter.
                        </Alert>
                    )}
                    {behandling.simulering && (
                        <HistoriskInfotrygdSimuleringsresultat
                            simulering={behandling.simulering}
                            revurderingsperiode={behandling.periode}
                            lesemodus={lesemodus}
                        />
                    )}
                </VStack>
            </ExpansionCard.Content>
        </ExpansionCard>
    );
};

export default HistoriskInfotrygdSimulering;
