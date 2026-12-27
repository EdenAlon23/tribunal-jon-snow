import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Layout } from '../components/Layout';

const show = () => render(<MemoryRouter><Layout /></MemoryRouter>);
const light = () => document.querySelector('[data-firelight]')?.getAttribute('data-firelight');
const hide = (hidden: boolean) => act(() => {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden);
  document.dispatchEvent(new Event('visibilitychange'));
});

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe('the firelight', () => {
  it('AC-29 moves until the visitor stops it, and the choice outlives the page', () => {
    const { unmount } = show();
    expect(light()).toBe('moving');
    fireEvent.click(screen.getByRole('button', { name: 'Stop the firelight' }));
    expect(light()).toBe('still');
    unmount();
    show();
    expect(light()).toBe('still');
    fireEvent.click(screen.getByRole('button', { name: 'Start the firelight' }));
    expect(light()).toBe('moving');
  });

  it('AC-29 stands still in a hidden tab and goes on afterwards, but not when it was stopped', () => {
    show();
    hide(true);
    expect(light()).toBe('still');
    hide(false);
    expect(light()).toBe('moving');
    fireEvent.click(screen.getByRole('button'));
    hide(true);
    hide(false);
    expect(light()).toBe('still');
  });

  it('AC-29 can be stopped when the browser refuses to store anything', () => {
    const refuse = () => { throw new DOMException('denied', 'SecurityError'); };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse);
    show();
    expect(light()).toBe('moving');
    fireEvent.click(screen.getByRole('button', { name: 'Stop the firelight' }));
    expect(light()).toBe('still');
  });

  it('AC-29 the hall is hidden from a screen reader and holds nothing to press or to read', () => {
    show();
    const hall = document.querySelector('.stone-hall');
    expect(hall?.getAttribute('aria-hidden')).toBe('true');
    expect(hall?.textContent).toBe('');
    expect(hall?.querySelector('a, button, input, [tabindex]')).toBeNull();
  });
});
