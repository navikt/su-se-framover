import { EnvelopeClosedIcon } from '@navikt/aksel-icons';
import { Alert, Button, Heading, Link, Modal, Table, VStack } from '@navikt/ds-react';
import { useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';

import * as Routes from '~src/lib/routes';
import { VisDokumenter } from '~src/pages/saksbehandling/dokumenter/DokumenterPage';
import { DokumentIdType } from '~src/types/dokument/Dokument';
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
    driftsFødselsnummer?: string;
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

const Oppsummeringslenke = ({
    behandling,
    vedtak,
    driftsFødselsnummer,
}: Vedtaksrad & Pick<Props, 'driftsFødselsnummer'>) => {
    const behandlingsperiode = `${formatDate(behandling.periode.fraOgMed)}–${formatDate(behandling.periode.tilOgMed)}`;
    const rute = driftsFødselsnummer ? Routes.historiskInfotrygdVedtakDrift : Routes.historiskInfotrygdVedtak;

    return (
        <Link
            as={RouterLink}
            to={rute.createURL({ sakId: behandling.sakId, vedtakId: vedtak.id })}
            state={driftsFødselsnummer ? { fnr: driftsFødselsnummer } : undefined}
            aria-label={`Se oppsummering for historisk revurdering, ${behandlingsperiode}, iverksatt ${formatDateTime(vedtak.iverksatt)}`}
        >
            Se oppsummering
        </Link>
    );
};

const Vedtaksbrevknapp = ({ behandling }: Pick<Vedtaksrad, 'behandling'>) => {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const [visBrev, setVisBrev] = useState(false);

    return (
        <>
            <Button
                type="button"
                size="small"
                variant="secondary"
                icon={<EnvelopeClosedIcon aria-hidden />}
                aria-label={`Se vedtaksbrev for perioden ${formatDate(behandling.periode.fraOgMed)} til ${formatDate(behandling.periode.tilOgMed)}`}
                onClick={() => {
                    setVisBrev(true);
                    dialogRef.current?.showModal();
                }}
            />
            <Modal ref={dialogRef} header={{ heading: 'Vedtaksbrev' }} onClose={() => setVisBrev(false)}>
                <Modal.Body>
                    {visBrev && (
                        <VisDokumenter
                            id={behandling.id}
                            idType={DokumentIdType.HistoriskInfotrygdRevurdering}
                            lesemodus
                            kunVedtaksbrev
                            visVedtaksbrevknapp
                            ingenBrevTekst="Fant ikke vedtaksbrev for behandlingen."
                        />
                    )}
                </Modal.Body>
            </Modal>
        </>
    );
};

const HistoriskInfotrygdVedtaksliste = ({ vedtak, manglerVedtaksopplysninger, driftsFødselsnummer }: Props) => (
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
                            <Table.HeaderCell scope="col">Brev</Table.HeaderCell>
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
                                        <Oppsummeringslenke {...rad} driftsFødselsnummer={driftsFødselsnummer} />
                                    </Table.DataCell>
                                    <Table.DataCell>
                                        <Vedtaksbrevknapp behandling={rad.behandling} />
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
