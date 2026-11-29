// Node built-ins the Angular compiler and TypeScript import but never use in
// the browser (file access goes through the in-memory FileSystem): an empty
// module, so the worker bundle has no Node dependencies.
export default {};
