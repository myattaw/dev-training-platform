import java.lang.reflect.*;
import java.util.*;

/**
 * Dumps the public API of the given classes as JSON, for the web IDE's Java
 * completion catalog. Runs inside the Spring Boot runner image against its
 * pinned class path (java JavaCatalog.java <class> ...), so the catalog matches
 * the exact library versions learners' projects compile against.
 *
 * For each type: kind, type parameters, generic supertypes, and its own public,
 * non-deprecated members (methods with generic signatures and parameter names
 * when the class file has them, public fields, enum constants). Supertypes in
 * the java, jakarta and org.springframework packages are added as auxiliary
 * types so inherited members can be resolved (with type-argument substitution
 * done by the editor).
 */
public class JavaCatalog {
    private static final List<String> PACKAGES = List.of("java.", "jakarta.", "org.springframework.", "org.slf4j.");

    public static void main(String[] args) throws Exception {
        Map<String, Class<?>> wanted = new LinkedHashMap<>();
        Set<String> requested = new LinkedHashSet<>();
        Deque<Class<?>> queue = new ArrayDeque<>();
        for (String name : args) {
            Class<?> c;
            try {
                c = Class.forName(name, false, JavaCatalog.class.getClassLoader());
            } catch (ClassNotFoundException e) {
                System.err.println("missing: " + name);
                System.exit(3);
                return;
            }
            requested.add(c.getName());
            queue.add(c);
        }
        while (!queue.isEmpty()) {
            Class<?> c = queue.poll();
            if (wanted.containsKey(c.getName())) continue;
            wanted.put(c.getName(), c);
            List<Class<?>> supers = new ArrayList<>(Arrays.asList(c.getInterfaces()));
            if (c.getSuperclass() != null && c.getSuperclass() != Object.class) supers.add(c.getSuperclass());
            for (Class<?> s : supers) {
                if (Modifier.isPublic(s.getModifiers()) && PACKAGES.stream().anyMatch(p -> s.getName().startsWith(p))) queue.add(s);
            }
        }
        StringBuilder out = new StringBuilder();
        out.append("{\"java\":").append(str(System.getProperty("java.version"))).append(",\"types\":[");
        boolean first = true;
        for (Class<?> c : wanted.values()) {
            if (!first) out.append(',');
            first = false;
            type(out, c, !requested.contains(c.getName()));
        }
        out.append("]}");
        System.out.println(out);
    }

    private static void type(StringBuilder out, Class<?> c, boolean auxiliary) {
        String kind = c.isAnnotation() ? "annotation" : c.isEnum() ? "enum" : c.isRecord() ? "record" : c.isInterface() ? "interface" : "class";
        out.append("{\"name\":").append(str(simple(c)));
        out.append(",\"package\":").append(str(c.getPackageName()));
        out.append(",\"kind\":").append(str(kind));
        if (auxiliary) out.append(",\"auxiliary\":true");
        if (c.isAnnotationPresent(FunctionalInterface.class)) out.append(",\"functional\":true");
        out.append(",\"typeParams\":[");
        join(out, Arrays.stream(c.getTypeParameters()).map(TypeVariable::getName).toList());
        out.append("],\"supertypes\":[");
        List<String> supers = new ArrayList<>();
        Type sc = c.getGenericSuperclass();
        if (sc != null && sc != Object.class && !c.isEnum() && !c.isRecord()) supers.add(render(sc));
        for (Type t : c.getGenericInterfaces()) supers.add(render(t));
        join(out, supers);
        out.append("],\"members\":[");
        boolean first = true;
        if (c.isEnum()) {
            for (Object constant : c.getEnumConstants()) {
                if (!first) out.append(',');
                first = false;
                out.append("{\"name\":").append(str(((Enum<?>) constant).name())).append(",\"kind\":\"constant\",\"static\":true,\"returns\":").append(str(simple(c))).append('}');
            }
        }
        Field[] fields = c.getDeclaredFields();
        Arrays.sort(fields, Comparator.comparing(Field::getName));
        for (Field f : fields) {
            int m = f.getModifiers();
            if (!Modifier.isPublic(m) || f.isEnumConstant() || f.isSynthetic() || f.isAnnotationPresent(Deprecated.class)) continue;
            if (!first) out.append(',');
            first = false;
            out.append("{\"name\":").append(str(f.getName())).append(",\"kind\":").append(str(Modifier.isStatic(m) && Modifier.isFinal(m) ? "constant" : "field"));
            out.append(",\"static\":").append(Modifier.isStatic(m)).append(",\"returns\":").append(str(render(f.getGenericType()))).append('}');
        }
        if (!c.isInterface() && !Modifier.isAbstract(c.getModifiers())) {
            Constructor<?>[] constructors = c.getDeclaredConstructors();
            Arrays.sort(constructors, Comparator.comparing(Constructor::toGenericString));
            for (Constructor<?> k : constructors) {
                if (!Modifier.isPublic(k.getModifiers()) || k.isSynthetic() || k.isAnnotationPresent(Deprecated.class)) continue;
                if (!first) out.append(',');
                first = false;
                out.append("{\"name\":\"new\",\"kind\":\"constructor\",\"static\":false");
                params(out, k.getParameters(), k.getGenericParameterTypes(), k.isVarArgs());
                out.append('}');
            }
        }
        Method[] methods = c.getDeclaredMethods();
        Arrays.sort(methods, Comparator.comparing(Method::getName).thenComparing(x -> x.getParameterCount()).thenComparing(Method::toGenericString));
        for (Method x : methods) {
            int m = x.getModifiers();
            if (!Modifier.isPublic(m) || x.isSynthetic() || x.isBridge() || x.isAnnotationPresent(Deprecated.class)) continue;
            if (!first) out.append(',');
            first = false;
            out.append("{\"name\":").append(str(x.getName())).append(",\"kind\":").append(str(c.isAnnotation() ? "attribute" : "method"));
            out.append(",\"static\":").append(Modifier.isStatic(m));
            if (x.getTypeParameters().length > 0) {
                out.append(",\"typeParams\":[");
                join(out, Arrays.stream(x.getTypeParameters()).map(TypeVariable::getName).toList());
                out.append(']');
            }
            out.append(",\"returns\":").append(str(render(x.getGenericReturnType())));
            params(out, x.getParameters(), x.getGenericParameterTypes(), x.isVarArgs());
            out.append('}');
        }
        out.append("]}");
    }

    private static void params(StringBuilder out, Parameter[] ps, Type[] types, boolean varargs) {
        out.append(",\"params\":[");
        for (int i = 0; i < ps.length; i++) {
            if (i > 0) out.append(',');
            String t = render(types.length == ps.length ? types[i] : ps[i].getParameterizedType());
            if (varargs && i == ps.length - 1 && t.endsWith("[]")) t = t.substring(0, t.length() - 2) + "...";
            out.append("{\"type\":").append(str(t));
            if (ps[i].isNamePresent()) out.append(",\"name\":").append(str(ps[i].getName()));
            out.append('}');
        }
        out.append(']');
    }

    /** The type as written in source with simple (nested) class names: Map<String, List<T>>. */
    private static String render(Type t) {
        if (t instanceof Class<?> c) return c.isArray() ? render(c.getComponentType()) + "[]" : simple(c);
        if (t instanceof ParameterizedType p) {
            StringBuilder b = new StringBuilder(render(p.getRawType())).append('<');
            Type[] args = p.getActualTypeArguments();
            for (int i = 0; i < args.length; i++) b.append(i > 0 ? ", " : "").append(render(args[i]));
            return b.append('>').toString();
        }
        if (t instanceof TypeVariable<?> v) return v.getName();
        if (t instanceof GenericArrayType g) return render(g.getGenericComponentType()) + "[]";
        if (t instanceof WildcardType w) {
            if (w.getLowerBounds().length > 0) return "? super " + render(w.getLowerBounds()[0]);
            Type[] up = w.getUpperBounds();
            return up.length == 0 || up[0] == Object.class ? "?" : "? extends " + render(up[0]);
        }
        return t.getTypeName();
    }

    private static String simple(Class<?> c) {
        if (c.isPrimitive()) return c.getName();
        String pkg = c.getPackageName();
        String name = c.getName().substring(pkg.isEmpty() ? 0 : pkg.length() + 1);
        return name.replace('$', '.');
    }

    private static void join(StringBuilder out, List<String> items) {
        for (int i = 0; i < items.size(); i++) out.append(i > 0 ? "," : "").append(str(items.get(i)));
    }

    private static String str(String s) {
        StringBuilder b = new StringBuilder("\"");
        for (char ch : s.toCharArray()) {
            if (ch == '"' || ch == '\\') b.append('\\').append(ch);
            else if (ch < 0x20) b.append(String.format("\\u%04x", (int) ch));
            else b.append(ch);
        }
        return b.append('"').toString();
    }
}
