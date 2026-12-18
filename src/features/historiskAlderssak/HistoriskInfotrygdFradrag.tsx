import { Box, Button, Checkbox, HStack, Select, TextField, VStack } from '@navikt/ds-react';
import { currencies } from 'country-data-list';
import { useState } from 'react';

import yup from '~src/lib/validering';
import { VelgbareFradragskategorier } from '~src/types/Fradrag';
import {
    HistoriskInfotrygdFradragForMåned,
    HistoriskInfotrygdFradragTilhører,
} from '~src/types/HistoriskInfotrygdRevurdering';
import { formatCurrency } from '~src/utils/format/formatUtils';

interface Props {
    fradrag: HistoriskInfotrygdFradragForMåned;
    kanRedigeres: boolean;
    onOppdatert: (oppdater: (fradrag: HistoriskInfotrygdFradragForMåned) => HistoriskInfotrygdFradragForMåned) => void;
    onFjern: () => void;
}

const valutakursSchema = yup
    .string()
    .trim()
    .required()
    .matches(/^\d+(?:\.\d+)?$/)
    .test('positivValutakurs', 'Valutakursen må være større enn 0.', (verdi) => {
        const kurs = Number(verdi);
        return Number.isFinite(kurs) && kurs > 0;
    });

const Valutakursfelt = ({
    kurs,
    kanRedigeres,
    onOppdatert,
}: {
    kurs: number;
    kanRedigeres: boolean;
    onOppdatert: (kurs: number) => void;
}) => {
    const [utkast, setUtkast] = useState<string>();
    const [ugyldig, setUgyldig] = useState(false);

    return (
        <TextField
            label="Valutakurs"
            description="Kroner per én enhet utenlandsk valuta."
            value={utkast ?? kurs}
            readOnly={!kanRedigeres}
            error={
                kanRedigeres && ugyldig
                    ? 'Endringen ble ikke brukt. Oppgi en valutakurs større enn 0. Bruk punktum for desimaler, for eksempel 12.75.'
                    : undefined
            }
            onChange={(event) => {
                setUtkast(event.target.value);
                setUgyldig(false);
            }}
            onBlur={() => {
                if (utkast === undefined) return;
                const gyldig = valutakursSchema.isValidSync(utkast);
                setUtkast(undefined);
                setUgyldig(!gyldig);
                if (gyldig) onOppdatert(Number(utkast));
            }}
        />
    );
};

const HistoriskInfotrygdFradrag = ({ fradrag, kanRedigeres, onOppdatert, onFjern }: Props) => (
    <Box background="surface-default" padding="4">
        <VStack gap="3">
            <HStack gap="4" wrap>
                <Select
                    label="Type"
                    value={fradrag.type}
                    readOnly={!kanRedigeres}
                    onChange={(event) => onOppdatert((verdi) => ({ ...verdi, type: event.target.value }))}
                >
                    {Object.values(VelgbareFradragskategorier).map((type) => (
                        <option key={type} value={type}>
                            {type}
                        </option>
                    ))}
                </Select>
                {!fradrag.utenlandskInntekt && (
                    <TextField
                        label="Månedsbeløp i kroner"
                        inputMode="decimal"
                        value={fradrag.månedsbeløp}
                        readOnly={!kanRedigeres}
                        onChange={(event) =>
                            onOppdatert((verdi) => ({ ...verdi, månedsbeløp: Number(event.target.value) }))
                        }
                    />
                )}
                <Select
                    label="Tilhører"
                    value={fradrag.tilhører}
                    readOnly={!kanRedigeres}
                    onChange={(event) =>
                        onOppdatert((verdi) => ({
                            ...verdi,
                            tilhører: event.target.value as HistoriskInfotrygdFradragTilhører,
                        }))
                    }
                >
                    <option value="BRUKER">Brukeren</option>
                    <option value="EPS">Ektefellen</option>
                </Select>
            </HStack>
            {fradrag.type === VelgbareFradragskategorier.Annet && (
                <TextField
                    label="Beskrivelse"
                    value={fradrag.beskrivelse ?? ''}
                    readOnly={!kanRedigeres}
                    onChange={(event) => onOppdatert((verdi) => ({ ...verdi, beskrivelse: event.target.value }))}
                />
            )}
            <Checkbox
                checked={fradrag.utenlandskInntekt !== null}
                readOnly={!kanRedigeres}
                onChange={(event) =>
                    onOppdatert((verdi) => ({
                        ...verdi,
                        utenlandskInntekt: event.target.checked
                            ? { beløpIUtenlandskValuta: 0, valuta: '', kurs: 0 }
                            : null,
                    }))
                }
            >
                Utenlandsk inntekt
            </Checkbox>
            {fradrag.utenlandskInntekt && (
                <HStack gap="4" wrap>
                    <TextField
                        label="Månedsbeløp i utenlandsk valuta"
                        value={fradrag.utenlandskInntekt.beløpIUtenlandskValuta}
                        readOnly={!kanRedigeres}
                        onChange={(event) =>
                            onOppdatert((verdi) =>
                                verdi.utenlandskInntekt
                                    ? {
                                          ...verdi,
                                          utenlandskInntekt: {
                                              ...verdi.utenlandskInntekt,
                                              beløpIUtenlandskValuta: Number(event.target.value),
                                          },
                                      }
                                    : verdi,
                            )
                        }
                    />
                    <Select
                        label="Valuta"
                        value={fradrag.utenlandskInntekt.valuta}
                        readOnly={!kanRedigeres}
                        onChange={(event) =>
                            onOppdatert((verdi) =>
                                verdi.utenlandskInntekt
                                    ? {
                                          ...verdi,
                                          utenlandskInntekt: {
                                              ...verdi.utenlandskInntekt,
                                              valuta: event.target.value,
                                          },
                                      }
                                    : verdi,
                            )
                        }
                    >
                        <option value="" disabled>
                            Velg valuta
                        </option>
                        {currencies.all.map((valuta) => (
                            <option key={valuta.number} value={valuta.code}>
                                {valuta.code}
                            </option>
                        ))}
                    </Select>
                    <div>
                        <Valutakursfelt
                            kurs={fradrag.utenlandskInntekt.kurs}
                            kanRedigeres={kanRedigeres}
                            onOppdatert={(kurs) =>
                                onOppdatert((verdi) =>
                                    verdi.utenlandskInntekt
                                        ? {
                                              ...verdi,
                                              utenlandskInntekt: {
                                                  ...verdi.utenlandskInntekt,
                                                  kurs,
                                              },
                                          }
                                        : verdi,
                                )
                            }
                        />
                        {fradrag.utenlandskInntekt.valuta && (
                            <div>
                                I norske kroner{' '}
                                {formatCurrency(
                                    fradrag.utenlandskInntekt.beløpIUtenlandskValuta * fradrag.utenlandskInntekt.kurs,
                                    { numDecimals: 0 },
                                )}
                            </div>
                        )}
                    </div>
                </HStack>
            )}
            {kanRedigeres && (
                <Button type="button" variant="tertiary" onClick={onFjern}>
                    Fjern fradrag
                </Button>
            )}
        </VStack>
    </Box>
);

export default HistoriskInfotrygdFradrag;
