import MarkdownIt from 'markdown-it';

// HTML brut désactivé : ce qui est écrit dans le back office est échappé, seuls
// les éléments Markdown produisent des balises. Les liens javascript: sont refusés
// par markdown-it.
const md = new MarkdownIt({ html: false, linkify: true, typographer: false });

// Liens externes : nouvel onglet, sans transmettre la page d'origine.
const defaultLinkOpen =
  md.renderer.rules.link_open ??
  ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));
md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
  const token = tokens[idx]!;
  if (/^https?:\/\//.test(String(token.attrGet('href') ?? ''))) {
    token.attrSet('target', '_blank');
    token.attrSet('rel', 'noopener');
  }
  return defaultLinkOpen(tokens, idx, options, env, self);
};

/** Markdown des articles converti en HTML sûr. */
export function renderMarkdown(source: string | null | undefined): string {
  return source ? md.render(source) : '';
}
