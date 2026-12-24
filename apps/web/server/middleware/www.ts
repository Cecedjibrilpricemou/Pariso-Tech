// www.pariso.tech renvoie vers pariso.tech (adresse unique pour Google).
export default defineEventHandler((event) => {
  const host = getRequestHost(event, { xForwardedHost: true });
  if (host.startsWith('www.')) {
    return sendRedirect(event, `https://${host.slice(4)}${event.path}`, 301);
  }
});
