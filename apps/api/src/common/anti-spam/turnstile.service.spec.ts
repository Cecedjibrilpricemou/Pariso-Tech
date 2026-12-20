import type { ConfigService } from '@nestjs/config';
import { TurnstileService } from './turnstile.service.js';

const withSecret = (secret?: string) =>
  new TurnstileService({ get: () => secret } as unknown as ConfigService<
    never,
    true
  >);

describe('TurnstileService', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('laisse passer quand aucune clé n’est configurée (développement)', async () => {
    const service = withSecret(undefined);
    expect(service.enabled).toBe(false);
    await expect(service.verify(undefined, null)).resolves.toBe(true);
  });

  it('refuse un formulaire sans jeton', async () => {
    await expect(withSecret('cle').verify(undefined, '1.2.3.4')).resolves.toBe(
      false,
    );
  });

  it('suit la réponse de Cloudflare', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue({ json: () => Promise.resolve({ success: true }) });
    vi.stubGlobal('fetch', fetch);
    await expect(withSecret('cle').verify('jeton', '1.2.3.4')).resolves.toBe(
      true,
    );
    const body = fetch.mock.calls[0][1].body as URLSearchParams;
    expect(body.get('secret')).toBe('cle');
    expect(body.get('response')).toBe('jeton');
    expect(body.get('remoteip')).toBe('1.2.3.4');

    fetch.mockResolvedValue({
      json: () =>
        Promise.resolve({
          success: false,
          'error-codes': ['invalid-input-response'],
        }),
    });
    await expect(withSecret('cle').verify('faux', null)).resolves.toBe(false);
  });

  it('laisse passer si Cloudflare est injoignable, pour ne pas perdre de demande', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('timeout')));
    await expect(withSecret('cle').verify('jeton', null)).resolves.toBe(true);
  });
});
