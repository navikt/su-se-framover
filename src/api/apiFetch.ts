export const apiFetch = (url: string, init: RequestInit): Promise<Response> => fetch(url, init);
