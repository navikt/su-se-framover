import * as RemoteData from '@devexperts/remote-data-ts';
import { Alert, Button, Heading, Loader, Modal, Table, VStack } from '@navikt/ds-react';
import { useRef } from 'react';

import { hentHistoriskInfotrygdVedtaksoppsummering } from '~src/api/historiskAlderssakApi';
import { useApiCall } from '~src/lib/hooks';
import type {
    HistoriskInfotrygdRevurderingIOversikt,
    HistoriskInfotrygdVedtakIOversikt,
} from '~src/types/HistoriskInfotrygdRevurdering';
import { formatDate, formatDateTime } from '~src/utils/date/dateUtils';

import HistoriskAlderssakApiErrorAlert from './HistoriskAlderssakApiErrorAlert';
import HistoriskInfotrygdVedtaksoppsummering, { erVedtaksoppsummering } from './HistoriskInfotrygdVedtaksoppsummering';

type Vedtaksrad = {
    behandling: HistoriskInfotrygdRevurderingIOversikt;
    vedtak: HistoriskInfotrygdVedtakIOversikt;
};

interface Props {
    vedtak: Vedtaksrad[];
    manglerVedtaksopplysninger: boolean;
    onÅpneRevurdering: (revurderingId: string, sakId: string) => void;
}

export const erVedtakIOversikt = (verdi: unknown): verdi is HistoriskInfotrygdVedtakIOversikt =>
    typeof verdi === 'object' &&
    verdi !== null &&
    'id' in verdi &&
    typeof verdi.id === 'string' &&
    verdi.id.trim() !== '' &&
    'iverksatt' in verdi &&
    typeof verdi.iverksatt === 'string' &&
    Number.isFinite(Date.parse(verdi.iverksatt)) &&
    'type' in verdi &&
    (verdi.type === 'ENDRING' || verdi.type === 'OPPHØR');

const Vedtaksoppsummering = ({
    behandling,
    vedtak,
    onÅpneRevurdering,
}: Vedtaksrad & Pick<Props, 'onÅpneRevurdering'>) => {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const [oppsummering, hentOppsummering] = useApiCall(hentHistoriskInfotrygdVedtaksoppsummering);
    const behandlingsperiode = `${formatDate(behandling.periode.fraOgMed)}–${formatDate(behandling.periode.tilOgMed)}`;
    const svar = RemoteData.isSuccess(oppsummering) ? oppsummering.value : null;
    const gyldigSvar =
        erVedtaksoppsummering(svar) &&
        svar.id === vedtak.id &&
        svar.revurderingId === behandling.id &&
        svar.sakId === behandling.sakId;

    return (
        <>
            <Button
                type="button"
                size="small"
                variant="tertiary"
                aria-label={`Se oppsummering for historisk revurdering, ${behandlingsperiode}, iverksatt ${formatDateTime(vedtak.iverksatt)}`}
                onClick={() => {
                    dialogRef.current?.showModal();
                    hentOppsummering(vedtak.id);
                }}
            >
                Se oppsummering
            </Button>
            <Modal ref={dialogRef} header={{ heading: 'Oppsummering av historisk vedtak' }} width={800}>
                <Modal.Body>
                    <VStack gap="4">
                        {RemoteData.isPending(oppsummering) && <Loader title="Henter vedtaksoppsummering" />}
                        {RemoteData.isFailure(oppsummering) && (
                            <HistoriskAlderssakApiErrorAlert error={oppsummering.error} />
                        )}
                        {RemoteData.isSuccess(oppsummering) &&
                            (gyldigSvar ? (
                                <HistoriskInfotrygdVedtaksoppsummering oppsummering={svar} />
                            ) : (
                                <Alert variant="error">
                                    Kunne ikke vise oppsummeringen. Svaret mangler gyldige vedtaksopplysninger.
                                </Alert>
                            ))}
                        <div>
                            <Button
                                type="button"
                                variant="secondary"
                                onClick={() => onÅpneRevurdering(behandling.id, behandling.sakId)}
                            >
                                Åpne behandling
                            </Button>
                        </div>
                    </VStack>
                </Modal.Body>
            </Modal>
        </>
    );
};

const HistoriskInfotrygdVedtaksliste = ({ vedtak, manglerVedtaksopplysninger, onÅpneRevurdering }: Props) => (
    <section aria-labelledby="historiske-revurderingsvedtak-tittel">
        <VStack gap="4">
            <Heading id="historiske-revurderingsvedtak-tittel" level="2" size="medium">
                Vedtak fattet i SU-app
            </Heading>
            {manglerVedtaksopplysninger && (
                <Alert variant="warning">Oversikten mangler vedtaksopplysninger for én eller flere behandlinger.</Alert>
            )}
            {vedtak.length === 0 && !manglerVedtaksopplysninger && (
                <Alert variant="info">Ingen historiske revurderingsvedtak.</Alert>
            )}
            {vedtak.length > 0 && (
                <Table size="small">
                    <Table.Header>
                        <Table.Row>
                            <Table.HeaderCell scope="col">Vedtakstype</Table.HeaderCell>
                            <Table.HeaderCell scope="col">Periode</Table.HeaderCell>
                            <Table.HeaderCell scope="col">Iverksatt</Table.HeaderCell>
                            <Table.HeaderCell scope="col">Oppsummering</Table.HeaderCell>
                        </Table.Row>
                    </Table.Header>
                    <Table.Body>
                        {vedtak
                            .toSorted((a, b) => Date.parse(b.vedtak.iverksatt) - Date.parse(a.vedtak.iverksatt))
                            .map((rad) => (
                                <Table.Row key={rad.vedtak.id}>
                                    <Table.HeaderCell scope="row">
                                        {rad.vedtak.type === 'ENDRING' ? 'Endring' : 'Opphør'}
                                    </Table.HeaderCell>
                                    <Table.DataCell>
                                        {formatDate(rad.behandling.periode.fraOgMed)}–
                                        {formatDate(rad.behandling.periode.tilOgMed)}
                                    </Table.DataCell>
                                    <Table.DataCell>{formatDateTime(rad.vedtak.iverksatt)}</Table.DataCell>
                                    <Table.DataCell>
                                        <Vedtaksoppsummering {...rad} onÅpneRevurdering={onÅpneRevurdering} />
                                    </Table.DataCell>
                                </Table.Row>
                            ))}
                    </Table.Body>
                </Table>
            )}
        </VStack>
    </section>
);

export default HistoriskInfotrygdVedtaksliste;
