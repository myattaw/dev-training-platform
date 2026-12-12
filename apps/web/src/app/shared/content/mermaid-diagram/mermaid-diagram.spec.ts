import { TestBed } from '@angular/core/testing';
import { finishSvg, MermaidDiagram, mermaidTheme } from './mermaid-diagram';
import { MERMAID_LOADER, type MermaidApi } from './mermaid-loader';

const SOURCE = 'flowchart LR\n  A[Client] --> B[Load balancer]';
const CAPTION = 'The client calls the load balancer.';

/** What Mermaid's render returns, in the shape it uses (its own roles included). */
const svgFor = (id: string): string =>
  `<svg id="${id}" width="100%" xmlns="http://www.w3.org/2000/svg" style="max-width: 800px;" ` +
  `viewBox="0 0 800 200" role="graphics-document document" aria-roledescription="flowchart-v2">` +
  `<g><text>Client</text></g></svg>`;

function fakeMermaid(
  render: MermaidApi['render'] = (id) =>
    Promise.resolve({ svg: svgFor(id), diagramType: 'flowchart-v2' }),
): MermaidApi & {
  initialize: ReturnType<typeof vi.fn>;
  render: ReturnType<typeof vi.fn>;
} {
  return { initialize: vi.fn(), render: vi.fn(render) } as never;
}

async function setup(
  mermaid: MermaidApi | Promise<MermaidApi>,
  source = SOURCE,
  caption = CAPTION,
): Promise<{ el: HTMLElement; settle: () => Promise<void> }> {
  TestBed.configureTestingModule({
    providers: [{ provide: MERMAID_LOADER, useValue: () => Promise.resolve(mermaid) }],
  });
  const fixture = TestBed.createComponent(MermaidDiagram);
  fixture.componentRef.setInput('source', source);
  fixture.componentRef.setInput('caption', caption);
  const settle = async (): Promise<void> => {
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r));
    await fixture.whenStable();
  };
  return { el: fixture.nativeElement as HTMLElement, settle };
}

describe('MermaidDiagram', () => {
  it('shows the caption while Mermaid loads, with no drawing yet', async () => {
    let resolve!: (api: MermaidApi) => void;
    const { el, settle } = await setup(new Promise<MermaidApi>((r) => (resolve = r)));
    await settle();
    expect(el.querySelector('figure figcaption')?.textContent).toBe(CAPTION);
    expect(el.querySelector('svg')).toBeNull();
    expect(el.querySelector('pre')).toBeNull();
    resolve(fakeMermaid());
  });

  it('draws in strict mode and names the SVG by its caption', async () => {
    const mermaid = fakeMermaid();
    const { el, settle } = await setup(mermaid);
    await settle();

    expect(mermaid.initialize).toHaveBeenCalledWith(
      expect.objectContaining({ startOnLoad: false, securityLevel: 'strict', theme: 'default' }),
    );
    expect(mermaid.render).toHaveBeenCalledWith(expect.stringMatching(/^mermaid-diagram-/), SOURCE);
    const svg = el.querySelector('figure .drawing svg');
    expect(svg?.getAttribute('role')).toBe('img');
    expect(svg?.getAttribute('aria-label')).toBe(CAPTION);
    expect(svg?.hasAttribute('aria-roledescription')).toBe(false);
    expect(el.querySelector('figcaption')?.textContent).toBe(CAPTION);
  });

  it('shows the Mermaid source and the caption when drawing fails', async () => {
    const mermaid = fakeMermaid(() => Promise.reject(new Error('Parse error on line 2')));
    const { el, settle } = await setup(mermaid);
    await settle();
    expect(el.querySelector('svg')).toBeNull();
    expect(el.querySelector('pre')?.textContent).toBe(SOURCE);
    expect(el.querySelector('figcaption')?.textContent).toBe(CAPTION);
    expect(el.textContent).toContain('could not be drawn');
  });

  it('shows the source when Mermaid itself cannot be loaded', async () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: MERMAID_LOADER, useValue: () => Promise.reject(new Error('offline')) },
      ],
    });
    const fixture = TestBed.createComponent(MermaidDiagram);
    fixture.componentRef.setInput('source', SOURCE);
    fixture.componentRef.setInput('caption', CAPTION);
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r));
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('pre')?.textContent).toBe(SOURCE);
  });

  it('never turns a caption into markup', async () => {
    const hostile = '"><img src=x onerror="alert(1)">';
    const { el, settle } = await setup(fakeMermaid(), SOURCE, hostile);
    await settle();
    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('svg')?.getAttribute('aria-label')).toBe(hostile);
    expect(el.querySelector('figcaption')?.textContent).toBe(hostile);
  });
});

describe('finishSvg', () => {
  it('replaces Mermaid roles and sets a readable minimum width', () => {
    const out = finishSvg(svgFor('d1'), 'A & B');
    expect(out).toContain('role="img" aria-label="A &amp; B"');
    expect(out).not.toContain('graphics-document');
    expect(out).toContain('style="min-width: 520px; max-width: 800px;"');
  });

  it('keeps small diagrams at their own width', () => {
    const out = finishSvg('<svg viewBox="0 0 300 100"><g/></svg>', 'Small');
    expect(out).toContain('style="min-width: 300px;"');
  });
});

describe('mermaidTheme', () => {
  it('follows the color scheme the app declares', () => {
    expect(mermaidTheme('light', true)).toBe('default');
    expect(mermaidTheme('dark', false)).toBe('dark');
    expect(mermaidTheme('light dark', true)).toBe('dark');
    expect(mermaidTheme('light dark', false)).toBe('default');
    expect(mermaidTheme('only light', true)).toBe('default');
    expect(mermaidTheme('normal', true)).toBe('default');
  });
});
