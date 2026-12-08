import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';

import { SøknadContext } from '~src/pages/søknad';
import { Periode } from '~src/types/Periode';
import { AlleredeGjeldendeSakForBruker, Sakstype } from '~src/types/Sak';

import { SakinfoAlertContainer } from './Inngang';
import messages from './inngang-nb';

jest.mock('~src/pages/søknad/steg/inngang/inngang.module.less', () => ({}));

const periodeSomVises: Periode<string> = { fraOgMed: '2026-03-01', tilOgMed: '2027-02-28' };
const periodeSomSkjules: Periode<string> = { fraOgMed: '2026-02-01', tilOgMed: '2027-01-31' };
// Eksisterende kode tolker periodens datostreng som UTC. Bevar denne grensen i regresjonstestene.
const tomånedersgrense = new Date('2026-12-28');

const tomSakinfo = (): AlleredeGjeldendeSakForBruker => ({
    alder: { harÅpenSøknad: false, iverksattInnvilgetStønadsperiode: null },
    uføre: { harÅpenSøknad: false, iverksattInnvilgetStønadsperiode: null },
});

const renderVarsler = (sakinfo: AlleredeGjeldendeSakForBruker, sakstype: Sakstype, søkerAlder: number | null) =>
    renderToStaticMarkup(
        <MemoryRouter>
            <Routes>
                <Route element={<Outlet context={{ sakstype, isPapirsøknad: false } satisfies SøknadContext} />}>
                    <Route
                        index
                        element={<SakinfoAlertContainer alleredeÅpenSakInfo={sakinfo} søkerAlder={søkerAlder} />}
                    />
                </Route>
            </Routes>
        </MemoryRouter>,
    );

describe.each([
    { sakstype: Sakstype.Uføre, søkerAlder: 66, alderSomGirVarsel: 67 },
    { sakstype: Sakstype.Alder, søkerAlder: 67, alderSomGirVarsel: 66 },
])('SakinfoAlertContainer for $sakstype', ({ sakstype, søkerAlder, alderSomGirVarsel }) => {
    const motsattSakstype = sakstype === Sakstype.Uføre ? Sakstype.Alder : Sakstype.Uføre;

    beforeEach(() => {
        jest.useFakeTimers().setSystemTime(new Date(2026, 11, 7, 12));
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('viser ingen boks uten perioder, åpne søknader eller aldersvarsel', () => {
        expect(renderVarsler(tomSakinfo(), sakstype, søkerAlder)).toBe('');
    });

    it('viser ingen boks når alder er ukjent og det ikke finnes andre varsler', () => {
        expect(renderVarsler(tomSakinfo(), sakstype, null)).toBe('');
    });

    it('viser søknadsvarselet uten stønadsperioder', () => {
        const sakinfo = tomSakinfo();
        sakinfo[sakstype].harÅpenSøknad = true;

        const markup = renderVarsler(sakinfo, sakstype, søkerAlder);

        expect(markup).toContain(messages['heading.åpenSøknad']);
        expect(markup).toContain(messages['feil.harÅpenSøknad']);
        expect(markup).not.toContain(messages['heading.løpendeYtelse.alder']);
        expect(markup).not.toContain(messages['heading.løpendeYtelse.uføre']);
    });

    it('viser aldersvarselet uten stønadsperioder eller åpne søknader', () => {
        const markup = renderVarsler(tomSakinfo(), sakstype, alderSomGirVarsel);

        expect(markup).toContain(messages['heading.advarsel.alder']);
        expect(markup).toContain('Du kan få supplerende stønad');
        expect(markup).not.toContain(messages['heading.åpenSøknad']);
        expect(markup).not.toContain(messages['heading.løpendeYtelse.alder']);
        expect(markup).not.toContain(messages['heading.løpendeYtelse.uføre']);
    });

    it('viser periodevarsel med informasjon om ny søknad når ytelsen gjelder samme sakstype', () => {
        const sakinfo = tomSakinfo();
        sakinfo[sakstype].iverksattInnvilgetStønadsperiode = periodeSomVises;

        const markup = renderVarsler(sakinfo, sakstype, søkerAlder);

        expect(markup).toContain(messages[`heading.løpendeYtelse.${sakstype}`]);
        expect(markup).toContain(messages[sakstype]);
        expect(markup).toContain('er innvilget for perioden');
        expect(markup).toContain('Bruker kan tidligst søke om ny periode');
        expect(markup).not.toContain(messages[`heading.løpendeYtelse.${motsattSakstype}`]);
    });

    it('viser kort periodetekst når ytelsen gjelder motsatt sakstype', () => {
        const sakinfo = tomSakinfo();
        sakinfo[motsattSakstype].iverksattInnvilgetStønadsperiode = periodeSomVises;

        const markup = renderVarsler(sakinfo, sakstype, søkerAlder);

        expect(markup).toContain(messages[`heading.løpendeYtelse.${motsattSakstype}`]);
        expect(markup).toContain(messages[motsattSakstype]);
        expect(markup).toContain('er innvilget for perioden');
        expect(markup).not.toContain('Bruker kan tidligst søke om ny periode');
        expect(markup).not.toContain(messages[`heading.løpendeYtelse.${sakstype}`]);
    });

    it.each([
        Sakstype.Uføre,
        Sakstype.Alder,
    ])('viser ingen boks når perioden for %s er i de siste to månedene og ingen andre varsler gjelder', (periodensSakstype) => {
        const sakinfo = tomSakinfo();
        sakinfo[periodensSakstype].iverksattInnvilgetStønadsperiode = periodeSomSkjules;

        expect(renderVarsler(sakinfo, sakstype, søkerAlder)).toBe('');
    });

    it('viser ingen boks når begge periodene skjules og ingen andre varsler gjelder', () => {
        const sakinfo = tomSakinfo();
        sakinfo.alder.iverksattInnvilgetStønadsperiode = periodeSomSkjules;
        sakinfo.uføre.iverksattInnvilgetStønadsperiode = periodeSomSkjules;

        expect(renderVarsler(sakinfo, sakstype, søkerAlder)).toBe('');
    });

    it('viser ingen boks for en avsluttet periode når ingen andre varsler gjelder', () => {
        const sakinfo = tomSakinfo();
        sakinfo[sakstype].iverksattInnvilgetStønadsperiode = {
            fraOgMed: '2025-12-01',
            tilOgMed: '2026-11-30',
        };

        expect(renderVarsler(sakinfo, sakstype, søkerAlder)).toBe('');
    });

    it('viser periodetekst rett før tomånedersgrensen', () => {
        jest.setSystemTime(new Date(tomånedersgrense.getTime() - 1));
        const sakinfo = tomSakinfo();
        sakinfo[sakstype].iverksattInnvilgetStønadsperiode = periodeSomVises;

        const markup = renderVarsler(sakinfo, sakstype, søkerAlder);

        expect(markup).toContain(messages[`heading.løpendeYtelse.${sakstype}`]);
        expect(markup).toContain('er innvilget for perioden');
    });

    it.each([0, 1])('viser ingen boks %s millisekunder etter tomånedersgrensen', (millisekunder) => {
        jest.setSystemTime(new Date(tomånedersgrense.getTime() + millisekunder));
        const sakinfo = tomSakinfo();
        sakinfo[sakstype].iverksattInnvilgetStønadsperiode = periodeSomVises;

        expect(renderVarsler(sakinfo, sakstype, søkerAlder)).toBe('');
    });

    it('viser bare den synlige perioden når perioden for motsatt sakstype skjules', () => {
        const sakinfo = tomSakinfo();
        sakinfo[sakstype].iverksattInnvilgetStønadsperiode = periodeSomVises;
        sakinfo[motsattSakstype].iverksattInnvilgetStønadsperiode = periodeSomSkjules;

        const markup = renderVarsler(sakinfo, sakstype, søkerAlder);

        expect(markup).toContain(messages[`heading.løpendeYtelse.${sakstype}`]);
        expect(markup).toContain('er innvilget for perioden');
        expect(markup).not.toContain(messages[`heading.løpendeYtelse.${motsattSakstype}`]);
    });

    it('viser begge periodevarslene når begge periodene er før tomånedersgrensen', () => {
        const sakinfo = tomSakinfo();
        sakinfo.alder.iverksattInnvilgetStønadsperiode = periodeSomVises;
        sakinfo.uføre.iverksattInnvilgetStønadsperiode = periodeSomVises;

        const markup = renderVarsler(sakinfo, sakstype, søkerAlder);

        expect(markup).toContain(messages['heading.løpendeYtelse.alder']);
        expect(markup).toContain(messages['heading.løpendeYtelse.uføre']);
        expect(markup).toContain(messages[Sakstype.Alder]);
        expect(markup).toContain(messages[Sakstype.Uføre]);
        expect(markup).not.toContain(messages['heading.advarsel.alder']);
    });

    it.each([
        Sakstype.Uføre,
        Sakstype.Alder,
    ])('beholder søknadsvarselet for %s når begge periodene skjules', (søknadensSakstype) => {
        const sakinfo = tomSakinfo();
        sakinfo.alder.iverksattInnvilgetStønadsperiode = periodeSomSkjules;
        sakinfo.uføre.iverksattInnvilgetStønadsperiode = periodeSomSkjules;
        sakinfo[søknadensSakstype].harÅpenSøknad = true;

        const markup = renderVarsler(sakinfo, sakstype, søkerAlder);
        const forventetOverskrift =
            søknadensSakstype === sakstype
                ? messages['heading.åpenSøknad']
                : messages[`heading.åpenSøknad.${sakstype}`];

        expect(markup).toContain(forventetOverskrift);
        expect(markup).toContain(
            søknadensSakstype === sakstype ? messages['feil.harÅpenSøknad'] : 'følg instruksjonene her</a>',
        );
        expect(markup).not.toContain(messages['heading.løpendeYtelse.alder']);
        expect(markup).not.toContain(messages['heading.løpendeYtelse.uføre']);
    });

    it('beholder aldersvarselet når begge periodene skjules', () => {
        const sakinfo = tomSakinfo();
        sakinfo.alder.iverksattInnvilgetStønadsperiode = periodeSomSkjules;
        sakinfo.uføre.iverksattInnvilgetStønadsperiode = periodeSomSkjules;

        const markup = renderVarsler(sakinfo, sakstype, alderSomGirVarsel);

        expect(markup).toContain(messages['heading.advarsel.alder']);
        expect(markup).toContain(
            sakstype === Sakstype.Uføre
                ? 'Du kan få supplerende stønad for uføre flyktninger hvis du er under 67 år.'
                : 'Du kan få supplerende stønad for personer med kort botid i Norge hvis du er over 67 år.',
        );
        expect(markup).not.toContain(messages['heading.løpendeYtelse.alder']);
        expect(markup).not.toContain(messages['heading.løpendeYtelse.uføre']);
    });
});
