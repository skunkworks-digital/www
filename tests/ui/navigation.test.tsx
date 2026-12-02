// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import App from '../../src/App';
import { assets } from '../../src/assets/assets';
import { TestIntersectionObserver } from './intersectionObserver';

const enterViewport = () => act(() => TestIntersectionObserver.enterViewport());

beforeEach(() => {
  localStorage.clear();
  document.body.removeAttribute('data-theme');
  window.history.replaceState({}, '', '/');
  vi.stubGlobal('IntersectionObserver', TestIntersectionObserver);
});

afterEach(() => {
  cleanup();
  TestIntersectionObserver.reset();
  vi.unstubAllGlobals();
  document.body.style.overflow = '';
});

describe('public website routes', () => {
  it.each([
    ['/', 'Transforming Businesses Through Digital Innovation'],
    ['/case-studies', 'South African Success Stories'],
    ['/process', 'Our Proven Process'],
    ['/go-to-market', 'Go-To-Market Strategy'],
  ])('renders %s with the existing content and brand logo', (path, heading) => {
    window.history.replaceState({}, '', path);
    const { container } = render(<App />);
    enterViewport();

    expect(screen.getByRole('heading', { name: heading })).toBeTruthy();
    const navbar = screen.getByRole('navigation');
    const logo = within(navbar).getByRole('img', { name: 'Logo' });
    expect(logo.getAttribute('src')).toBe(assets.logo);
    expect(logo.closest('a')?.getAttribute('href')).toBe('/');
    expect(container.querySelector('a a')).toBeNull();
    expect(screen.getByRole('link', { name: 'Skip to main content' }).getAttribute('href'))
      .toBe('#main-content');
  });

  it('navigates from the drawer and restores page scrolling when a link is selected', () => {
    render(<App />);
    enterViewport();

    fireEvent.click(screen.getByRole('button', { name: 'Open Menu' }));
    expect(document.body.style.overflow).toBe('hidden');

    fireEvent.click(screen.getByRole('link', { name: 'Case Studies' }));
    enterViewport();
    expect(window.location.pathname).toBe('/case-studies');
    expect(screen.getByRole('heading', { name: 'South African Success Stories' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open Menu' })).toBeTruthy();
    expect(document.body.style.overflow).toBe('');

    fireEvent.click(within(screen.getByRole('navigation')).getByRole('link', { name: 'Logo' }));
    enterViewport();
    expect(window.location.pathname).toBe('/');
    expect(screen.getByRole('heading', { name: 'Transforming Businesses Through Digital Innovation' }))
      .toBeTruthy();
  });

  it('opens the selected case study and closes it with either close control', () => {
    window.history.replaceState({}, '', '/case-studies');
    render(<App />);
    enterViewport();

    const openStudy = () => fireEvent.click(screen.getAllByRole('button', { name: 'Read Full Case Study' })[0]);
    openStudy();
    expect(screen.getByRole('heading', { name: 'JAMTax Accounting: Digital Transformation', level: 2 }))
      .toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Our Approach' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Close modal' }));
    expect(screen.queryByRole('heading', { name: 'Our Approach' })).toBeNull();

    openStudy();
    fireEvent.click(screen.getByRole('button', { name: 'Close Case Study' }));
    expect(screen.queryByRole('heading', { name: 'Our Approach' })).toBeNull();
  });
});
