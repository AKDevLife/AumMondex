/** Core domain types. Storage-agnostic: no I/O details here. */
export type FieldValue = string | number | boolean | string[] | null;
export type EntryStatus = 'draft' | 'published';

export interface Entry {
  id: string;
  categoryId: string;
  status: EntryStatus;
  fields: Record<string, FieldValue>;
  createdAt: string;
  updatedAt: string;
}

/** Input for creating an entry; timestamps are assigned by the repository. */
export type NewEntry = Omit<Entry, 'createdAt' | 'updatedAt' | 'status'> & { status?: EntryStatus };
export type EntryPatch = Partial<Pick<Entry, 'status' | 'fields'>>;

export type FieldType = 'string' | 'text' | 'number' | 'boolean' | 'enum' | 'tags' | 'url' | 'date';

export interface FieldDefinition {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: readonly string[]; // enum / tags allowed values
  min?: number; // number: value; string/text: length
  max?: number;
  pattern?: string; // regex source for string
  /** Display unit, e.g. "g", "บาท", "นาที". */
  unit?: string;
  /** Number display: thousands separators (default) or plain (e.g. years). */
  numberFormat?: 'grouped' | 'plain';
  /** Comparison: which numeric value wins (highlighted), with a short label, e.g. { better: 'lower', label: 'ถูกที่สุด' }. */
  compareBetter?: { better: 'higher' | 'lower'; label: string };
  /** Human labels for enum/tags option values. */
  optionLabels?: Readonly<Record<string, string>>;
}

export type FilterKind = 'search' | 'select' | 'multiselect' | 'range' | 'boolean';

export interface FilterDefinition {
  id: string;
  label: string;
  kind: FilterKind;
  /** Fields this filter reads. `search` may target several. */
  fields: readonly string[];
}

export interface DisplayDefinition {
  titleField: string;
  subtitleField?: string;
  imageField?: string;
  cardFields: readonly string[];
  detailFields: readonly string[];
  compareFields: readonly string[];
  defaultSort?: { field: string; direction: 'asc' | 'desc' };
}

/** `catalog` = entries + filters + cards; `tool` = standalone tool rendered by `toolId`; `section` = groups child categories (landing page). */
export type CategoryKind = 'catalog' | 'tool' | 'section';

export interface CategoryDefinition {
  id: string;
  label: string;
  description?: string;
  /** Short visual icon (emoji or icon key). */
  icon?: string;
  /** Defaults to `catalog`. */
  kind?: CategoryKind;
  /** Required when kind === 'tool'; resolved by the UI's tool registry (extension point). */
  toolId?: string;
  /** Display order in navigation (ascending). */
  order?: number;
  /** Shown in the home page's quick links, ascending (omit = not featured). */
  featured?: number;
  /** Id of the parent `section` category (omit for top level). */
  parent?: string;
  fields: readonly FieldDefinition[];
  filters: readonly FilterDefinition[];
  display: DisplayDefinition;
}
