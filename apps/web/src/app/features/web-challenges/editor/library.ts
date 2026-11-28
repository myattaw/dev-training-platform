/*
 * Library types for the editor: the public API of the JDK and Spring classes
 * the challenges use, generated from the Spring Boot runner image's class path
 * (content/scripts/editor-catalog/generate.ts → catalog/java-api.json), so
 * names, signatures and return types are exactly those learners compile against.
 *
 * Members are resolved with inheritance and type arguments: `Optional<Employee>`
 * has `orElseThrow(): Employee`, `ResponseEntity.BodyBuilder` has `header(…)`
 * returning `BodyBuilder` (from `HeadersBuilder<B>` with B = BodyBuilder).
 * It is a catalog with type substitution, not a compiler: overloads are not
 * chosen by argument types, and generic methods keep their type parameters.
 */

export interface ApiParam {
  readonly type: string;
  readonly name?: string;
}

export interface ApiMember {
  readonly name: string;
  readonly kind: 'method' | 'field' | 'constant' | 'constructor' | 'attribute' | 'property';
  readonly static: boolean;
  readonly returns?: string;
  readonly params?: readonly ApiParam[];
  readonly typeParams?: readonly string[];
  /** C# extension method: the type it extends (`IEnumerable<TSource>`), its `this` parameter. */
  readonly extends?: string;
}

export interface ApiType {
  /** Simple name, with outer classes: `ResponseEntity.BodyBuilder`. */
  readonly name: string;
  readonly package: string;
  readonly kind: 'class' | 'interface' | 'enum' | 'annotation' | 'record';
  /** Added only so inherited members resolve; not offered on its own. */
  readonly auxiliary?: boolean;
  readonly typeParams: readonly string[];
  readonly supertypes: readonly string[];
  readonly members: readonly ApiMember[];
}

export interface ApiCatalog {
  readonly versions: Readonly<Record<string, string>>;
  readonly types: readonly ApiType[];
}

/** A member as reached through a type: type parameters substituted, with its declaring type. */
export interface ResolvedMember extends ApiMember {
  readonly owner: ApiType;
}

/** `Map<String, List<T>>` → `Map` and its top-level arguments. */
export function splitType(type: string): { raw: string; args: string[] } {
  const t = type.trim().replace(/^\?\s+(?:extends|super)\s+/, '');
  const open = t.indexOf('<');
  if (open < 0) return { raw: t, args: [] };
  const raw = t.slice(0, open).trim();
  const inner = t.slice(open + 1, t.lastIndexOf('>'));
  const args: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < inner.length; i++) {
    const c = inner[i];
    if (c === '<') depth++;
    else if (c === '>') depth--;
    else if (c === ',' && depth === 0) {
      args.push(inner.slice(start, i).trim());
      start = i + 1;
    }
  }
  if (inner.trim()) args.push(inner.slice(start).trim());
  return { raw, args };
}

/** Replaces whole-word type variables (`T`, `B`) in a type string. */
export function substitute(type: string, map: ReadonlyMap<string, string>): string {
  if (map.size === 0) return type;
  return type.replace(/\b[A-Za-z_$][\w$]*\b/g, (name) => map.get(name) ?? name);
}

const OBJECT_TYPE = 'Object';

/** C# keywords for framework types: `string` is `System.String`. */
const CSHARP_ALIASES: Readonly<Record<string, string>> = {
  string: 'String',
  int: 'Int32',
  long: 'Int64',
  decimal: 'Decimal',
  double: 'Double',
  bool: 'Boolean',
  char: 'Char',
  object: 'Object',
};

export type LibraryLanguage = 'java' | 'csharp';

export class ApiLibrary {
  /** By nested and qualified name; one name can have several generic arities (C#). */
  private readonly byName = new Map<string, ApiType[]>();
  private readonly bySimple = new Map<string, ApiType[]>();
  private readonly cache = new Map<string, readonly ResolvedMember[]>();
  /** C# extension methods by the simple name of the type they extend. */
  private readonly extensions = new Map<string, ResolvedMember[]>();

  constructor(
    readonly catalog: ApiCatalog,
    readonly language: LibraryLanguage = 'java',
  ) {
    for (const t of catalog.types) {
      for (const m of t.members) {
        if (!m.extends) continue;
        const ext = splitType(m.extends);
        const target = `${ext.raw}/${ext.args.length}`;
        const list = this.extensions.get(target) ?? [];
        list.push({ ...m, owner: t });
        this.extensions.set(target, list);
      }
      for (const key of [t.name, `${t.package}.${t.name}`]) {
        const same = this.byName.get(key) ?? [];
        same.push(t);
        this.byName.set(key, same);
      }
      const simple = t.name.slice(t.name.lastIndexOf('.') + 1);
      const list = this.bySimple.get(simple) ?? [];
      list.push(t);
      this.bySimple.set(simple, list);
    }
  }

  /** A type by simple (`Optional`), nested (`ResponseEntity.BodyBuilder`) or qualified name. */
  type(name: string): ApiType | undefined {
    const { raw: written, args } = splitType(name);
    let raw = written.replace(/\[\]$/, '').replace(/\?$/, '');
    if (this.language === 'csharp') raw = CSHARP_ALIASES[raw] ?? raw;
    // `IEnumerable<T>` and `IEnumerable` are different types: match the number of
    // type arguments; among equals, prefer a type that is offered.
    const pick = (list: readonly ApiType[]): ApiType | undefined => {
      const arity = list.filter((t) => t.typeParams.length === args.length);
      const pool = arity.length > 0 ? arity : list;
      return pool.find((c) => !c.auxiliary) ?? pool[0];
    };
    const exact = this.byName.get(raw);
    if (exact?.length) return pick(exact);
    const simple = raw.slice(raw.lastIndexOf('.') + 1);
    const found = pick(this.bySimple.get(simple) ?? []);
    // C# attributes are written without their suffix: [HttpGet] is HttpGetAttribute.
    if (!found && this.language === 'csharp' && !simple.endsWith('Attribute')) {
      return this.type(`${simple}Attribute`);
    }
    return found;
  }

  /** Types offered in suggestions (not the auxiliary supertypes). */
  offered(): readonly ApiType[] {
    return this.catalog.types.filter((t) => !t.auxiliary);
  }

  /**
   * Members reachable through a value (or, with `isStatic`, the class itself) of
   * this type, own ones first, inherited ones after (overridden ones once),
   * with the type's arguments substituted.
   */
  members(typeRef: string, isStatic: boolean): readonly ResolvedMember[] {
    const key = `${isStatic ? 's' : 'i'}:${typeRef}`;
    const hit = this.cache.get(key);
    if (hit) return hit;
    const out: ResolvedMember[] = [];
    const seen = new Set<string>();
    const visited = new Set<string>();
    const visit = (ref: string, depth: number): void => {
      const { args } = splitType(ref);
      const type = this.type(ref);
      // Keyed by name and arity: IEnumerable and IEnumerable<T> are different types.
      const key = type ? `${type.package}.${type.name}/${type.typeParams.length}` : '';
      if (!type || visited.has(key) || depth > 12) return;
      visited.add(key);
      const map = new Map<string, string>();
      type.typeParams.forEach((p, i) => {
        const arg = args[i];
        if (arg && arg !== '?') map.set(p, arg.replace(/^\?\s+(?:extends|super)\s+/, ''));
      });
      for (const m of type.members) {
        if (m.kind === 'constructor') continue;
        // Static members are not inherited through interfaces, and are only reached through the class.
        if (m.static !== isStatic) continue;
        if (m.static && depth > 0 && type.kind === 'interface') continue;
        const params = m.params?.map((p) => ({ ...p, type: substitute(p.type, map) }));
        const signature = `${m.name}(${params?.map((p) => splitType(p.type).raw).join(',') ?? ''})`;
        if (seen.has(signature)) continue;
        seen.add(signature);
        out.push({
          ...m,
          ...(m.returns !== undefined ? { returns: substitute(m.returns, map) } : {}),
          ...(params ? { params } : {}),
          owner: type,
        });
      }
      // C# extension methods on this type (LINQ on IEnumerable<T>, AddSingleton on IServiceCollection).
      if (!isStatic) {
        for (const ext of this.extensions.get(`${type.name}/${type.typeParams.length}`) ?? []) {
          const target = splitType(ext.extends ?? '');
          const own = new Map<string, string>();
          target.args.forEach((a, i) => {
            const value = map.get(type.typeParams[i] ?? '') ?? args[i];
            if (value && /^[A-Z]\w*$/.test(a)) own.set(a, value);
          });
          const params = ext.params?.map((p) => ({ ...p, type: substitute(p.type, own) }));
          const signature = `${ext.name}(${params?.map((p) => splitType(p.type).raw).join(',') ?? ''})`;
          if (seen.has(signature)) continue;
          seen.add(signature);
          out.push({
            ...ext,
            ...(ext.returns !== undefined ? { returns: substitute(ext.returns, own) } : {}),
            ...(params ? { params } : {}),
          });
        }
      }
      for (const s of type.supertypes) visit(substitute(s, map), depth + 1);
      // Every class and interface has Object's methods.
      if (!isStatic && depth === 0 && type.name !== OBJECT_TYPE) visit(OBJECT_TYPE, depth + 1);
    };
    visit(typeRef, 0);
    this.cache.set(key, out);
    return out;
  }

  /** The types nested directly in a type, as members (`Map.Entry` for `Map`). */
  nested(typeName: string): {
    name: string;
    type: string;
    kind: 'type';
    params: string;
    isStatic: boolean;
    isPrivate: boolean;
  }[] {
    const prefix = `${typeName}.`;
    return this.catalog.types
      .filter((t) => t.name.startsWith(prefix) && !t.name.slice(prefix.length).includes('.'))
      .map((t) => ({
        name: t.name.slice(prefix.length),
        type: t.name,
        kind: 'type' as const,
        params: '',
        isStatic: true,
        isPrivate: false,
      }));
  }

  /** Whether every supertype of the type is in the catalog (so no inherited member can be missing). */
  complete(typeRef: string): boolean {
    const seen = new Set<string>();
    const check = (ref: string): boolean => {
      const type = this.type(splitType(ref).raw);
      if (!type) return false;
      if (seen.has(type.name)) return true;
      seen.add(type.name);
      return type.supertypes.every(check);
    };
    return check(typeRef);
  }

  /** Constructors of a class (`new Name(…)`). */
  constructors(typeRef: string): readonly ResolvedMember[] {
    const type = this.type(typeRef);
    if (!type) return [];
    return type.members.filter((m) => m.kind === 'constructor').map((m) => ({ ...m, owner: type }));
  }
}

/** `URI location, String... values` (names when the class file has them). */
export function formatParams(params: readonly ApiParam[] | undefined): string {
  return (params ?? []).map((p) => (p.name ? `${p.type} ${p.name}` : p.type)).join(', ');
}

/** `static <T> ResponseEntity<T> of(Optional<T> body)` */
export function formatMember(m: ApiMember): string {
  const prefix = `${m.static ? 'static ' : ''}${m.typeParams?.length ? `<${m.typeParams.join(', ')}> ` : ''}`;
  if (m.kind === 'constructor') return `new ${prefix}(${formatParams(m.params)})`;
  if (m.kind === 'method' || m.kind === 'attribute') {
    return `${prefix}${m.returns ?? 'void'} ${m.name}(${formatParams(m.params)})`;
  }
  return `${prefix}${m.returns ?? ''} ${m.name}`.trim();
}

/** Kept for readability where only Java is meant. */
export { ApiLibrary as JavaLibrary };

const loading = new Map<LibraryLanguage, Promise<ApiLibrary>>();
const loaded = new Map<LibraryLanguage, ApiLibrary>();

const unwrap = (m: unknown): ApiCatalog =>
  ((m as { default?: ApiCatalog }).default ?? m) as ApiCatalog;

/** A language's catalog, loaded once on first use (a separate chunk, not in the main bundle). */
export function loadLibrary(language: LibraryLanguage): Promise<ApiLibrary> {
  let promise = loading.get(language);
  if (!promise) {
    const source =
      language === 'java' ? import('./catalog/java-api.json') : import('./catalog/csharp-api.json');
    promise = source.then((m) => {
      const library = new ApiLibrary(unwrap(m), language);
      loaded.set(language, library);
      return library;
    });
    loading.set(language, promise);
  }
  return promise;
}

/** A language's catalog if it has been loaded (it starts loading otherwise). */
export function libraryNow(language: string | undefined): ApiLibrary | undefined {
  if (language !== 'java' && language !== 'csharp') return undefined;
  const library = loaded.get(language);
  if (!library) void loadLibrary(language);
  return library;
}

export const loadJavaLibrary = (): Promise<ApiLibrary> => loadLibrary('java');
export const javaLibraryNow = (): ApiLibrary | undefined => libraryNow('java');

/** For tests: use these catalogs synchronously. */
export function setLibraryForTests(
  language: LibraryLanguage,
  library: ApiLibrary | undefined,
): void {
  if (library) loaded.set(language, library);
  else loaded.delete(language);
}

export const setJavaLibraryForTests = (library: ApiLibrary | undefined): void =>
  setLibraryForTests('java', library);
