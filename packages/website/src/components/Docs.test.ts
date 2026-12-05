import * as fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { render } from '../entry-ssg';
import { DOC_ENTRIES, DOC_INDEX_ID, DOC_REDIRECTS, docFile } from '../routes';

// Resolve relative to this file so it works regardless of cwd
const DOCS_DIR = path.resolve(import.meta.dirname, '../../../../docs');

// Convert heading text to slug (same logic as Docs.tsx)
function createHeadingId(text: string): string {
  return text
    .toLowerCase()
    .replaceAll(/[^\w\s-]/g, '')
    .replaceAll(/\s+/g, '-')
    .replaceAll(/-{2,}/g, '-')
    .replaceAll(/^-|-$/g, '');
}

// Extract all headings from markdown content
function extractHeadings(content: string): string[] {
  const headings: string[] = [];
  // Handle both Unix and Windows line endings
  const lines = content.split(/\r?\n/);

  for (const line of lines) {
    const match = /^#{1,6}\s+(.+)/.exec(line);
    if (match) {
      headings.push(createHeadingId(match[1]!.trim()));
    }
  }

  return headings;
}

// Extract all markdown links from content
function extractLinks(content: string): { href: string; line: number; text: string }[] {
  const links: { href: string; line: number; text: string }[] = [];
  const lines = content.split('\n');

  for (const [i, line] of lines.entries()) {
    const regex = /\[([^\]]+)\]\(([^)]+)\)/g;
    let match;
    while ((match = regex.exec(line)) !== null) {
      links.push({ href: match[2]!, line: i + 1, text: match[1]! });
    }
  }

  return links;
}

// Get all markdown files in docs/
function getDocFiles(): string[] {
  const files = fs.readdirSync(DOCS_DIR);
  return files.filter((f) => f.endsWith('.md'));
}

describe('Docs sidebar completeness', () => {
  it('every doc file in docs/ is an entry in DOC_ENTRIES', () => {
    const listed = new Set(DOC_ENTRIES.map((e) => docFile(e.id)));
    const missing = getDocFiles().filter((f) => !listed.has(f));

    expect(missing, `Docs not in DOC_ENTRIES: ${missing.join(', ')}`).toEqual([]);
  });

  it('docs/README.md links every entry, in DOC_ENTRIES order', () => {
    const content = fs.readFileSync(path.join(DOCS_DIR, 'README.md'), 'utf8');
    const linked = extractLinks(content)
      .map((l) => l.href.split('#')[0]!)
      .filter((href) => href.endsWith('.md'));
    const listed = DOC_ENTRIES.filter((e) => e.id !== DOC_INDEX_ID).map((e) => docFile(e.id));

    expect(linked).toEqual(listed);
  });
});

describe('Docs links', () => {
  const docFiles = getDocFiles();

  for (const file of docFiles) {
    const content = fs.readFileSync(path.join(DOCS_DIR, file), 'utf8');
    const links = extractLinks(content);

    // Filter to only internal links
    const internalLinks = links.filter(
      (link) => !link.href.startsWith('http://') && !link.href.startsWith('https://')
    );

    // Skip files with no internal links
    if (internalLinks.length === 0) {
      continue;
    }

    describe(file, () => {
      for (const link of internalLinks) {
        it(`line ${link.line}: "${link.text}" -> ${link.href}`, () => {
          const [mdPath, section] = link.href.split('#') as [string, string | undefined];

          // Check if target .md file exists
          if (mdPath.endsWith('.md')) {
            const targetFile = path.join(DOCS_DIR, mdPath);
            expect(fs.existsSync(targetFile), `File not found: ${mdPath}`).toBe(true);

            // Check if section anchor exists in target file
            if (section !== undefined && section !== '') {
              const targetContent = fs.readFileSync(targetFile, 'utf8');
              const headings = extractHeadings(targetContent);
              expect(
                headings.includes(section),
                `Section "#${section}" not found in ${mdPath}. Available: ${headings.join(', ')}`
              ).toBe(true);
            }
          } else if (mdPath === '' && section !== undefined && section !== '') {
            // Internal anchor link like #some-section
            const headings = extractHeadings(content);
            expect(
              headings.includes(section),
              `Section "#${section}" not found in ${file}. Available: ${headings.join(', ')}`
            ).toBe(true);
          }
        });
      }
    });
  }
});

describe('Docs SSG .md link transformation', () => {
  it('SSG output has no raw .md links — all transformed to /docs/ paths', async () => {
    const html = await render('/docs');
    const mdLinks = html.match(/href="[^"]*\.md[^"]*"/g);
    expect(mdLinks, `Found raw .md links in SSG output: ${mdLinks?.join(', ')}`).toBeNull();
  });

  it('/docs/ renders docs/README.md, not a copy of another doc', async () => {
    const html = await render('/docs');
    expect(html).toContain('<h1>Ingglish in Five Minutes</h1>');
    expect(html).toContain('href="/docs/design-decisions/"');
    expect(html).toContain('href="/docs/api-reference/"');
    expect(html).not.toContain('href="/docs/index/"');
  });

  it('the sidebar groups docs under each section heading once, in order', async () => {
    const html = await render('/docs');
    const headers = [...html.matchAll(/class="docs-section-header">([^<]*)</g)].map((m) => m[1]);
    const sections = DOC_ENTRIES.map((e) => e.section).filter((s, i, all) => s !== all[i - 1]);
    expect(headers).toEqual(sections.map((s) => s.replaceAll('&', '&amp;')));
  });

  it('SSG output contains /docs/ links with correct paths', async () => {
    const html = await render('/docs');
    // design-decisions.md is referenced from multiple docs
    expect(html).toContain('href="/docs/design-decisions/"');
  });

  it('SSG output preserves fragment identifiers in transformed links', async () => {
    const html = await render('/docs/design-decisions');
    // Check for a link with fragment (e.g. phoneme-mapping.md#some-section)
    const fragLink = /href="\/docs\/[^"][^"#]*#[^"]+"/.exec(html);
    expect(fragLink, 'Expected at least one /docs/ link with fragment').not.toBeNull();
  });
});

describe('Docs redirect stubs', () => {
  const withRedirect = async (target: string): Promise<string> => {
    DOC_REDIRECTS['old-page'] = target;
    try {
      return await render('/docs/old-page');
    } finally {
      delete DOC_REDIRECTS['old-page'];
    }
  };

  it.each([
    ['metrics', '/docs/metrics/'],
    ['metrics#terms', '/docs/metrics/#terms'],
    ['index', '/docs/'],
  ])('a removed doc pointing at %s says where it went (%s)', async (target, href) => {
    const html = await withRedirect(target);
    expect(html).toContain('This page has moved');
    expect(html).toContain(`href="${href}"`);
    expect(html).not.toContain('docs-sidebar');
  });

  it('an unknown doc id falls back to the start page', async () => {
    const html = await render('/docs/never-existed');
    expect(html).toContain('<h1>Ingglish in Five Minutes</h1>');
  });
});
