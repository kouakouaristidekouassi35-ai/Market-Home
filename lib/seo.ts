export const jsonLd = (o: object) => JSON.stringify({ '@context': 'https://schema.org', ...o }).replace(/</g, '\\u003c')
