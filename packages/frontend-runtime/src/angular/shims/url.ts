// Node's `url`, as far as the compiler uses it in the browser.
export const fileURLToPath = (url: string | URL): string =>
  decodeURIComponent(new URL(url).pathname);
export const pathToFileURL = (path: string): URL => new URL(`file://${path}`);
const URLClass = globalThis.URL;
export { URLClass as URL };
export default { fileURLToPath, pathToFileURL, URL: URLClass };
