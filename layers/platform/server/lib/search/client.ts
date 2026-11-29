import { Client } from 'typesense'

export interface SearchClientOptions { url: string, apiKey: string }

export function createSearchClient(options: SearchClientOptions): Client {
  const url = new URL(options.url)
  return new Client({
    nodes: [{ host: url.hostname, port: Number(url.port || (url.protocol === 'https:' ? 443 : 80)), protocol: url.protocol.replace(':', '') }],
    apiKey: options.apiKey,
    connectionTimeoutSeconds: 5,
  })
}
