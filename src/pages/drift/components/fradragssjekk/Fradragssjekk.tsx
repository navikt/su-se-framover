import * as RemoteData from '@devexperts/remote-data-ts';
import { ArrowsCirclepathIcon } from '@navikt/aksel-icons';
import { Alert, BodyShort, Button, Checkbox, Heading, Loader, Modal, Table, Tag } from '@navikt/ds-react';
import { useEffect, useState } from 'react';

import {
    FradragssjekkDriftoversikt,
    FradragssjekkDriftResultat,
    FradragssjekkOppgaverForMåned,
    FradragssjekkSakStatus,
    hentFradragssjekkDriftoversikt,
    kjørFradragssjekk,
} from '~src/api/driftApi';
import ApiErrorAlert from '~src/components/apiErrorAlert/ApiErrorAlert';
import { MonthPicker } from '~src/components/inputs/datePicker/DatePicker';
import { ApiResult, useApiCall } from '~src/lib/hooks';
import { Nullable } from '~src/lib/types';
import { formatDateTime, formatMonthYear, toIsoMonth } from '~src/utils/date/dateUtils';

import styles from './Fradragssjekk.module.less';

const sakStatusTekst: Record<FradragssjekkSakStatus, string> = {
    INGEN_AVVIK: 'Ingen avvik',
    KUN_OBSERVASJON: 'Kun observasjon',
    EKSTERN_FEIL: 'Ekstern feil',
    OPPGAVE_IKKE_OPPRETTET_DRY_RUN: 'Oppgave ikke opprettet (dry run)',
    OPPGAVE_OPPRETTET: 'Oppgave opprettet',
    OPPGAVEOPPRETTELSE_FEILET: 'Oppgaveopprettelse feilet',
    INVARIANTBRUDD: 'Invariantbrudd',
};

const Fradragssjekk = () => {
    const [visFradragssjekkModal, setVisFradragssjekkModal] = useState(false);

    return (
        <div>
            <Button variant="secondary" type="button" onClick={() => setVisFradragssjekkModal(true)}>
                Fradragssjekk
            </Button>
            {visFradragssjekkModal && (
                <FradragssjekkModal visModal={visFradragssjekkModal} onClose={() => setVisFradragssjekkModal(false)} />
            )}
        </div>
    );
};

const FradragssjekkModal = (props: { visModal: boolean; onClose: () => void }) => {
    const [maaned, setMaaned] = useState<Nullable<Date>>(null);
    const [dryRun, setDryRun] = useState(false);
    const [fradragssjekkStatus, startFradragssjekk, resetFradragssjekkStatus] = useApiCall(kjørFradragssjekk);
    const [oversiktStatus, hentOversikt] = useApiCall(hentFradragssjekkDriftoversikt);

    useEffect(() => {
        hentOversikt(undefined);
    }, [hentOversikt]);

    const handleSubmit = () => {
        if (!maaned) {
            return;
        }

        startFradragssjekk({
            maaned: toIsoMonth(maaned),
            dryRun,
        });
    };

    const handleClose = () => {
        resetFradragssjekkStatus();
        setMaaned(null);
        setDryRun(false);
        props.onClose();
    };

    const renderStatus = () => {
        if (RemoteData.isSuccess(fradragssjekkStatus)) {
            return <Alert variant="success">Kjøring startet.</Alert>;
        }

        if (RemoteData.isFailure(fradragssjekkStatus)) {
            if (fradragssjekkStatus.error.statusCode === 409) {
                return <Alert variant="warning">Ordinær kjøring finnes allerede for denne måneden.</Alert>;
            }

            if (fradragssjekkStatus.error.statusCode === 400) {
                return <Alert variant="error">Ugyldig måned.</Alert>;
            }

            return <ApiErrorAlert error={fradragssjekkStatus.error} />;
        }

        return null;
    };

    return (
        <Modal
            className={styles.modal}
            open={props.visModal}
            onClose={handleClose}
            header={{ heading: 'Fradragssjekk' }}
        >
            <Modal.Body>
                <div className={styles.innhold}>
                    <section className={styles.startSeksjon}>
                        <Heading size="small" level="2">
                            Start ny kjøring
                        </Heading>
                        <div className={styles.form}>
                            <MonthPicker label="Måned" value={maaned} onChange={setMaaned} />
                            <Checkbox checked={dryRun} onChange={() => setDryRun(!dryRun)}>
                                Dry run
                            </Checkbox>
                            {renderStatus()}
                            <div className={styles.actions}>
                                <Button
                                    onClick={handleSubmit}
                                    loading={RemoteData.isPending(fradragssjekkStatus)}
                                    disabled={!maaned}
                                >
                                    Start kjøring
                                </Button>
                            </div>
                        </div>
                    </section>

                    <div className={styles.resultatSeksjon}>
                        <div className={styles.resultatHeader}>
                            <Heading size="small" level="2">
                                Resultater
                            </Heading>
                            <Button
                                variant="tertiary"
                                size="small"
                                onClick={() => hentOversikt(undefined)}
                                loading={RemoteData.isPending(oversiktStatus)}
                            >
                                <ArrowsCirclepathIcon aria-hidden />
                                Oppdater
                            </Button>
                        </div>
                        <Driftoversikt status={oversiktStatus} />
                    </div>
                </div>
            </Modal.Body>
        </Modal>
    );
};

const Driftoversikt = ({ status }: { status: ApiResult<FradragssjekkDriftoversikt> }) => {
    if (RemoteData.isInitial(status) || RemoteData.isPending(status)) {
        return <Loader title="Henter fradragssjekkresultater" />;
    }

    if (RemoteData.isFailure(status)) {
        return <ApiErrorAlert error={status.error} />;
    }

    const { sisteKjøring, oppgaverForMåned } = status.value;

    return (
        <>
            <OpprettedeOppgaverForMåned resultat={oppgaverForMåned} />
            <section className={styles.resultat}>
                <Heading size="xsmall" level="3">
                    Siste kjøring
                </Heading>
                {sisteKjøring ? (
                    <SisteKjøring resultat={sisteKjøring} />
                ) : (
                    <Alert variant="info">Ingen fradragssjekkjøringer er registrert ennå.</Alert>
                )}
            </section>
        </>
    );
};

const SisteKjøring = ({ resultat }: { resultat: FradragssjekkDriftResultat }) => {
    return (
        <div className={styles.resultat}>
            <div className={styles.metadata}>
                <div>
                    <BodyShort size="small" weight="semibold">
                        Status
                    </BodyShort>
                    <Tag variant={resultat.status === 'FULLFØRT' ? 'success' : 'error'} size="small">
                        {resultat.status === 'FULLFØRT' ? 'Fullført' : 'Feilet'}
                    </Tag>
                </div>
                <Metadata label="Måned" verdi={formatMonthYear(resultat.dato)} />
                <Metadata label="Kjøring" verdi={resultat.dryRun ? 'Dry run' : 'Ordinær'} />
                <Metadata label="Startet" verdi={formatDateTime(resultat.opprettet)} />
                <Metadata label="Ferdigstilt" verdi={formatDateTime(resultat.ferdigstilt)} />
            </div>

            {resultat.status === 'FEILET' && (
                <Alert variant="error">
                    {resultat.feilmelding ?? 'Kjøringen feilet uten at en feilmelding ble registrert.'}
                </Alert>
            )}

            <UtfallUtenOppgave resultat={resultat} />
        </div>
    );
};

const Metadata = (props: { label: string; verdi: string }) => (
    <div>
        <BodyShort size="small" weight="semibold">
            {props.label}
        </BodyShort>
        <BodyShort>{props.verdi}</BodyShort>
    </div>
);

const UtfallUtenOppgave = ({ resultat }: { resultat: FradragssjekkDriftResultat }) => {
    const nøkkeltall = Object.entries(resultat.oppsummering.nøkkeltall).filter(
        ([status]) => status !== 'OPPGAVE_OPPRETTET',
    ) as [FradragssjekkSakStatus, number][];

    return (
        <section className={styles.blokk}>
            <Heading size="xsmall" level="4">
                Utfall uten opprettet oppgave
            </Heading>
            <BodyShort>Dette gjelder bare siste kjøring.</BodyShort>
            {nøkkeltall.length === 0 ? (
                <BodyShort>Ingen slike utfall er registrert for kjøringen.</BodyShort>
            ) : (
                <Table size="small">
                    <Table.Header>
                        <Table.Row>
                            <Table.HeaderCell>Resultat for sak</Table.HeaderCell>
                            <Table.HeaderCell align="right">Antall</Table.HeaderCell>
                        </Table.Row>
                    </Table.Header>
                    <Table.Body>
                        {nøkkeltall.map(([status, antall]) => (
                            <Table.Row key={status}>
                                <Table.DataCell>{sakStatusTekst[status]}</Table.DataCell>
                                <Table.DataCell align="right">{antall.toLocaleString('nb-NO')}</Table.DataCell>
                            </Table.Row>
                        ))}
                    </Table.Body>
                </Table>
            )}
        </section>
    );
};

const OpprettedeOppgaverForMåned = ({
    resultat: { månedFraOgMed, opprettedeOppgaver },
}: {
    resultat: FradragssjekkOppgaverForMåned;
}) => {
    const antallPerFradragstype = new Map<string, number>();
    for (const { fradragstyper } of opprettedeOppgaver) {
        for (const fradragstype of fradragstyper) {
            antallPerFradragstype.set(fradragstype, (antallPerFradragstype.get(fradragstype) ?? 0) + 1);
        }
    }
    const fordeling = [...antallPerFradragstype].sort(
        ([typeA, antallA], [typeB, antallB]) => antallB - antallA || typeA.localeCompare(typeB, 'nb-NO'),
    );

    return (
        <section className={styles.blokk}>
            <Heading size="xsmall" level="3">
                Opprettede oppgaver for {formatMonthYear(månedFraOgMed)}, antall: (
                {opprettedeOppgaver.length.toLocaleString('nb-NO')})
            </Heading>
            <BodyShort>Lista inkluderer oppgaver fra avbrutte kjøringer.</BodyShort>
            {fordeling.length > 0 && (
                <>
                    <Heading size="xsmall" level="4">
                        Oppgaver per fradragstype
                    </Heading>
                    <BodyShort>En oppgave kan telle under flere fradragstyper.</BodyShort>
                    <Table size="small">
                        <Table.Header>
                            <Table.Row>
                                <Table.HeaderCell scope="col">Fradragstype</Table.HeaderCell>
                                <Table.HeaderCell scope="col" align="right">
                                    Antall oppgaver
                                </Table.HeaderCell>
                            </Table.Row>
                        </Table.Header>
                        <Table.Body>
                            {fordeling.map(([fradragstype, antall]) => (
                                <Table.Row key={fradragstype}>
                                    <Table.DataCell>{fradragstype}</Table.DataCell>
                                    <Table.DataCell align="right">{antall.toLocaleString('nb-NO')}</Table.DataCell>
                                </Table.Row>
                            ))}
                        </Table.Body>
                    </Table>
                </>
            )}
            {opprettedeOppgaver.length === 0 ? (
                <BodyShort>Ingen oppgaver ble opprettet for denne måneden.</BodyShort>
            ) : (
                <Table size="small">
                    <Table.Header>
                        <Table.Row>
                            <Table.HeaderCell>Saksnummer</Table.HeaderCell>
                            <Table.HeaderCell>Oppgave-ID</Table.HeaderCell>
                            <Table.HeaderCell>Fradragstyper</Table.HeaderCell>
                        </Table.Row>
                    </Table.Header>
                    <Table.Body>
                        {opprettedeOppgaver.map((oppgave) => (
                            <Table.Row key={oppgave.oppgaveId}>
                                <Table.DataCell>{oppgave.saksnummer}</Table.DataCell>
                                <Table.DataCell>{oppgave.oppgaveId}</Table.DataCell>
                                <Table.DataCell>
                                    {oppgave.fradragstyper.length > 0
                                        ? oppgave.fradragstyper.join(', ')
                                        : 'Ikke registrert'}
                                </Table.DataCell>
                            </Table.Row>
                        ))}
                    </Table.Body>
                </Table>
            )}
        </section>
    );
};

export default Fradragssjekk;
