using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.Loader;
using System.Text;
using System.Text.Json;

// Dumps the public API of the given types (full names) as JSON for the web IDE's
// C# completion catalog. Runs inside the ASP.NET Core runner image against its
// shared framework (the exact versions learners' projects build with). Same
// shape as the Java catalog: kind, type parameters, generic supertypes, own
// public non-obsolete members with parameter names; extension methods carry
// the type they extend ("extends"), so LINQ shows up on List<T> and friends.

var shared = Path.GetDirectoryName(typeof(object).Assembly.Location)!;
var aspnet = Path.Combine(Path.GetDirectoryName(shared)!, "..", "Microsoft.AspNetCore.App", Path.GetFileName(shared));
foreach (var dir in new[] { shared, aspnet })
{
    if (!Directory.Exists(dir)) continue;
    foreach (var dll in Directory.GetFiles(dir, "*.dll"))
    {
        try { AssemblyLoadContext.Default.LoadFromAssemblyName(new AssemblyName(Path.GetFileNameWithoutExtension(dll))); }
        catch { /* native or not loadable: skipped */ }
    }
}
var all = AppDomain.CurrentDomain.GetAssemblies()
    .SelectMany(a => { try { return a.GetExportedTypes(); } catch { return Array.Empty<Type>(); } })
    .GroupBy(t => t.FullName ?? t.Name)
    .ToDictionary(g => g.Key, g => g.First());

var requested = new List<Type>();
foreach (var name in args)
{
    if (!all.TryGetValue(name, out var type)) { Console.Error.WriteLine($"missing: {name}"); Environment.Exit(3); }
    requested.Add(type);
}
var wanted = new Dictionary<Type, bool>();
var queue = new Queue<Type>(requested);
while (queue.Count > 0)
{
    var t = queue.Dequeue();
    var def = t.IsGenericType ? t.GetGenericTypeDefinition() : t;
    if (wanted.ContainsKey(def)) continue;
    wanted[def] = !requested.Contains(def);
    foreach (var s in Supertypes(def))
    {
        var sd = s.IsGenericType ? s.GetGenericTypeDefinition() : s;
        if (sd.IsPublic && (sd.Namespace ?? "").StartsWith("System") || (sd.Namespace ?? "").StartsWith("Microsoft")) queue.Enqueue(sd);
    }
}

using var stream = Console.OpenStandardOutput();
using var json = new Utf8JsonWriter(stream);
json.WriteStartObject();
json.WriteString("dotnet", Environment.Version.ToString());
json.WriteString("aspnetcore", typeof(Microsoft.AspNetCore.Mvc.ControllerBase).Assembly.GetName().Version?.ToString() ?? "");
json.WriteStartArray("types");
foreach (var (type, auxiliary) in wanted) WriteType(json, type, auxiliary);
json.WriteEndArray();
json.WriteEndObject();
json.Flush();

static IEnumerable<Type> Supertypes(Type t)
{
    if (t.BaseType is { } b && b != typeof(object) && b != typeof(ValueType) && b != typeof(Enum) && b != typeof(Attribute)) yield return b;
    // Only the interfaces this type declares itself (not inherited ones), like Java's getInterfaces().
    var inherited = t.BaseType?.GetInterfaces() ?? Array.Empty<Type>();
    var declared = t.GetInterfaces().Where(i => !inherited.Contains(i)).ToList();
    foreach (var i in declared.Where(i => !declared.Any(o => o != i && o.GetInterfaces().Contains(i)))) yield return i;
}

static string Kind(Type t) =>
    typeof(Attribute).IsAssignableFrom(t) ? "annotation"
    : t.IsEnum ? "enum"
    : t.IsInterface ? "interface"
    : t.GetMethod("<Clone>$") is not null ? "record"
    : "class";

static void WriteType(Utf8JsonWriter json, Type t, bool auxiliary)
{
    json.WriteStartObject();
    json.WriteString("name", Simple(t));
    json.WriteString("package", t.Namespace ?? "");
    json.WriteString("kind", Kind(t));
    if (auxiliary) json.WriteBoolean("auxiliary", true);
    json.WriteStartArray("typeParams");
    foreach (var p in t.IsGenericTypeDefinition ? t.GetGenericArguments() : Type.EmptyTypes) json.WriteStringValue(p.Name);
    json.WriteEndArray();
    json.WriteStartArray("supertypes");
    foreach (var s in Supertypes(t)) json.WriteStringValue(Render(s));
    json.WriteEndArray();
    json.WriteStartArray("members");
    const BindingFlags Flags = BindingFlags.Public | BindingFlags.Instance | BindingFlags.Static | BindingFlags.DeclaredOnly;
    if (t.IsEnum)
    {
        foreach (var n in Enum.GetNames(t))
        {
            json.WriteStartObject();
            json.WriteString("name", n);
            json.WriteString("kind", "constant");
            json.WriteBoolean("static", true);
            json.WriteString("returns", Simple(t));
            json.WriteEndObject();
        }
    }
    else
    {
        foreach (var f in t.GetFields(Flags).Where(f => !Obsolete(f)).OrderBy(f => f.MetadataToken))
        {
            json.WriteStartObject();
            json.WriteString("name", f.Name);
            json.WriteString("kind", f.IsLiteral || (f.IsStatic && f.IsInitOnly) ? "constant" : "field");
            json.WriteBoolean("static", f.IsStatic);
            json.WriteString("returns", Render(f.FieldType));
            json.WriteEndObject();
        }
        foreach (var p in t.GetProperties(Flags).Where(p => !Obsolete(p) && p.GetIndexParameters().Length == 0).OrderBy(p => p.Name))
        {
            json.WriteStartObject();
            json.WriteString("name", p.Name);
            json.WriteString("kind", "property");
            json.WriteBoolean("static", (p.GetMethod ?? p.SetMethod)?.IsStatic == true);
            json.WriteString("returns", Render(p.PropertyType));
            json.WriteEndObject();
        }
        if (!t.IsAbstract && !t.IsInterface)
        {
            foreach (var c in t.GetConstructors(BindingFlags.Public | BindingFlags.Instance).Where(c => !Obsolete(c) && !Noise(c)).OrderBy(c => c.ToString()))
            {
                json.WriteStartObject();
                json.WriteString("name", "new");
                json.WriteString("kind", "constructor");
                json.WriteBoolean("static", false);
                Params(json, c.GetParameters(), false);
                json.WriteEndObject();
            }
        }
    }
    var methods = t.GetMethods(Flags).Where(m => !m.IsSpecialName && !Obsolete(m)).ToList();
    // Span and pointer overloads are left out when the method has another overload.
    bool Kept(MethodInfo m) => !(Noise(m) || m.ReturnType.IsByRefLike) || methods.Where(o => o.Name == m.Name).All(o => Noise(o) || o.ReturnType.IsByRefLike);
    foreach (var m in methods.Where(Kept).OrderBy(m => m.Name).ThenBy(m => m.GetParameters().Length).ThenBy(m => m.ToString()))
    {
        var extension = m.IsDefined(typeof(ExtensionAttribute), false);
        json.WriteStartObject();
        json.WriteString("name", m.Name);
        json.WriteString("kind", "method");
        json.WriteBoolean("static", m.IsStatic && !extension);
        if (extension) json.WriteString("extends", Render(m.GetParameters()[0].ParameterType));
        if (m.IsGenericMethodDefinition)
        {
            json.WriteStartArray("typeParams");
            foreach (var p in m.GetGenericArguments()) json.WriteStringValue(p.Name);
            json.WriteEndArray();
        }
        json.WriteString("returns", m.ReturnType == typeof(void) ? "void" : Render(m.ReturnType));
        Params(json, m.GetParameters(), extension);
        json.WriteEndObject();
    }
    json.WriteEndArray();
    json.WriteEndObject();
}

static void Params(Utf8JsonWriter json, ParameterInfo[] ps, bool skipFirst)
{
    json.WriteStartArray("params");
    foreach (var p in ps.Skip(skipFirst ? 1 : 0))
    {
        json.WriteStartObject();
        var type = p.ParameterType.IsByRef ? p.ParameterType.GetElementType()! : p.ParameterType;
        var prefix = p.IsOut ? "out " : p.ParameterType.IsByRef ? "ref " : p.IsDefined(typeof(ParamArrayAttribute)) ? "params " : "";
        json.WriteString("type", prefix + Render(type));
        if (p.Name is { } n) json.WriteString("name", p.HasDefaultValue ? $"{n} = …" : n);
        json.WriteEndObject();
    }
    json.WriteEndArray();
}

// Overloads for pointers and spans are noise for learners writing web APIs: left out.
static bool Noise(MethodBase m) => m.GetParameters().Any(p => p.ParameterType.IsPointer || p.ParameterType.IsByRefLike || (p.ParameterType.IsByRef && p.ParameterType.GetElementType()!.IsByRefLike));

static bool Obsolete(MemberInfo m) => m.IsDefined(typeof(ObsoleteAttribute), false) || m.IsDefined(typeof(System.ComponentModel.EditorBrowsableAttribute), false) && m.GetCustomAttribute<System.ComponentModel.EditorBrowsableAttribute>()?.State == System.ComponentModel.EditorBrowsableState.Never;

static string? Alias(Type t) => new Dictionary<Type, string>()
{
    [typeof(string)] = "string", [typeof(int)] = "int", [typeof(long)] = "long", [typeof(bool)] = "bool",
    [typeof(decimal)] = "decimal", [typeof(double)] = "double", [typeof(object)] = "object", [typeof(char)] = "char",
    [typeof(byte)] = "byte", [typeof(float)] = "float", [typeof(short)] = "short", [typeof(uint)] = "uint", [typeof(ulong)] = "ulong",
}.GetValueOrDefault(t);

static string Simple(Type t)
{
    var name = t.Name;
    var tick = name.IndexOf('`');
    if (tick >= 0) name = name[..tick];
    return t.IsNested && t.DeclaringType is { } outer ? $"{Simple(outer)}.{name}" : name;
}

static string Render(Type t)
{
    if (Alias(t) is { } alias) return alias;
    if (t.IsGenericParameter) return t.Name;
    if (t.IsArray) return Render(t.GetElementType()!) + "[]";
    if (Nullable.GetUnderlyingType(t) is { } u) return Render(u) + "?";
    if (t.IsGenericType)
    {
        var args = t.GetGenericArguments().Select(Render);
        return $"{Simple(t)}<{string.Join(", ", args)}>";
    }
    return Simple(t);
}
