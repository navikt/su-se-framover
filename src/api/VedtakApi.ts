import { Omgjøringsform } from '~src/pages/saksbehandling/sakintro/Vedtakstabell/OmgjøringModal.tsx';
import { Søknadsbehandling } from '~src/types/Søknadsbehandling';

import apiClient, { ApiClientResult } from './apiClient';

export async function startNySøknadsbehandling(arg: {
    sakId: string;
    vedtakId: string;
    body: Omgjøringsform;
}): Promise<ApiClientResult<Søknadsbehandling>> {
    return apiClient({
        url: `/saker/${arg.sakId}/vedtak/${arg.vedtakId}/nySoknadsbehandling`,
        method: 'POST',
        body: {
            omgjøringsårsak: arg.body.omgjøringsårsak,
            omgjøringsgrunn: arg.body.omgjøringGrunn,
            klageId: arg.body.klageId,
        },
    });
}

export async function oppdaterOmgjøringsårsakOgGrunn(arg: {
    sakId: string;
    behandlingId: string;
    body: Omgjøringsform;
}): Promise<ApiClientResult<Søknadsbehandling>> {
    return apiClient({
        url: `/saker/${arg.sakId}/vedtak/${arg.behandlingId}/omgjoring`,
        method: 'PUT',
        body: {
            omgjøringsårsak: arg.body.omgjøringsårsak,
            omgjøringsgrunn: arg.body.omgjøringGrunn,
            klageId: arg.body.klageId,
        },
    });
}
