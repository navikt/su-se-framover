import { Alert, BodyShort, Button, Heading, Modal, Table, VStack } from '@navikt/ds-react';
import { useRef } from 'react';

import LinkAsButton from '~src/components/linkAsButton/LinkAsButton';
import * as Routes from '~src/lib/routes';
import type {
    HistoriskInfotrygdRevurderingIOversikt,
    HistoriskInfotrygdVedtakIOversikt,
} from '~src/types/HistoriskInfotrygdRevurdering';
import { formatDate, formatDateTime } from '~src/utils/date/dateUtils';

type Vedtaksrad = {
    behandling: HistoriskInfotrygdRevurderingIOversikt;
    vedtak: HistoriskInfotrygdVedtakIOversikt;
};

interface Props {
    vedtak: Vedtaksrad[];
    manglerVedtaksopplysninger: boolean;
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

const Vedtaksoppsummering = ({ behandling, vedtak }: Vedtaksrad) => {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const behandlingsperiode = `${formatDate(behandling.periode.fraOgMed)}–${formatDate(behandling.periode.tilOgMed)}`;

    return (
        <>
            <Button
                type="button"
                size="small"
                variant="tertiary"
                aria-label={`Se oppsummering for historisk revurdering, ${behandlingsperiode}, iverksatt ${formatDateTime(vedtak.iverksatt)}`}
                onClick={() => dialogRef.current?.showModal()}
            >
                Se oppsummering
            </Button>
            <Modal ref={dialogRef} header={{ heading: 'Historisk revurdering' }}>
                <Modal.Body>
                    <VStack gap="4">
                        <BodyShort>Periode: {behandlingsperiode}</BodyShort>
                        <BodyShort>Vedtakstype: {vedtak.type === 'ENDRING' ? 'Endring' : 'Opphør'}</BodyShort>
                        <div>
                            <LinkAsButton
                                variant="secondary"
                                href={Routes.historiskInfotrygdRevurdering.createURL({
                                    revurderingId: behandling.id,
                                    sakId: behandling.sakId,
                                })}
                            >
                                Åpne behandling
                            </LinkAsButton>
                        </div>
                    </VStack>
                </Modal.Body>
            </Modal>
        </>
    );
};

const HistoriskInfotrygdVedtaksliste = ({ vedtak, manglerVedtaksopplysninger }: Props) => (
    <section aria-labelledby="historiske-revurderingsvedtak-tittel">
        <VStack gap="4">
            <Heading id="historiske-revurderingsvedtak-tittel" level="2" size="medium">
                Vedtak
            </Heading>
            {manglerVedtaksopplysninger && (
                <Alert variant="warning">Oversikten mangler vedtaksopplysninger for én eller flere behandlinger.</Alert>
            )}
            {vedtak.length === 0 && !manglerVedtaksopplysninger && (
                <Alert variant="info">Ingen historiske revurderingsvedtak på saken.</Alert>
            )}
            {vedtak.length > 0 && (
                <Table size="small">
                    <Table.Header>
                        <Table.Row>
                            <Table.HeaderCell scope="col">Type</Table.HeaderCell>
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
                                    <Table.HeaderCell scope="row">Historisk revurdering</Table.HeaderCell>
                                    <Table.DataCell>
                                        {formatDate(rad.behandling.periode.fraOgMed)}–
                                        {formatDate(rad.behandling.periode.tilOgMed)}
                                    </Table.DataCell>
                                    <Table.DataCell>{formatDateTime(rad.vedtak.iverksatt)}</Table.DataCell>
                                    <Table.DataCell>
                                        <Vedtaksoppsummering {...rad} />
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
