import { forhåndsvarsleTilbakekrevingFormSchema } from './ForhåndsvarsleTilbakekrevingUtils';

describe('forhåndsvarsleTilbakekrevingFormSchema', () => {
    it.each(['', '   \n'])('krever fritekst når det skal forhåndsvarsles (%j)', async (fritekst) => {
        await expect(
            forhåndsvarsleTilbakekrevingFormSchema.validate({ skalForhåndsvarsle: true, fritekst }),
        ).rejects.toThrow('Fritekst må fylles ut');
    });

    it('godtar utfylt fritekst når det skal forhåndsvarsles', async () => {
        await expect(
            forhåndsvarsleTilbakekrevingFormSchema.isValid({ skalForhåndsvarsle: true, fritekst: 'Tekst' }),
        ).resolves.toBe(true);
    });

    it('godtar tom fritekst når det ikke skal forhåndsvarsles', async () => {
        await expect(
            forhåndsvarsleTilbakekrevingFormSchema.isValid({ skalForhåndsvarsle: false, fritekst: '' }),
        ).resolves.toBe(true);
    });
});
