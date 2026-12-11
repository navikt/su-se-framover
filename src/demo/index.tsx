import * as RemoteData from '@devexperts/remote-data-ts';
import { Alert, Link, VStack } from '@navikt/ds-react';
import { createHead, UnheadProvider } from '@unhead/react/client';
import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import {
    BrowserRouter,
    Navigate,
    Outlet,
    Route,
    Link as RouterLink,
    Routes,
    useLocation,
    useParams,
} from 'react-router-dom';
import { UserProvider } from '~src/context/userContext';
import * as routes from '~src/lib/routes';
import Kontrollsamtale from '~src/pages/kontrollsamtale';
import KontrollnotatUtfylling from '~src/pages/kontrollsamtale/StartUtfylling';
import InngangKontrollnotat from '~src/pages/kontrollsamtale/steg/inngang/InngangKontrollnotat';
import Søknad from '~src/pages/søknad';
import Søknadsvelger from '~src/pages/søknad/Søknadsvelger';
import Infoside from '~src/pages/søknad/steg/infoside/Infoside';
import Inngang from '~src/pages/søknad/steg/inngang/Inngang';
import Søknadsutfylling from '~src/pages/søknad/steg/start-utfylling/StartUtfylling';
import Store, { useAppSelector } from '~src/redux/Store';
import styles from '~src/root.module.less';
import '../externalStyles';
import demoStyles from './demo.module.less';
import { erKontrollnotatSendt } from './demoApiFetch';
import { demoPersoner, demoSak, demoVeileder } from './demoData';

function DemoLayout() {
    const { pathname } = useLocation();
    useEffect(() => {
        window.scrollTo(0, 0);
    }, [pathname]);

    return (
        <main className={styles.contentContainer}>
            <VStack gap="4" className={demoStyles.innhold}>
                <Outlet />
                <Alert variant="warning">
                    <strong>Opplæringsdemo.</strong> Bruk bare oppdiktede opplysninger. Ingenting sendes til Nav.
                    <ul>
                        {demoPersoner.map(({ fnr, fornavn }) => (
                            <li key={fnr}>
                                {fornavn}: <code>{fnr}</code>
                            </li>
                        ))}
                    </ul>
                </Alert>
            </VStack>
        </main>
    );
}

function DemoKvittering({ kontrollnotat = false }: { kontrollnotat?: boolean }) {
    const { sakId } = useParams();
    const søknad = useAppSelector((state) => state.innsending.søknad);
    const kontrollnotatId = useAppSelector((state) => state.kontrollsamtale.id);
    const sendt = kontrollnotat ? erKontrollnotatSendt(sakId, kontrollnotatId) : RemoteData.isSuccess(søknad);

    return (
        <VStack gap="4">
            {sendt ? (
                <Alert variant="success">
                    {kontrollnotat ? 'Kontrollnotatet' : 'Søknaden'} ble sendt inn i demoen. Ingenting er lagret hos
                    Nav.
                </Alert>
            ) : (
                <Alert variant="info">Det finnes ingen innsending å vise.</Alert>
            )}
            <Link as={RouterLink} to={routes.soknad.createURL()} reloadDocument>
                Til skjemavalget
            </Link>
        </VStack>
    );
}

function KontrollnotatSteg() {
    const { sakId } = useParams();
    const id = useAppSelector((state) => state.kontrollsamtale.id);
    const søker = useAppSelector((state) => state.personopplysninger.søker);
    const harStartet =
        id &&
        RemoteData.isSuccess(søker) &&
        demoPersoner.some((p) => p.fnr === søker.value.fnr && demoSak(p).sakId === sakId);

    return harStartet ? (
        <KontrollnotatUtfylling />
    ) : (
        <Alert variant="info">
            <Link as={RouterLink} to={routes.kontrollsamtalePersonSok.createURL({})}>
                Finn en øvingsperson for å starte et kontrollnotat
            </Link>
        </Alert>
    );
}

function Demo() {
    return (
        <Routes>
            <Route element={<DemoLayout />}>
                <Route index element={<Navigate to={routes.soknad.createURL()} replace />} />
                <Route path="soknad">
                    <Route index element={<Søknadsvelger />} />
                    <Route path=":soknadstema" element={<Søknad />}>
                        <Route index element={<Infoside />} />
                        <Route path={routes.soknadPersonSøk.path} element={<Inngang />} />
                        <Route path={routes.soknadsutfylling.path} element={<Søknadsutfylling />} />
                        <Route path={routes.søknadskvittering.path} element={<DemoKvittering />} />
                    </Route>
                </Route>
                <Route path="kontrollsamtale" element={<Kontrollsamtale />}>
                    <Route path="personsok" element={<InngangKontrollnotat />} />
                    <Route path={routes.kontrollsamtaleUtfylling.path} element={<KontrollnotatSteg />} />
                    <Route path={routes.kontrollsamtaleKvittering.path} element={<DemoKvittering kontrollnotat />} />
                </Route>
                <Route path="*" element={<Alert variant="info">Denne siden finnes ikke i opplæringsdemoen.</Alert>} />
            </Route>
        </Routes>
    );
}

const container = document.getElementById('root');
if (container) {
    createRoot(container).render(
        <Provider store={Store}>
            <UnheadProvider head={createHead()}>
                <UserProvider user={demoVeileder}>
                    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
                        <Demo />
                    </BrowserRouter>
                </UserProvider>
            </UnheadProvider>
        </Provider>,
    );
}
