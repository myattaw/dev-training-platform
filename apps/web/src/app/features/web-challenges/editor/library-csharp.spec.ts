import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import catalog from './catalog/csharp-api.json';
import { ApiLibrary, type ApiCatalog, setLibraryForTests } from './library';
import { membersAt, membersInScope } from './members';
import { SYMBOLS } from './symbols';

const library = new ApiLibrary(catalog as unknown as ApiCatalog, 'csharp');
beforeAll(() => setLibraryForTests('csharp', library));
afterAll(() => setLibraryForTests('csharp', undefined));

const PATH = 'Controllers/BooksController.cs';
const project = (body: string): Record<string, string> => ({
  [PATH]: `using Books.Models;
using Microsoft.AspNetCore.Mvc;

namespace Books.Controllers;

[ApiController]
[Route("api/books")]
public class BooksController : ControllerBase
{
    public IActionResult Handle(string raw, List<Book> books, IServiceCollection services)
    {
        ${body}
    }
}
`,
  'Models/Book.cs': 'namespace Books.Models;\n\npublic record Book(int Id, string Title);\n',
});

function membersAfter(expression: string): string[] {
  const files = project(`${expression};`);
  const text = files[PATH]!;
  const dot = text.indexOf(`${expression};`) + expression.length - 1;
  return [...new Set(membersAt(files, PATH, dot)?.members.map((m) => m.name) ?? [])];
}

describe('the generated C# catalog', () => {
  it('is the runner image API', () => {
    expect(library.catalog.versions['dotnet']).toMatch(/^10\./);
  });

  it('lists every hand-written C# symbol under its real namespace', () => {
    for (const s of SYMBOLS.csharp) {
      // Qualified: System.Collections.IEnumerable and the generic one share a simple name.
      const t = library.type(`${s.module}.${s.name}`);
      expect(t, s.name).toBeDefined();
      expect(t?.package, s.name).toBe(s.module);
      for (const m of s.members) {
        const statics = library.members(t!.name, true).map((x) => x.name);
        expect(statics, `${s.name}.${m.name}`).toContain(m.name);
      }
    }
  });
});

describe('C# members after a dot', () => {
  it('maps keywords to framework types: string members', () => {
    expect(membersAfter('return raw.')).toEqual(
      expect.arrayContaining(['Trim', 'ToLowerInvariant', 'Length']),
    );
  });

  it('offers LINQ on a list, with the element type applied', () => {
    expect(membersAfter('return books.')).toEqual(
      expect.arrayContaining(['Add', 'Count', 'Where', 'Select', 'FirstOrDefault']),
    );
    expect(membersAfter('return books.First().')).toEqual(expect.arrayContaining(['Id', 'Title']));
  });

  it('offers registration extension methods on IServiceCollection', () => {
    expect(membersAfter('return services.')).toEqual(
      expect.arrayContaining(['AddSingleton', 'AddScoped', 'AddTransient']),
    );
  });

  it('offers the static helpers after Results. and StatusCodes.', () => {
    expect(membersAfter('return Results.')).toEqual(
      expect.arrayContaining(['Ok', 'NotFound', 'Created']),
    );
    expect(membersAfter('return StatusCodes.')).toContain('Status409Conflict');
  });
});

describe('C# members in scope', () => {
  it('includes the ControllerBase helpers a controller inherits', () => {
    const files = project('return ');
    const offset = files[PATH]!.indexOf('return ') + 7;
    const names = membersInScope(files, PATH, offset).map((m) => m.name);
    expect(names).toEqual(
      expect.arrayContaining(['Ok', 'NotFound', 'BadRequest', 'Conflict', 'CreatedAtAction']),
    );
  });
});
