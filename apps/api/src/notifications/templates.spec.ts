import { escapeHtml, rows } from './templates.js';

describe('modèles d’e-mail', () => {
  it('échappe le HTML saisi par un internaute', () => {
    expect(escapeHtml('<script>alert("x")</script> & \'y\'')).toBe(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;',
    );
  });

  it('omet les lignes vides et échappe les valeurs', () => {
    const html = rows([
      ['Nom', '<b>Awa</b>'],
      ['Entreprise', null],
      ['Téléphone', ''],
    ]);
    expect(html).toContain('&lt;b&gt;Awa&lt;/b&gt;');
    expect(html).not.toContain('Entreprise');
    expect(html).not.toContain('Téléphone');
  });
});
