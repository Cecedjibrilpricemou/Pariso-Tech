import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

/**
 * Pages HTML compressées avant l'envoi (scripts et styles le sont déjà à la
 * construction). Une page d'environ 50 Ko passe à une dizaine de Ko : plus
 * rapide sur les connexions mobiles. Retire aussi l'en-tête « X-Powered-By ».
 */
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('render:response', (response, { event }) => {
    delete response.headers?.['x-powered-by'];
    const body = response.body;
    if (typeof body !== 'string' || body.length < 1024) return;
    const accepted = getRequestHeader(event, 'accept-encoding') ?? '';
    let encoded: Buffer | null = null;
    let encoding = '';
    if (/\bbr\b/.test(accepted)) {
      encoded = brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } });
      encoding = 'br';
    } else if (/\bgzip\b/.test(accepted)) {
      encoded = gzipSync(body, { level: 6 });
      encoding = 'gzip';
    }
    response.headers = { ...response.headers, vary: 'Accept-Encoding' };
    if (!encoded) return;
    response.body = encoded as unknown as string;
    response.headers['content-encoding'] = encoding;
  });
});
