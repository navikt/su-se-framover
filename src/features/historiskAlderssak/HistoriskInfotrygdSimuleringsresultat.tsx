import {
    Accordion,
    Alert,
    BodyShort,
    Button,
    ExpansionCard,
    Heading,
    Label,
    Modal,
    Table,
    VStack,
} from '@navikt/ds-react';
import { useRef } from 'react';

import type {
    HistoriskInfotrygdBeregnetMånedsbeløp,
    HistoriskInfotrygdSimulering,
} from '~src/types/HistoriskInfotrygdRevurdering';
import { Periode } from '~src/types/Periode';
import { formatDate, formatDateTime, formatMonthYear, parseNonNullableIsoDateOnly } from '~src/utils/date/dateUtils';
import { formatCurrency } from '~src/utils/format/formatUtils';

import styles from './HistoriskAlderssakVisning.module.less';

interface Props {
    simulering: HistoriskInfotrygdSimulering;
    revurderingsperiode: Periode<string>;
}

const HistoriskInfotrygdSimuleringsresultat = ({ simulering, revurderingsperiode }: Props) => {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const harPosteringer = simulering.resultat.perioder.length > 0;

    return (
        <VStack gap="4">
            <div>
                <Heading level="3" size="small" spacing>
                    Sist lagrede simuleringsresultat
                </Heading>
                <BodyShort>Simulert {formatDateTime(simulering.simulert)}.</BodyShort>
                <BodyShort>
                    Simuleringsperiode: {formatDate(simulering.simuleringsperiode.fraOgMed)}–
                    {formatDate(simulering.simuleringsperiode.tilOgMed)}.
                </BodyShort>
            </div>
            {simulering.infomelding?.trim() && <Alert variant="info">{simulering.infomelding}</Alert>}
            {!harPosteringer && (
                <Alert variant="error">Simuleringsresultatet mangler perioder. Hent behandlingen på nytt.</Alert>
            )}
            <div>
                <Button type="button" variant="tertiary" onClick={() => dialogRef.current?.showModal()}>
                    Se simulering
                </Button>
            </div>
            <Modal ref={dialogRef} header={{ heading: 'Simulering' }} width={1000}>
                <Modal.Body>
                    <VStack gap="6">
                        <BeregnedeMånedsbeløp måneder={simulering.beregnedeMånedsbeløp} />
                        {harPosteringer && (
                            <Accordion>
                                <Accordion.Item>
                                    <Accordion.Header>Vis tekniske posteringer</Accordion.Header>
                                    <Accordion.Content>
                                        <Simuleringsdetaljer
                                            simulering={simulering}
                                            revurderingsperiode={revurderingsperiode}
                                        />
                                    </Accordion.Content>
                                </Accordion.Item>
                            </Accordion>
                        )}
                    </VStack>
                </Modal.Body>
            </Modal>
        </VStack>
    );
};

const erBeregnetMånedsbeløp = (verdi: unknown): verdi is HistoriskInfotrygdBeregnetMånedsbeløp =>
    typeof verdi === 'object' &&
    verdi !== null &&
    'måned' in verdi &&
    typeof verdi.måned === 'string' &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(verdi.måned) &&
    'gammeltBeløp' in verdi &&
    Number.isFinite(verdi.gammeltBeløp) &&
    'nyttBeløp' in verdi &&
    Number.isFinite(verdi.nyttBeløp) &&
    'differanse' in verdi &&
    Number.isFinite(verdi.differanse);

const BeregnedeMånedsbeløp = ({ måneder }: { måneder: unknown }) => {
    if (!Array.isArray(måneder) || måneder.length === 0 || !måneder.every(erBeregnetMånedsbeløp)) {
        return (
            <Alert variant="error">Simuleringsresultatet mangler gyldige månedsbeløp. Hent behandlingen på nytt.</Alert>
        );
    }

    return (
        <div>
            <Table size="small" className={styles.simuleringstabell}>
                <caption>Beregningen som ble simulert. Beløp før skatt.</caption>
                <Table.Header>
                    <Table.Row>
                        <Table.HeaderCell scope="col">Måned</Table.HeaderCell>
                        <Table.HeaderCell scope="col" align="right">
                            Tidligere beløp
                        </Table.HeaderCell>
                        <Table.HeaderCell scope="col" align="right">
                            Ny beregnet ytelse
                        </Table.HeaderCell>
                        <Table.HeaderCell scope="col" align="right">
                            Differanse
                        </Table.HeaderCell>
                        <Table.HeaderCell scope="col">Beregnet resultat</Table.HeaderCell>
                    </Table.Row>
                </Table.Header>
                <Table.Body>
                    {måneder.map(({ måned, gammeltBeløp, nyttBeløp, differanse }) => (
                        <Table.Row key={måned}>
                            <Table.HeaderCell scope="row">
                                {formatMonthYear(parseNonNullableIsoDateOnly(`${måned}-01`))}
                            </Table.HeaderCell>
                            <Table.DataCell align="right">{formatCurrency(gammeltBeløp)}</Table.DataCell>
                            <Table.DataCell align="right">{formatCurrency(nyttBeløp)}</Table.DataCell>
                            <Table.DataCell align="right">{formatCurrency(differanse)}</Table.DataCell>
                            <Table.DataCell>
                                {differanse > 0
                                    ? `Etterbetaling: ${formatCurrency(differanse)}`
                                    : differanse < 0
                                      ? `Feilutbetaling: ${formatCurrency(-differanse)}`
                                      : 'Ingen endring'}
                            </Table.DataCell>
                        </Table.Row>
                    ))}
                </Table.Body>
            </Table>
        </div>
    );
};

const Simuleringsdetaljer = ({ simulering, revurderingsperiode }: Props) => (
    <VStack gap="4">
        {simulering.resultat.perioder.map((periode, periodeIndex) => {
            const omfatterAndreMåneder =
                periode.fraOgMed < revurderingsperiode.fraOgMed || periode.tilOgMed > revurderingsperiode.tilOgMed;
            const periodetekst = `${formatDate(periode.fraOgMed)}–${formatDate(periode.tilOgMed)}`;

            return (
                <ExpansionCard
                    key={`${periode.fraOgMed}-${periode.tilOgMed}-${periodeIndex}`}
                    aria-label={`Simuleringsresultat for ${periodetekst}`}
                >
                    <ExpansionCard.Header>
                        <ExpansionCard.Title as="h2" size="small">
                            {periodetekst}
                        </ExpansionCard.Title>
                        {omfatterAndreMåneder && (
                            <ExpansionCard.Description>
                                Omfatter tid utenfor revurderingsperioden.
                            </ExpansionCard.Description>
                        )}
                    </ExpansionCard.Header>
                    <ExpansionCard.Content>
                        <VStack gap="6">
                            {periode.utbetalinger.length === 0 && (
                                <BodyShort>Ingen utbetalingsdetaljer er returnert for denne perioden.</BodyShort>
                            )}
                            {periode.utbetalinger.map((utbetaling, utbetalingIndex) => (
                                <section key={`${utbetaling.oppdragsId}-${utbetaling.stoppnivåId}-${utbetalingIndex}`}>
                                    <Heading level="3" size="xsmall" spacing>
                                        Fagområde {utbetaling.fagområde}
                                    </Heading>
                                    <dl className={styles.detaljer}>
                                        <div>
                                            <Label as="dt" size="small">
                                                Oppdragsreferanse fra fagsystemet (fagsystemId)
                                            </Label>
                                            <BodyShort as="dd">{utbetaling.fagsystemId}</BodyShort>
                                        </div>
                                        <div>
                                            <Label as="dt" size="small">
                                                Oppdragets ID
                                            </Label>
                                            <BodyShort as="dd">{utbetaling.oppdragsId}</BodyShort>
                                        </div>
                                        <div>
                                            <Label as="dt" size="small">
                                                Forfall
                                            </Label>
                                            <BodyShort as="dd">{formatDate(utbetaling.forfall)}</BodyShort>
                                        </div>
                                        <div>
                                            <Label as="dt" size="small">
                                                Feilkonto
                                            </Label>
                                            <BodyShort as="dd">{utbetaling.feilkonto ? 'Ja' : 'Nei'}</BodyShort>
                                        </div>
                                    </dl>
                                    {utbetaling.detaljer.length === 0 ? (
                                        <BodyShort>Ingen posteringer er returnert for dette oppdraget.</BodyShort>
                                    ) : (
                                        <Table size="small" className={styles.simuleringstabell}>
                                            <caption>Posteringer i simuleringsresponsen</caption>
                                            <Table.Header>
                                                <Table.Row>
                                                    <Table.HeaderCell scope="col">
                                                        Periode og postering
                                                    </Table.HeaderCell>
                                                    <Table.HeaderCell scope="col" align="right">
                                                        Beløp
                                                    </Table.HeaderCell>
                                                    <Table.HeaderCell scope="col">Tilbakeføring</Table.HeaderCell>
                                                </Table.Row>
                                            </Table.Header>
                                            <Table.Body>
                                                {utbetaling.detaljer.map((detalj, detaljIndex) => (
                                                    <Table.Row key={`${detalj.linjeId}-${detaljIndex}`}>
                                                        <Table.HeaderCell scope="row">
                                                            {formatDate(detalj.faktiskFraOgMed)}–
                                                            {formatDate(detalj.faktiskTilOgMed)}
                                                            <BodyShort size="small">
                                                                Klassekode: {detalj.klassekode}.{' '}
                                                                {detalj.klassekodeBeskrivelse}
                                                            </BodyShort>
                                                            <BodyShort size="small">
                                                                Klassetype: {detalj.klasseType}.{' '}
                                                                {detalj.klasseTypeBeskrivelse}
                                                            </BodyShort>
                                                            <BodyShort size="small">Konto: {detalj.konto}</BodyShort>
                                                        </Table.HeaderCell>
                                                        <Table.DataCell align="right">
                                                            {formatCurrency(detalj.beløp)}
                                                        </Table.DataCell>
                                                        <Table.DataCell>
                                                            {detalj.tilbakeføring ? 'Ja' : 'Nei'}
                                                        </Table.DataCell>
                                                    </Table.Row>
                                                ))}
                                            </Table.Body>
                                        </Table>
                                    )}
                                </section>
                            ))}
                        </VStack>
                    </ExpansionCard.Content>
                </ExpansionCard>
            );
        })}
    </VStack>
);

export default HistoriskInfotrygdSimuleringsresultat;
