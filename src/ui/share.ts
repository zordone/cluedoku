/** This computer's address on the local network while the dev server runs, otherwise empty. See vite.config.ts. */
declare const __LAN_HOST__: string;

const PARAM = 'seed';
const isLocal = (host: string): boolean => ['localhost', '127.0.0.1', '[::1]'].includes(host);
const isPrivate = (host: string): boolean => /^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(host) || host.endsWith('.local');

/** The seed in the address of this page, if there is one. */
export const seedInUrl = (search: string): string => new URLSearchParams(search).get(PARAM)?.trim() ?? '';

/** A link that opens the puzzle with this seed, and who can use it. */
export const linkTo = (page: string, code: string, lanHost = __LAN_HOST__): { url: string; reach: 'computer' | 'network' | 'everyone' } => {
  const url = new URL(page);
  // Nobody else can open localhost.
  if (isLocal(url.hostname) && lanHost) url.hostname = lanHost;
  url.search = '';
  url.hash = '';
  url.searchParams.set(PARAM, code);
  return { url: url.href, reach: isLocal(url.hostname) ? 'computer' : isPrivate(url.hostname) ? 'network' : 'everyone' };
};

/** Copies what is selected in this field. Plain http pages can't use the clipboard API, except on localhost. */
export const copyFrom = async (field: HTMLInputElement): Promise<boolean> => {
  field.focus();
  field.select();
  try {
    await navigator.clipboard.writeText(field.value);
    return true;
  } catch {
    return document.execCommand('copy');
  }
};
