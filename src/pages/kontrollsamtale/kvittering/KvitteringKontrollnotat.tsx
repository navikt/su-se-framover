import * as RemoteData from '@devexperts/remote-data-ts';
import { Alert, BodyLong, Button, Heading, Panel } from '@navikt/ds-react';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ApiError } from '~src/api/apiClient.ts';
import { fetchKontrollsamtaleNotatUtskrift } from '~src/api/pdfApi.ts';
import { hentSakinfoPåFnr, SakInfo } from '~src/api/sakApi.ts';
import { SuccessIcon } from '~src/assets/Icons.tsx';
import { useApiCall } from '~src/lib/hooks.ts';
import { useI18n } from '~src/lib/i18n.ts';
import messages from '~src/pages/kontrollsamtale/kvittering/kvittering-nb.ts';
import styles from '~src/pages/søknad/kvittering/kvittering.module.less';
import { useAppSelector } from '~src/redux/Store.ts';
import { openPdfBlobInNewTab } from '~src/utils/dokumentUtils.ts';
import { showName } from '~src/utils/person/personUtils.ts';

export const KvitteringKontrollnotat = () => {
    const { sakId } = useParams();
    const søker = useAppSelector((state) => state.personopplysninger.søker);
    const { formatMessage } = useI18n({ messages });

    const [valgtSak, setValgtSak] = useState<SakInfo | null>(null);
    const [hentSakStatus, hentSak] = useApiCall(hentSakinfoPåFnr);
    const [fetchPdfState, setFetchPdfState] = useState<RemoteData.RemoteData<ApiError, null>>(RemoteData.initial);

    useEffect(() => {
        if (sakId) {
            if (RemoteData.isSuccess(søker)) {
                hentSak(søker.value.fnr);
            }
        }
    }, [sakId]);

    useEffect(() => {
        if (RemoteData.isSuccess(hentSakStatus)) {
            const riktigSak = hentSakStatus.value.find((sak) => sak.sakId === sakId);
            setValgtSak(riktigSak ?? null);
        }
    }, [hentSakStatus]);

    const handleSkrivUt = async () => {
        if (!sakId) {
            throw new Error('Mangler sakId');
        }
        setFetchPdfState(RemoteData.pending);

        fetchKontrollsamtaleNotatUtskrift(sakId)
            .then((res) => {
                if (res.status === 'ok') {
                    setFetchPdfState(RemoteData.success(null));
                    openPdfBlobInNewTab(res.data);
                } else {
                    setFetchPdfState(RemoteData.failure(res.error));
                    throw new Error('Kunne ikke hente kontrollnotat PDF');
                }
            })
            .catch((error) => {
                setFetchPdfState(RemoteData.failure(error));
                throw new Error('Kunne ikke hente kontrollnotat PDF');
            });
    };

    return (
        <div>
            <Panel border className={styles.headingpanel}>
                <SuccessIcon className={styles.successIcon} />
                <Heading level="1" size="large" className={styles.headingContainer}>
                    <span>
                        {RemoteData.isSuccess(søker) &&
                            formatMessage('heading.kontrollNotatForNavnErMottatt', {
                                navn: showName(søker.value.navn),
                            })}
                    </span>
                    <span>
                        {RemoteData.isSuccess(hentSakStatus) &&
                            valgtSak &&
                            formatMessage('heading.saksnummer', {
                                saksnummer: valgtSak.saksnummer,
                            })}
                    </span>
                </Heading>
            </Panel>
            <Heading level="2" size="medium" spacing>
                <strong>{formatMessage('info.skjema')}</strong>
            </Heading>

            <Alert variant={'warning'} className={styles.warning}>
                <Heading level="2" size="small" spacing>
                    Ny utforming på dokumenter for supplerende stønad
                </Heading>
                <BodyLong>
                    Utforming av kontrollnotat for supplerende stønad er nå endret slik at de ligner øvrige dokumenter
                    som sendes ut i forbindelse med uføretrygd og alderspensjon.
                </BodyLong>
            </Alert>

            {RemoteData.isFailure(fetchPdfState) && (
                <Alert variant="error" className={styles.warning}>
                    Feil under henting av PDF
                </Alert>
            )}
            <Button onClick={handleSkrivUt} loading={RemoteData.isPending(fetchPdfState)}>
                Skriv ut kontrollnotat
            </Button>
        </div>
    );
};

export default KvitteringKontrollnotat;
