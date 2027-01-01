import React from 'react';
import { render, screen } from '@testing-library/react';
import MarkdownRenderer from '../../components/MarkdownRenderer';
import {
  addHeadingIds, countHeadings, extractTableOfContents, flattenTOC, generateHeadingId, getFirstHeading,
} from '../../lib/tableOfContents';

describe('MarkdownRenderer', () => {
  it('should render markdown content with heading IDs', () => {
    const content = `
# Main Title
## Section One
### Subsection
## Section Two
Some content here.
    `;

    const { container } = render(
      <MarkdownRenderer content={content} className="test-class" />
    );

    // Check that headings have proper IDs
    expect(container.querySelector('#main-title')).toBeInTheDocument();
    expect(container.querySelector('#section-one')).toBeInTheDocument();
    expect(container.querySelector('#subsection')).toBeInTheDocument();
    expect(container.querySelector('#section-two')).toBeInTheDocument();

    // Check that wrapper has correct class
    expect(container.firstChild).toHaveClass('test-class');
  });

  it('should handle special characters in headings', () => {
    const content = `
# Hello, World! & Special Characters?
## Section with "Quotes" and 'Apostrophes'
### 100% Coverage & Success!
    `;

    const { container } = render(
      <MarkdownRenderer content={content} />
    );

    // Check that special characters are properly handled in IDs
    expect(container.querySelector('#hello-world-special-characters')).toBeInTheDocument();
    expect(container.querySelector('#section-with-quotes-and-apostrophes')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3 })).toHaveAttribute('id', '100-coverage-success');
  });

  it('should render empty content gracefully', () => {
    const { container } = render(
      <MarkdownRenderer content="" />
    );

    expect(container.firstChild).toBeInTheDocument();
  });

  it('renders the same focus targets as the article TOC, ignoring code examples', () => {
    const content = [
      '# Start', '## A **bold** title', '### More', '#### More', '##### More 2',
      '###### 中文', '```md', '# Not a section', '```', '## End',
    ].join('\n');
    const toc = flattenTOC(extractTableOfContents(content));
    expect(toc.map(item => item.id)).toEqual([
      'start', 'a-bold-title', 'more', 'more-2', 'more-2-2', 'section', 'end',
    ]);
    render(<MarkdownRenderer content={content} />);
    const headings = screen.getAllByRole('heading');
    expect(headings).toHaveLength(toc.length);
    toc.forEach(({ id, title, level }, index) => {
      const heading = headings[index];
      expect(heading.tagName).toBe(`H${level}`);
      expect(heading).toHaveTextContent(title);
      expect(heading).toHaveAttribute('id', id);
      expect(heading).toHaveAttribute('tabindex', '-1');
    });
  });

  it('omits the TOC when there are no article headings', () => {
    for (const text of ['', 'Just a paragraph.']) {
      expect(extractTableOfContents(text)).toEqual([]);
      expect(addHeadingIds(text)).toBe(text);
      expect(countHeadings(text)).toBe(0);
      expect(getFirstHeading(text)).toBeNull();
    }
  });

  it('keeps existing anchors on plain Markdown headings', () => {
    const text = '# First!\n## Second heading';
    expect(generateHeadingId('First!')).toBe('first');
    expect(getFirstHeading(text)).toBe('First!');
    expect(countHeadings(text)).toBe(2);
    expect(addHeadingIds(text)).toBe('# First! {#first}\n## Second heading {#second-heading}');
    expect(flattenTOC(extractTableOfContents(text)).map(item => item.id))
      .toEqual(['first', 'second-heading']);
  });
});
