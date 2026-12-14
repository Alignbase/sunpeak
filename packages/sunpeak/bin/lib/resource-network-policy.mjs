// Preserve any path restriction on a declared origin. Resource metadata is untrusted and is used in
// both an HTTP header and an HTML meta element.
function origins(values, protocols) {
  const sources = new Set();
  for (const value of Array.isArray(values) ? values : []) {
    if (typeof value !== 'string') continue;
    try {
      const url = new URL(value);
      const host = url.hostname.replace(/^\*\./, '');
      if (
        protocols.includes(url.protocol) &&
        host &&
        !host.includes('*') &&
        !url.username &&
        !url.password &&
        !url.search &&
        !url.hash &&
        !/[\s;,'"><]/.test(value)
      ) {
        sources.add(url.origin + (url.pathname === '/' ? '' : url.pathname));
        continue;
      }
    } catch {
      /* Report invalid declarations below. */
    }
    console.warn('[Inspector] Ignoring invalid resource CSP origin');
  }
  return [...sources];
}

export function resourceNetworkPolicy(csp, scriptOrigin) {
  const frames = origins(csp?.frameDomains, ['http:', 'https:']);
  const connects = origins(
    [scriptOrigin, ...(Array.isArray(csp?.connectDomains) ? csp.connectDomains : [])],
    ['http:', 'https:', 'ws:', 'wss:']
  );
  return `frame-src ${frames.join(' ') || "'none'"}; connect-src ${["'self'", ...connects].join(' ')}`;
}
