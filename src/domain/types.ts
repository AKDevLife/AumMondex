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

export interface CategoryDefinition {
  id: string;
  label: string;
  description?: string;
  fields: readonly FieldDefinition[];
  filters: readonly FilterDefinition[];
  display: DisplayDefinition;
}
