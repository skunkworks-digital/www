// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '../../src/context/ThemeContext';
import { useTheme } from '../../src/context/useTheme';

function ThemeControls() {
  const { theme, toggleTheme } = useTheme();
  return (
    <>
      <output aria-label="Current theme">{theme}</output>
      <button onClick={toggleTheme}>Toggle theme</button>
    </>
  );
}

beforeEach(() => {
  localStorage.clear();
  document.body.removeAttribute('data-theme');
});

afterEach(cleanup);

describe('theme preferences', () => {
  it('starts with the light theme when there is no saved preference', () => {
    render(<ThemeProvider><ThemeControls /></ThemeProvider>);

    expect(screen.getByLabelText('Current theme').textContent).toBe('light');
  });

  it('restores a saved theme to the provider and page', () => {
    localStorage.setItem('theme', 'dark');

    render(<ThemeProvider><ThemeControls /></ThemeProvider>);

    expect(screen.getByLabelText('Current theme').textContent).toBe('dark');
    expect(document.body.getAttribute('data-theme')).toBe('dark');
  });

  it('updates the page and persists both directions of the toggle', () => {
    render(<ThemeProvider><ThemeControls /></ThemeProvider>);

    fireEvent.click(screen.getByRole('button', { name: 'Toggle theme' }));
    expect(screen.getByLabelText('Current theme').textContent).toBe('dark');
    expect(document.body.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem('theme')).toBe('dark');

    fireEvent.click(screen.getByRole('button', { name: 'Toggle theme' }));
    expect(screen.getByLabelText('Current theme').textContent).toBe('light');
    expect(document.body.getAttribute('data-theme')).toBe('light');
    expect(localStorage.getItem('theme')).toBe('light');
  });
});
