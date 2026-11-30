// Каталоги Души: Порчи, Недуги, Расстройства, Проявления (data/catalog/*.json).
import type { AilmentRef, CatalogFile, DisorderRef, ManifestationRef, SoulPart, TaintRef } from './types';
import taintsFile from './catalog/taints.json';
import ailmentsFile from './catalog/ailments.json';
import disordersFile from './catalog/disorders.json';
import manifestationsFile from './catalog/manifestations.json';

export const TAINTS = (taintsFile as CatalogFile<TaintRef>).entries;
export const AILMENTS = (ailmentsFile as CatalogFile<AilmentRef>).entries;
export const DISORDERS = (disordersFile as CatalogFile<DisorderRef>).entries;
export const MANIFESTATIONS = (manifestationsFile as CatalogFile<ManifestationRef>).entries;

const byId = <T extends { id: string }>(list: T[]) => Object.fromEntries(list.map(e => [e.id, e])) as Record<string, T>;
export const TAINT_BY_ID = byId(TAINTS);
export const AILMENT_BY_ID = byId(AILMENTS);
export const DISORDER_BY_ID = byId(DISORDERS);

/** Порчи, которые занимают клетки этой части. */
export const taintsOf = (part: SoulPart) => TAINTS.filter(t => t.parts.includes(part));
/** Недуги части. Решимость Недугов не имеет. */
export const ailmentsOf = (part: SoulPart) => AILMENTS.filter(a => a.part === part);
export const disordersOf = (part: SoulPart) => DISORDERS.filter(d => d.part === part);
export const manifestationOf = (part: SoulPart) => MANIFESTATIONS.find(m => m.part === part);
