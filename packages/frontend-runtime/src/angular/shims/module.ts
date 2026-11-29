// Node's `module` in the browser: compiler-cli's bundles create a `require` for
// CommonJS compatibility but never need it in the code paths the worker uses.
export function createRequire(): (id: string) => never {
  const require = (id: string): never => {
    throw new Error(`require('${id}') is not available in the browser compiler.`);
  };
  return Object.assign(require, { resolve: require });
}
export default { createRequire };
