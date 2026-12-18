import { createAsyncThunk } from '@reduxjs/toolkit';

import { ApiError } from '~src/api/apiClient';
import * as VedtakApi from '~src/api/VedtakApi';
import { Omgjøringsform } from '~src/pages/saksbehandling/sakintro/Vedtakstabell/OmgjøringModal.tsx';
import { Søknadsbehandling } from '~src/types/Søknadsbehandling';

export const startNySøknadsbehandling = createAsyncThunk<
    Søknadsbehandling,
    { sakId: string; vedtakId: string; body: Omgjøringsform },
    { rejectValue: ApiError }
>('vedtak/nySoknadsbehandling', async (args, thunkApi) => {
    const res = await VedtakApi.startNySøknadsbehandling(args);
    if (res.status === 'ok') {
        return res.data;
    }
    return thunkApi.rejectWithValue(res.error);
});

export const oppdaterOmgjøringsårsakOgGrunn = createAsyncThunk<
    Søknadsbehandling,
    { sakId: string; behandlingId: string; body: Omgjøringsform },
    { rejectValue: ApiError }
>('vedtak/oppdaterOmgjoring', async (args, thunkApi) => {
    const res = await VedtakApi.oppdaterOmgjøringsårsakOgGrunn(args);

    if (res.status === 'ok') {
        return res.data;
    }
    return thunkApi.rejectWithValue(res.error);
});
