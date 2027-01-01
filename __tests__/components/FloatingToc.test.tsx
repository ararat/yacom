import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import FloatingToc from '../../components/FloatingToc';
import TableOfContents from '../../components/TableOfContents';

const child = { id: 'details', title: 'Details', level: 2 };
const toc = [{ id: 'intro', title: 'Intro', level: 1, children: [child] }];

function renderArticle() {
  const user = userEvent.setup();
  render(
    <>
      <FloatingToc toc={toc} />
      <h1 id="intro" tabIndex={-1}>Intro</h1>
      <h2 id="details" tabIndex={-1}>Details</h2>
      <a href="#intro">Next link</a>
    </>
  );
  const toggle = screen.getByRole('button', { name: 'Table of contents' });
  const panel = document.getElementById('floating-toc');
  toggle.focus();
  return { user, toggle, panel };
}

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

it('tabs into the open TOC and resumes reading at the chosen heading', async () => {
  const { user, toggle, panel } = renderArticle();
  expect(panel).toHaveAttribute('inert');
  await user.keyboard('{Enter}');
  expect(panel).not.toHaveAttribute('inert');
  await user.tab();
  expect(screen.getByRole('button', { name: 'Go to Intro' })).toHaveFocus();
  await user.tab();
  const details = screen.getByRole('button', { name: 'Go to Details' });
  expect(details).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(screen.getByRole('heading', { name: 'Details' })).toHaveFocus();
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  expect(panel).toHaveAttribute('inert');
  expect(details).toHaveAttribute('aria-current', 'location');
  expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  await user.tab();
  expect(screen.getByRole('link')).toHaveFocus();
});

it('returns focus on Escape and lets the reader tab or click away', async () => {
  const { user, toggle } = renderArticle();
  await user.keyboard(' ');
  await user.tab();
  await user.keyboard('{Escape}');
  expect(toggle).toHaveFocus();
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await user.click(toggle);
  await user.tab();
  await user.tab();
  await user.tab();
  expect(screen.getByRole('link')).toHaveFocus();
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await user.click(toggle);
  await user.click(screen.getByRole('heading', { name: 'Intro' }));
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

it('only offers Back to top after scrolling on a page without a TOC', () => {
  render(<FloatingToc toc={[]} />);
  const top = screen.getByRole('button');
  expect(top).toHaveAttribute('inert');
  const initial = window.scrollY;
  try {
    window.scrollY = window.innerHeight;
    fireEvent.scroll(window);
    expect(top).not.toHaveAttribute('inert');
    fireEvent.click(top);
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  } finally {
    window.scrollY = initial;
  }
});

it('keeps a collapsed inline TOC inert and leaves missing targets alone', () => {
  const warning = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const { rerender } = render(<TableOfContents defaultCollapsed toc={[]} />);
  expect(screen.queryByRole('navigation')).toBeNull();
  rerender(<TableOfContents defaultCollapsed toc={[{ ...child, level: 7 }]} />);
  const content = document.getElementById('toc-content');
  expect(content).toHaveAttribute('inert');
  fireEvent.click(screen.getByRole('button', { name: 'Table of Contents' }));
  expect(content).not.toHaveAttribute('inert');
  fireEvent.click(screen.getByRole('button', { name: 'Go to Details' }));
  expect(warning).toHaveBeenCalledWith(expect.stringContaining('details'));
});

it('updates the current location after scrolling settles and disconnects on unmount', () => {
  jest.useFakeTimers();
  const observer = {
    observe: jest.fn(), disconnect: jest.fn(), unobserve: jest.fn(), takeRecords: () => [],
    root: null, rootMargin: '', thresholds: [],
  };
  const createObserver = jest.spyOn(window, 'IntersectionObserver')
    .mockImplementation(() => observer);
  const { unmount } = render(
    <>
      <TableOfContents toc={toc} />
      <h1 id="intro" tabIndex={-1}>Intro</h1>
    </>
  );
  const heading = screen.getByRole('heading');
  expect(observer.observe).toHaveBeenCalledWith(heading);
  const button = screen.getByRole('button', { name: 'Go to Intro' });
  const rect = heading.getBoundingClientRect();
  const notify = (isIntersecting: boolean) => act(() => {
    createObserver.mock.calls[0][0]([{
      isIntersecting, target: heading, boundingClientRect: rect, intersectionRect: rect,
      rootBounds: null, time: 0, intersectionRatio: isIntersecting ? 1 : 0,
    }], observer);
  });
  fireEvent.scroll(window);
  notify(true);
  expect(button).not.toHaveAttribute('aria-current');
  act(() => jest.runOnlyPendingTimers());
  notify(false);
  expect(button).not.toHaveAttribute('aria-current');
  notify(true);
  expect(button).toHaveAttribute('aria-current', 'location');
  fireEvent.click(button);
  expect(heading).toHaveFocus();
  unmount();
  expect(observer.disconnect).toHaveBeenCalled();
});
