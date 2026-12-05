import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { apiRequest } from '../../api/client';
import { useValidation } from './use-validation';

vi.mock('../../api/client', () => ({ apiRequest: vi.fn() }));
const request = vi.mocked(apiRequest);
const needsReview = { status: 'needs_review', issues: [] };
const valid = { status: 'valid', issues: [] };

function renderValidation(data: Record<string, unknown>) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return renderHook(({ value }) => useValidation(value), { initialProps: { value: data }, wrapper });
}
const flush = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); request.mockReset(); });

describe('useValidation', () => {
  it('posts only after typing pauses and keeps the previous result while the next one loads', async () => {
    const responses: ((value: unknown) => void)[] = [];
    request.mockImplementation(() => new Promise((resolve) => { responses.push(resolve as (value: unknown) => void); }));
    const body = (call: number) => request.mock.calls[call]?.[1]?.body;

    const { result, rerender } = renderValidation({ invoice_number: 'CI-1' });
    await flush();
    expect(request).toHaveBeenCalledTimes(1);
    expect(body(0)).toBe(JSON.stringify({ invoice_number: 'CI-1' }));
    await act(async () => { responses[0]!(needsReview); await vi.advanceTimersByTimeAsync(0); });
    expect(result.current.data).toEqual(needsReview);

    for (const value of ['CI-12', 'CI-123', 'CI-1234']) {
      rerender({ value: { invoice_number: value } });
      await flush(200);
    }
    expect(request).toHaveBeenCalledTimes(1);
    expect(result.current.isPending).toBe(false);
    expect(result.current.data).toEqual(needsReview);

    await flush(450);
    expect(request).toHaveBeenCalledTimes(2);
    expect(body(1)).toBe(JSON.stringify({ invoice_number: 'CI-1234' }));
    expect(result.current.isPending).toBe(false);
    expect(result.current.isPlaceholderData).toBe(true);
    expect(result.current.data).toEqual(needsReview);

    await act(async () => { responses[1]!(valid); await vi.advanceTimersByTimeAsync(0); });
    expect(result.current.isPlaceholderData).toBe(false);
    expect(result.current.data).toEqual(valid);
    await flush(1000);
    expect(request).toHaveBeenCalledTimes(2);
  });
});
