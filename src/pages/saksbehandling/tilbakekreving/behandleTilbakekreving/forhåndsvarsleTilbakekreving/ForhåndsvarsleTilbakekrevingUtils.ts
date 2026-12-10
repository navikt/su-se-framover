import yup from '~src/lib/validering';

export interface ForhåndsvarsleTilbakekrevingFormData {
    skalForhåndsvarsle: boolean;
    fritekst: string;
}

export const forhåndsvarsleTilbakekrevingFormSchema = yup.object<ForhåndsvarsleTilbakekrevingFormData>({
    skalForhåndsvarsle: yup.boolean().required(),
    fritekst: yup
        .string()
        .when('skalForhåndsvarsle', {
            is: true,
            then: yup
                .string()
                .required()
                .test('ikkeBlank', 'Fritekst må fylles ut', (value) => Boolean(value?.trim())),
        })
        .defined()
        .label('Fritekst'),
});
