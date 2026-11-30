import { describe, expect, it } from 'vitest';
import { DuplicateIdError, PermissionError, ValidationError, mapSupabaseError } from '@core';
import { permissionsFor } from './SupabaseAdminApi';

describe('mapSupabaseError', () => {
  it('maps database errors to domain errors', () => {
    const v = mapSupabaseError({ code: '23514', message: 'validation', details: '[{"field":"name","message":"is required"}]' });
    expect(v).toBeInstanceOf(ValidationError);
    expect((v as ValidationError).issues).toEqual([{ field: 'name', message: 'is required' }]);
    expect(mapSupabaseError({ code: '23514', message: 'new row violates check constraint "entries_id_check"' })).toBeInstanceOf(ValidationError);
    expect(mapSupabaseError({ code: '23505', message: 'dup' }, 'x')).toBeInstanceOf(DuplicateIdError);
    expect(mapSupabaseError({ code: '42501', message: 'rls' })).toBeInstanceOf(PermissionError);
    expect(mapSupabaseError({ code: '23503', message: 'fk' })).toBeInstanceOf(ValidationError);
    expect(mapSupabaseError({ code: 'XX000', message: 'boom' }).message).toBe('boom');
  });
});

describe('permissionsFor (UX mirror of RLS)', () => {
  it('matches the RLS matrix', () => {
    const d = { status: 'draft' }, p = { status: 'published' };
    const v = permissionsFor('viewer'), e = permissionsFor('editor'), a = permissionsFor('admin');
    expect([v.canCreate, v.canEdit(d), v.canPublish, v.canDelete, v.canImport]).toEqual([false, false, false, false, false]);
    expect([e.canCreate, e.canEdit(d), e.canEdit(p), e.canPublish, e.canDelete, e.canImport]).toEqual([true, true, false, false, false, true]);
    expect([a.canCreate, a.canEdit(p), a.canPublish, a.canDelete]).toEqual([true, true, true, true]);
  });
});
