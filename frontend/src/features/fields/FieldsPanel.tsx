import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, CircleHelp, Copy, MapPinOff, Search, TriangleAlert } from 'lucide-react';
import type { Field } from '../../model/view-model';
import { confidenceBand } from '../../model/confidence';
import { useUiStore } from '../../store/ui-store';

const sections: { name: string; keys: string[] }[] = [
  { name: 'Document', keys: ['document_type', 'invoice_number', 'invoice_date'] },
  { name: 'Parties', keys: ['buyer_name', 'buyer_address', 'exporter_name', 'exporter_address', 'consignee_name', 'consignee_address', 'notify_party_name', 'notify_party_address'] },
  { name: 'Shipping', keys: ['country_of_origin', 'country_of_final_destination', 'port_of_loading', 'port_of_discharge', 'final_destination', 'shipping_marks'] },
  { name: 'Terms', keys: ['terms_of_delivery_and_payment', 'payment_terms', 'incoterms', 'currency', 'amount_in_words'] },
  { name: 'Weights', keys: ['net_weight', 'gross_weight', 'weight_unit'] },
  { name: 'Totals', keys: [] },
  { name: 'Line items', keys: [] },
];
const displayValue = (value: unknown) => value === null || value === undefined ? '' : String(value);

export function FieldsPanel({ fields }: { fields: Record<string, Field> }) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState<string | null>(null);
  const { selectedPath, focusOnSelect, select, hover, search, setSearch, filter, setFilter, edits, edit, revert, cycleCandidate, activeCandidates, undo, redo } = useUiStore();
  useEffect(() => {
    if (!selectedPath) return;
    const node = Array.from(document.querySelectorAll<HTMLElement>('[data-field-path]')).find((item) => item.dataset.fieldPath === selectedPath);
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    node?.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
    // J/K selection keeps focus where it is; clicks on the document or a field label move focus into the input.
    if (!focusOnSelect) return;
    const input = node?.querySelector<HTMLInputElement>('[data-field-input]');
    if (input && document.activeElement !== input) input.focus({ preventScroll: true });
  }, [selectedPath, focusOnSelect]);
  const groups = useMemo(() => {
    const all = Object.values(fields);
    const consumed = new Set<string>();
    const result = sections.map((section) => {
      let items = section.keys.length ? section.keys.flatMap((key) => all.filter((f) => f.path === key)) : all.filter((f) => section.name === 'Line items' ? f.path.startsWith('line_items[') : !f.path.startsWith('line_items[') && !sections.some((s) => s.keys.includes(f.path)));
      items = items.filter((f) => { if (consumed.has(f.path)) return false; consumed.add(f.path); return true; });
      const query = search.trim().toLowerCase();
      items = items.filter((f) => (!query || `${f.label} ${f.path} ${displayValue(f.value)}`.toLowerCase().includes(query)) && (filter === 'all' || filter === 'needs-review' && (f.confidence?.toLowerCase() === 'low' || f.status !== 'located') || filter === 'edited' && f.path in edits || filter === 'unavailable' && f.status !== 'located'));
      return { ...section, items };
    }).filter((s) => s.items.length);
    const leftovers = all.filter((f) => !consumed.has(f.path));
    if (leftovers.length) result.push({ name: 'Other fields', keys: [], items: leftovers });
    return result;
  }, [fields, search, filter, edits]);
  const focusField = (field: Field) => select(field.path);
  const copy = async (field: Field) => { await navigator.clipboard?.writeText(displayValue(edits[field.path] ?? field.value)); setCopied(field.path); window.setTimeout(() => setCopied(null), 1000); };
  return <section className="flex h-full min-h-0 flex-col bg-white dark:bg-[#17201d]" aria-label="Extracted invoice fields">
    <div className="shrink-0 border-b border-black/5 bg-white p-4 dark:border-white/10 dark:bg-[#17201d]">
      <div className="flex items-center justify-between"><div><p className="text-xs font-semibold uppercase tracking-[.16em] text-forest">Review extraction</p><h2 className="mt-1 text-lg font-semibold">Invoice fields</h2></div><div className="flex gap-1"><button className="rounded-lg p-2 hover:bg-black/5 disabled:opacity-40" aria-label="Undo edit" title="Undo" disabled={!useUiStore.getState().past.length} onClick={undo}>↶</button><button className="rounded-lg p-2 hover:bg-black/5 disabled:opacity-40" aria-label="Redo edit" title="Redo" disabled={!useUiStore.getState().future.length} onClick={redo}>↷</button></div></div>
      <div className="relative mt-4"><Search className="absolute left-3 top-2.5 h-4 w-4 text-black/40" /><input aria-label="Search fields" className="w-full rounded-lg border border-black/10 bg-paper py-2 pl-9 pr-3 text-sm dark:border-white/10 dark:bg-black/20" placeholder="Search fields…" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
      <div className="mt-3 flex gap-1 overflow-x-auto pb-1" role="group" aria-label="Filter fields">{(['all', 'needs-review', 'edited', 'unavailable'] as const).map((f) => <button key={f} onClick={() => setFilter(f)} className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium ${filter === f ? 'bg-forest text-white' : 'bg-black/5 text-black/65 hover:bg-black/10 dark:bg-white/10 dark:text-white/70'}`}>{f === 'all' ? 'All' : f === 'needs-review' ? 'Needs review' : f[0].toUpperCase() + f.slice(1)}</button>)}</div>
    </div>
    <div data-fields-scroll className="min-h-0 flex-1 overflow-auto overscroll-contain px-4 pb-8">
      {groups.length === 0 && <div className="py-12 text-center text-sm text-black/50">No fields match this view.</div>}
      {groups.map((section) => <div key={section.name} className="border-b border-black/5 py-2 dark:border-white/10">
        <button className="flex w-full items-center justify-between py-2 text-left" aria-expanded={open[section.name] !== false} onClick={() => setOpen((s) => ({ ...s, [section.name]: s[section.name] === false }))}><span className="text-sm font-semibold">{section.name}<span className="ml-2 text-xs font-normal text-black/40">{section.items.filter((f) => f.status !== 'located' || f.confidence?.toLowerCase() === 'low').length}</span></span><ChevronDown className={`h-4 w-4 transition-transform ${open[section.name] === false ? '-rotate-90' : ''}`} /></button>
        {open[section.name] !== false && section.name === 'Line items' && <div className="overflow-x-auto pb-2"><table className="w-full min-w-[640px] border-collapse text-left text-xs"><thead className="sticky top-0 z-[1] bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500 dark:bg-[#202a26]"><tr><th className="px-2 py-2">Field</th><th className="px-2 py-2">Value</th><th className="px-2 py-2">Confidence</th><th className="px-2 py-2">Source</th><th className="px-2 py-2">Copy</th></tr></thead><tbody className="divide-y divide-black/5 dark:divide-white/10">{section.items.map((field) => { const isEdited = field.path in edits; const value = edits[field.path] ?? field.value; const band = confidenceBand(field.confidence); const ConfidenceIcon = band === 'high' ? CircleCheck : band === 'unknown' ? CircleHelp : TriangleAlert; const candidateCount = field.candidates.length; const candidateIndex = activeCandidates[field.path] ?? 0; return <tr key={field.path} data-field-path={field.path} aria-current={selectedPath === field.path ? 'true' : undefined} onMouseEnter={() => hover(field.path)} className={`${selectedPath === field.path ? 'bg-mint/55 dark:bg-forest/15' : 'hover:bg-black/[.025] dark:hover:bg-white/[.025]'}`}><td className="px-2 py-2 font-medium">{field.label}</td><td className="px-2 py-2"><input data-field-input aria-label={field.label} value={displayValue(value)} placeholder="Not found" onFocus={() => select(field.path)} onChange={(event) => edit(field, event.target.value)} className="w-full min-w-28 rounded-md border border-black/10 bg-white px-2 py-1.5 text-xs dark:border-white/10 dark:bg-black/20" />{isEdited && <span className="mt-1 flex items-center gap-1 text-[10px] font-medium text-amber dark:text-amber-300">Edited locally, not saved <button onClick={() => revert(field)} className="underline">Revert</button></span>}</td><td className="whitespace-nowrap px-2 py-2"><span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 font-semibold ${band === 'high' ? 'bg-forest/10 text-forest' : band === 'medium' ? 'bg-amber/10 text-amber dark:text-amber-300' : band === 'low' ? 'bg-red-50 text-red-700' : 'bg-black/5 text-black/50'}`} aria-label={`Confidence ${field.confidence ?? 'unavailable'}`}><ConfidenceIcon size={12}/>{field.confidence ?? 'No score'}</span></td><td className="px-2 py-2"><span title={field.reason ?? (field.status === 'ambiguous' ? 'Choose the matching source location' : field.status === 'located' ? 'Source location available' : 'No source evidence')} className="inline-flex items-center gap-1">{field.status === 'unavailable' ? `No location (${(field.reason ?? 'no_evidence').replaceAll('_', ' ')})` : field.status === 'ambiguous' ? `${candidateCount} possible locations` : 'Located'}{field.status === 'ambiguous' && <span className="inline-flex"><button aria-label="Previous location candidate" disabled={candidateIndex <= 0} onClick={() => cycleCandidate(field.path, -1)}>‹</button><button aria-label="Next location candidate" disabled={candidateIndex >= candidateCount - 1} onClick={() => cycleCandidate(field.path, 1)}>›</button></span>}</span></td><td className="px-2 py-2"><button aria-label={`Copy ${field.label}`} onClick={() => void copy(field)} className="rounded p-1 text-black/45 hover:bg-black/5"><Copy size={13}/></button></td></tr>; })}</tbody></table></div>}
        {open[section.name] !== false && section.name !== 'Line items' && <div className="space-y-2 pb-2">{section.items.map((field) => {
          const isEdited = field.path in edits; const value = edits[field.path] ?? field.value; const active = selectedPath === field.path;
          const band = confidenceBand(field.confidence); const ConfidenceIcon = band === 'high' ? CircleCheck : band === 'unknown' ? CircleHelp : TriangleAlert; const candidateCount = field.candidates.length; const candidateIndex = activeCandidates[field.path] ?? 0;
          return <article key={field.path} data-field-path={field.path} aria-current={active ? 'true' : undefined} className={`rounded-xl border p-3 transition-colors ${active ? 'border-forest/50 bg-mint/50 dark:bg-forest/15' : 'border-black/5 hover:border-black/15 dark:border-white/10'}`} onMouseEnter={() => hover(field.path)}>
            <div className="mb-2 flex items-center justify-between gap-2"><button className="flex min-w-0 items-center gap-1.5 text-left text-xs font-semibold text-black/70 dark:text-white/75" onClick={() => focusField(field)}><span className="truncate">{field.label}</span>{field.status === 'located' ? <MapPinOff className="h-3.5 w-3.5 rotate-180 text-forest" aria-label="Located on document" /> : field.status === 'ambiguous' ? <TriangleAlert className="h-3.5 w-3.5 text-amber dark:text-amber-300" aria-label="Ambiguous location" /> : <MapPinOff className="h-3.5 w-3.5 text-black/35" aria-label="No location" />}</button><div className="flex shrink-0 items-center gap-1.5"><span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${band === 'high' ? 'bg-forest/10 text-forest' : band === 'medium' ? 'bg-amber/10 text-amber dark:text-amber-300' : band === 'low' ? 'bg-red-50 text-red-700' : 'bg-black/5 text-black/50'}`} aria-label={`Confidence ${field.confidence ?? 'unavailable'}`}><ConfidenceIcon size={12}/>{field.confidence ?? 'No score'}</span><button onClick={() => void copy(field)} aria-label={`Copy ${field.label}`} className="rounded p-1 text-black/45 hover:bg-black/5"><Copy className="h-3.5 w-3.5" />{copied === field.path && <span className="sr-only">Copied</span>}</button></div></div>
            <input data-field-input aria-label={field.label} value={displayValue(value)} placeholder="Not found" onFocus={() => focusField(field)} onChange={(e) => edit(field, e.target.value)} className="w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-sm outline-none transition focus:border-forest dark:border-white/10 dark:bg-black/20" />
            <div className="mt-2 flex min-h-5 items-center justify-between gap-2 text-[11px] text-black/50 dark:text-white/50">{isEdited ? <span className="flex items-center gap-1 font-medium text-amber dark:text-amber-300"><Check className="h-3 w-3" />Edited locally, not saved <button className="underline" onClick={() => revert(field)}>Revert</button></span> : field.status === 'unavailable' ? <span title={field.reason ?? 'No source evidence'}>No location found ({(field.reason ?? 'no evidence').replaceAll('_', ' ')})</span> : field.status === 'ambiguous' ? <span>{candidateCount} possible locations</span> : <span>{field.raw && field.raw !== displayValue(field.value) ? `Printed as “${field.raw}”` : 'Located in source'}</span>}{field.status === 'ambiguous' && <span className="flex items-center gap-1"><button aria-label="Previous location candidate" disabled={candidateIndex <= 0} onClick={() => cycleCandidate(field.path, -1)} className="rounded disabled:opacity-30"><ChevronLeft className="h-4 w-4" /></button>{candidateIndex + 1} / {candidateCount}<button aria-label="Next location candidate" disabled={candidateIndex >= candidateCount - 1} onClick={() => cycleCandidate(field.path, 1)} className="rounded disabled:opacity-30"><ChevronRight className="h-4 w-4" /></button></span>}</div>
          </article>;
        })}</div>}
      </div>)}
      <p className="mt-4 rounded-lg bg-amber/10 p-3 text-xs leading-relaxed text-amber dark:text-amber-300">Edits stay in this browser session and are not stored on the server.</p>
    </div>
  </section>;
}
