import { BodyShort, Box, Label } from '@navikt/ds-react';
import historiskStyles from '~src/features/historiskAlderssak/HistoriskAlderssakVisning.module.less';
import type {
    HistoriskInfotrygdRevurdering,
    HistoriskInfotrygdVedtaksoppsummering,
} from '~src/types/HistoriskInfotrygdRevurdering';
import { formatDate, formatDateTime } from '~src/utils/date/dateUtils';

const statusTekst: Record<HistoriskInfotrygdRevurdering['status'], string> = {
    OPPRETTET: 'Opprettet',
    BEREGNET: 'Beregnet',
    SIMULERT: 'Simulert',
    TIL_ATTESTERING: 'Til attestering',
    ATTESTERT: 'Attestert',
    IVERKSATT: 'Iverksatt',
    UNDERKJENT: 'Underkjent',
    AVSLUTTET: 'Avsluttet',
};

export const HistoriskInfotrygdDetalj = ({ navn, verdi }: { navn: string; verdi: string }) => (
    <div>
        <Label as="dt" size="small">
            {navn}
        </Label>
        <BodyShort as="dd">{verdi}</BodyShort>
    </div>
);

type Props =
    | { revurdering: HistoriskInfotrygdRevurdering; vedtak?: never }
    | { revurdering?: HistoriskInfotrygdRevurdering; vedtak: HistoriskInfotrygdVedtaksoppsummering };

const HistoriskInfotrygdRevurderingsdetaljer = (props: Props) => {
    const { revurdering, vedtak } = props;
    const periode = props.vedtak ? props.vedtak.periode : props.revurdering.periode;
    return (
        <Box background="surface-default" borderWidth="1" borderRadius="medium" padding="5">
            <dl className={historiskStyles.detaljer}>
                <HistoriskInfotrygdDetalj
                    navn="Behandlings-ID"
                    verdi={props.vedtak ? props.vedtak.revurderingId : props.revurdering.id}
                />
                <HistoriskInfotrygdDetalj
                    navn="Periode"
                    verdi={`${formatDate(periode.fraOgMed)}–${formatDate(periode.tilOgMed)}`}
                />
                {vedtak && (
                    <>
                        <HistoriskInfotrygdDetalj
                            navn="Vedtakstype"
                            verdi={vedtak.type === 'ENDRING' ? 'Endring' : 'Opphør'}
                        />
                        <HistoriskInfotrygdDetalj navn="Saksbehandler" verdi={vedtak.saksbehandler.navIdent} />
                        <HistoriskInfotrygdDetalj navn="Attestant" verdi={vedtak.attestering.navIdent} />
                        <HistoriskInfotrygdDetalj
                            navn="Attestert"
                            verdi={formatDateTime(vedtak.attestering.tidspunkt)}
                        />
                        <HistoriskInfotrygdDetalj navn="Iverksatt" verdi={formatDateTime(vedtak.iverksatt)} />
                    </>
                )}
                {revurdering && (
                    <>
                        {!vedtak && <HistoriskInfotrygdDetalj navn="Status" verdi={statusTekst[revurdering.status]} />}
                        <HistoriskInfotrygdDetalj navn="Opprettet" verdi={formatDateTime(revurdering.opprettet)} />
                        <HistoriskInfotrygdDetalj navn="Sist oppdatert" verdi={formatDateTime(revurdering.oppdatert)} />
                    </>
                )}
            </dl>
        </Box>
    );
};

export default HistoriskInfotrygdRevurderingsdetaljer;
