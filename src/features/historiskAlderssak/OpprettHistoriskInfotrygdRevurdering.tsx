import * as RemoteData from '@devexperts/remote-data-ts';
import { Alert, BodyShort, Box, Button, Heading, VStack } from '@navikt/ds-react';
import * as DateFns from 'date-fns';
import { FormEvent, useMemo, useState } from 'react';

import { opprettHistoriskInfotrygdRevurdering } from '~src/api/historiskAlderssakApi';
import { ApiErrorCode } from '~src/components/apiErrorAlert/apiErrorCode';
import { RangePickerMonth } from '~src/components/inputs/datePicker/DatePicker';
import { useApiCall } from '~src/lib/hooks';
import { HistoriskVedtaksperiode } from '~src/types/HistoriskAlderssak';
import { HistoriskInfotrygdRevurdering } from '~src/types/HistoriskInfotrygdRevurdering';
import { NullablePeriode } from '~src/types/Periode';
import {
    parseNonNullableIsoDateOnly,
    sluttenAvMåneden,
    startenPåMnd,
    toIsoDateOnlyString,
} from '~src/utils/date/dateUtils';

import HistoriskAlderssakApiErrorAlert from './HistoriskAlderssakApiErrorAlert';
import { overlapperSperretMåned, SperretVedtaksperiode } from './HistoriskAlderssakUtils';

// TODO: Oppdater grensen når backendavklaringen om siste historiske måned er ferdig.
const SISTE_TILLATTE_DATO = new Date(2026, 5, 30);

interface Props {
    fnr: string;
    vedtaksperioder: HistoriskVedtaksperiode[];
    sperredePerioder: SperretVedtaksperiode[] | null;
    onOppdaterOversikt: () => void;
    onOpprettet: (revurdering: HistoriskInfotrygdRevurdering) => void;
    onÅpneEksisterende: (revurderingId: string, sakId: string) => void;
}

const finnYttergrenser = (vedtaksperioder: HistoriskVedtaksperiode[]) => {
    const vedtaksdatoer = vedtaksperioder.flatMap((periode) =>
        [periode.fraOgMed, periode.tilOgMed]
            .filter((dato): dato is string => dato !== null)
            .map(parseNonNullableIsoDateOnly),
    );

    if (vedtaksdatoer.length === 0) {
        return null;
    }

    return {
        fraOgMed: DateFns.min(vedtaksdatoer),
        tilOgMed: DateFns.max(vedtaksdatoer),
    };
};

const OpprettHistoriskInfotrygdRevurdering = (props: Props) => {
    const yttergrenser = useMemo(() => finnYttergrenser(props.vedtaksperioder), [props.vedtaksperioder]);
    const sisteTillatteDato = yttergrenser
        ? DateFns.min([yttergrenser.tilOgMed, SISTE_TILLATTE_DATO])
        : SISTE_TILLATTE_DATO;
    const [periode, setPeriode] = useState<NullablePeriode>({ fraOgMed: null, tilOgMed: null });
    const [valideringsfeil, setValideringsfeil] = useState<{
        fraOgMed?: string;
        tilOgMed?: string;
    }>({});
    const [opprettStatus, opprett] = useApiCall(opprettHistoriskInfotrygdRevurdering);
    const { sperredePerioder } = props;

    if (!yttergrenser) {
        return <Alert variant="info">Ingen vedtaksperioder med gyldige datoer kan revurderes.</Alert>;
    }

    const førsteTillatteMåned = startenPåMnd(yttergrenser.fraOgMed);
    const erSperret = (måned: Date) => !!sperredePerioder && overlapperSperretMåned(måned, måned, sperredePerioder);
    const kanVelgeMåned =
        sperredePerioder !== null &&
        førsteTillatteMåned <= sisteTillatteDato &&
        DateFns.eachMonthOfInterval({ start: førsteTillatteMåned, end: sisteTillatteDato }).some(
            (måned) => !erSperret(måned),
        );

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!sperredePerioder || !kanVelgeMåned) return;

        const feil = {
            fraOgMed: periode.fraOgMed ? undefined : 'Velg en gyldig første måned.',
            tilOgMed: periode.tilOgMed ? undefined : 'Velg en gyldig siste måned.',
        };

        if (periode.fraOgMed && periode.tilOgMed) {
            if (DateFns.isAfter(periode.fraOgMed, periode.tilOgMed)) {
                feil.tilOgMed = 'Siste måned må være lik eller senere enn første måned.';
            } else if (overlapperSperretMåned(periode.fraOgMed, periode.tilOgMed, sperredePerioder)) {
                feil.tilOgMed = 'Perioden kan ikke inneholde måneder som allerede er revurdert.';
            }
        }

        setValideringsfeil(feil);

        if (!periode.fraOgMed || !periode.tilOgMed || feil.tilOgMed) {
            return;
        }

        opprett(
            {
                fnr: props.fnr,
                periode: {
                    fraOgMed: toIsoDateOnlyString(startenPåMnd(periode.fraOgMed)),
                    tilOgMed: toIsoDateOnlyString(sluttenAvMåneden(periode.tilOgMed)),
                },
            },
            props.onOpprettet,
            (error) => {
                if (
                    error.statusCode === 409 &&
                    error.body?.code === ApiErrorCode.HISTORISK_INFOTRYGD_REVURDERING_OVERLAPPER_IVERKSATT_VEDTAK
                ) {
                    setPeriode({ fraOgMed: null, tilOgMed: null });
                    props.onOppdaterOversikt();
                } else if (
                    error.body?.code === ApiErrorCode.HISTORISK_INFOTRYGD_REVURDERING_OVERLAPPER_ÅPEN_BEHANDLING &&
                    error.body.eksisterendeRevurderingId &&
                    error.body.sakId
                ) {
                    props.onÅpneEksisterende(error.body.eksisterendeRevurderingId, error.body.sakId);
                }
            },
        );
    };

    const handlePeriodeEndret = (nyPeriode: NullablePeriode) => {
        const { fraOgMed, tilOgMed } = nyPeriode;
        if (
            sperredePerioder &&
            fraOgMed &&
            tilOgMed &&
            (fraOgMed > tilOgMed || overlapperSperretMåned(fraOgMed, tilOgMed, sperredePerioder))
        ) {
            setPeriode({ fraOgMed, tilOgMed: null });
        } else {
            setPeriode(nyPeriode);
        }
        setValideringsfeil({});
    };

    return (
        <Box background="surface-subtle" borderWidth="1" borderRadius="medium" padding="5">
            <form onSubmit={handleSubmit}>
                <VStack gap="5" align="start">
                    <div>
                        <Heading level="3" size="medium" spacing>
                            Start historisk revurdering
                        </Heading>
                        <BodyShort>
                            Velg en sammenhengende periode med hele måneder. Alle månedene må være dekket av historiske
                            Infotrygd-vedtak. Perioden kan ikke inneholde måneder som allerede er revurdert.
                        </BodyShort>
                    </div>

                    {sperredePerioder && !kanVelgeMåned && (
                        <Alert variant="info">Det er ingen måneder du kan velge for revurdering.</Alert>
                    )}

                    {sperredePerioder && kanVelgeMåned && (
                        <RangePickerMonth
                            name="periode"
                            value={periode}
                            fromDate={førsteTillatteMåned}
                            toDate={sisteTillatteDato}
                            defaultYear={periode.fraOgMed ?? sisteTillatteDato}
                            disabledMonths={{
                                fraOgMed: erSperret,
                                tilOgMed: (måned) => {
                                    const fra = periode.fraOgMed;
                                    return (
                                        (fra !== null && startenPåMnd(måned) < startenPåMnd(fra)) ||
                                        overlapperSperretMåned(fra ?? måned, måned, sperredePerioder)
                                    );
                                },
                            }}
                            onChange={handlePeriodeEndret}
                            error={valideringsfeil}
                        />
                    )}

                    {RemoteData.isFailure(opprettStatus) && (
                        <HistoriskAlderssakApiErrorAlert error={opprettStatus.error} />
                    )}

                    <Button type="submit" disabled={!kanVelgeMåned} loading={RemoteData.isPending(opprettStatus)}>
                        Start revurdering
                    </Button>
                </VStack>
            </form>
        </Box>
    );
};

export default OpprettHistoriskInfotrygdRevurdering;
