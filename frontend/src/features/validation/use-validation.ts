import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../api/client';
import type { components } from '../../api/generated';

type Validation = components['schemas']['InvoiceValidationResult'];

/**
 * Validates invoice data once edits pause for `debounceMs`. The query is keyed on the settled JSON snapshot it posts,
 * so typing does not send a request per keystroke, and the previous result stays visible while the next one loads.
 */
export function useValidation(data: Record<string, unknown> | null, debounceMs = 450) {
  const fingerprint = data ? JSON.stringify(data) : '';
  const [settled, setSettled] = useState(fingerprint);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(fingerprint), debounceMs);
    return () => window.clearTimeout(timer);
  }, [fingerprint, debounceMs]);
  return useQuery({
    queryKey: ['invoice-validation', settled],
    enabled: settled !== '', retry: false, refetchOnWindowFocus: false,
    placeholderData: keepPreviousData,
    // `settled` is already the JSON body of the InvoiceExtractionData being validated.
    queryFn: () => apiRequest<Validation>('/api/validate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: settled }),
  });
}
