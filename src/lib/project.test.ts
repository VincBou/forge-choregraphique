import { describe, expect, it } from 'vitest';
import {
  calculateOppositionDuration,
  calculateProjectCategory,
  createFighter,
  createKataBlockFile,
  createProjectFile,
  defaultDraft,
  formatProject,
  getExportError,
  isProjectDraft,
  LEGACY_STORAGE_KEY,
  loadDraft,
  migrateLegacyDraft,
  nextFighterColor,
  normalizeSearch,
  normalizeMultiLine,
  normalizeSingleLine,
  parseProjectFile,
  parseKataBlockFile,
  OLDER_STORAGE_KEY,
  PREVIOUS_STORAGE_KEY,
  STORAGE_KEY,
  V10_STORAGE_KEY,
  V8_STORAGE_KEY,
  V7_STORAGE_KEY,
  V4_STORAGE_KEY,
  V5_STORAGE_KEY,
  V6_STORAGE_KEY,
  type ChoreographyLine,
  type ProjectDraft,
  type MovementCategory,
} from './project';

const line = (fields: Partial<ChoreographyLine> = {}): ChoreographyLine => ({
  id: 'line-1', attacker: 'Combattant A', handMovement: 'Parade', footMovement: '', target: '', details: '', defender: '', defenderHandMovement: '', defenderFootMovement: '', defenderTarget: '', defenderDetails: '', ...fields,
});
const phrases = (draft: ProjectDraft) => draft.sections.filter((section) => section.type === 'phrase');
const withoutFighterColors = (draft: ProjectDraft) => draft.fighters.map(({ color: _color, ...fighter }) => fighter);
const draftWithLines = (lines: ChoreographyLine[]) => {
  const draft = defaultDraft();
  const first = draft.sections[0];
  if (first.type !== 'phrase') throw new Error('Default phrase missing');
  return { ...draft, sections: [{ ...first, lines }] };
};

describe('project formatting and validation', () => {
  it('round trips a tagged Kata phrase without its internal identifiers', () => {
    const phrase = defaultDraft().sections[0];
    if (phrase.type !== 'phrase') throw new Error('Default phrase missing');
    phrase.end = 4;
    phrase.lines[0] = line({ attacker: 'Source A', defender: 'Source B' });
    const file = createKataBlockFile(phrase, 'Mon bloc');
    expect(file).toMatchObject({ version: 6, bloc_kata: true, nom: 'Mon bloc', phrase: { end: 4 } });
    expect(parseKataBlockFile(JSON.stringify(file))).toMatchObject({ name: 'Mon bloc', end: 4, lines: [{ attacker: 'Source A', defender: 'Source B' }] });
    expect(parseProjectFile(JSON.stringify(file))).toBeNull();
    expect(parseKataBlockFile(JSON.stringify({ ...file, phrase: { ...file.phrase, injected: true } }))).toBeNull();
  });

  it('calculates categories from each non-empty FFE field', () => {
    const blank = defaultDraft().fighters[0];
    const fichaFields = [
      { ...blank, firstName: 'Alice' },
      { ...blank, lastName: 'Martin' },
      { ...blank, licenseNumber: '12345' },
      { ...blank, captain: true },
    ];
    const whitespaceOnly = { ...blank, name: 'Nom de projet', firstName: '  ', lastName: '\t', licenseNumber: '\n' };

    expect(calculateProjectCategory([], false)).toBe('Kata');
    expect(calculateProjectCategory([blank, whitespaceOnly], true)).toBe('Kata');
    fichaFields.forEach((fighter) => expect(calculateProjectCategory([fighter, { ...blank, lastName: 'Martin' }], false)).toBe('Duel'));
    expect(calculateProjectCategory([fichaFields[0]], false)).toBe('Kata');
    expect(calculateProjectCategory([fichaFields[0]], true)).toBe('Kata');
    expect(calculateProjectCategory([fichaFields[0], fichaFields[1]], true)).toBe('Duel');
    expect(calculateProjectCategory([fichaFields[0], fichaFields[1], fichaFields[3]], false)).toBe('Bataille');
    expect(calculateProjectCategory([fichaFields[0], fichaFields[1], fichaFields[3]], true)).toBe('Ensemble');
  });

  it('starts with the two default fighters and one empty line', () => {
    const draft = defaultDraft();
    expect(draft.fighters.map(({ name }) => name)).toEqual(['Combattant A', 'Combattant B']);
    expect(phrases(draft)).toHaveLength(1);
    expect(phrases(draft)[0].lines).toHaveLength(1);
    expect(getExportError(draft)).toMatch(/au moins une action/i);
  });

  it('assigns colors in order, cycles after six fighters and reuses freed colors', () => {
    const { fighters } = defaultDraft();
    while (fighters.length < 7) fighters.push(createFighter('', nextFighterColor(fighters)));
    expect(fighters.map(({ color }) => color)).toEqual(['#82A8FC', '#F87171', '#4ADE80', '#C084FC', '#FBBF24', '#22D3EE', '#82A8FC']);
    fighters.splice(1, 1);
    expect(nextFighterColor(fighters)).toBe('#F87171');
  });

  it('adds default colors to version 6 projects and version 10 local drafts', () => {
    const draft = defaultDraft();
    const previous = { ...draft, fighters: withoutFighterColors(draft) };
    expect(parseProjectFile(JSON.stringify({ format: 'forge-choregraphique', version: 6, project: previous }))).toEqual(draft);

    const values = new Map([[V10_STORAGE_KEY, JSON.stringify(previous)]]);
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value); },
      removeItem: (key: string) => { values.delete(key); },
    };
    expect(loadDraft(storage)).toMatchObject({ draft, migrated: true });
    expect(values.has(V10_STORAGE_KEY)).toBe(false);
    expect(loadDraft(storage)).toMatchObject({ draft, migrated: false });
  });

  it('round trips incomplete JSON projects as data while rejecting unknown structure and versions', () => {
    const draft = defaultDraft();
    draft.fighters[0].name = '<img src=x onerror=alert(1)>';
    draft.fighters[0].color = '#1188ee';
    const json = JSON.stringify(createProjectFile(draft));
    expect(JSON.parse(json).version).toBe(7);
    expect(parseProjectFile(json)).toEqual(draft);

    const withUnknownField = JSON.parse(json);
    withUnknownField.project.instructions = 'execute this';
    expect(parseProjectFile(JSON.stringify(withUnknownField))).toBeNull();

    const unknownVersion = JSON.parse(json);
    unknownVersion.version = 8;
    expect(parseProjectFile(JSON.stringify(unknownVersion))).toBeNull();
    expect(parseProjectFile(`${json}${' '.repeat(10 * 1024 * 1024)}`)).toBeNull();

    const version2 = JSON.parse(json);
    version2.version = 2;
    version2.project.fighters = withoutFighterColors(draft);
    for (const section of version2.project.sections) section.lines?.forEach((action: Record<string, unknown>) => { delete action.target; delete action.defenderTarget; delete action.defenderHandMovement; delete action.defenderFootMovement; delete action.defenderDetails; });
    expect(parseProjectFile(JSON.stringify(version2))?.sections[0]).toMatchObject({ lines: [{ target: '', defenderTarget: '' }] });
  });

  it.each([undefined, '#12', '#123456\n', 'red; background: red', null])('rejects a missing or invalid fighter color (%s)', (color) => {
    const file = createProjectFile(defaultDraft());
    const [fighter, ...others] = file.project.fighters;
    const invalid = { ...file, project: { ...file.project, fighters: [{ ...fighter, color }, ...others] } };
    expect(parseProjectFile(JSON.stringify(invalid))).toBeNull();
  });

  it('migrates version 1 JSON and rejects lines attached to choreographic times', () => {
    const draft = defaultDraft();
    const oldFile = createProjectFile(draft) as unknown as { format: string; version: number; project: Record<string, unknown> };
    const { sections, ...project } = oldFile.project as ProjectDraft & { sections: ProjectDraft['sections'] };
    oldFile.version = 1;
    oldFile.project = { ...project, fighters: withoutFighterColors(draft), phrases: sections.flatMap((section) => section.type === 'phrase' ? [{ id: section.id, end: section.end, lines: section.lines.map(({ target: _target, defenderTarget: _defenderTarget, defenderHandMovement, defenderFootMovement, ...action }) => ({ ...action, defenderMovement: defenderHandMovement || defenderFootMovement })) }] : []) };
    const migrated = parseProjectFile(JSON.stringify(oldFile));
    expect(migrated?.sections[0]).toMatchObject({ type: 'phrase', id: draft.sections[0].id });
    expect(migrated?.sections[0]).toMatchObject({ lines: [{ target: '', defenderTarget: '' }] });

    const invalid = createProjectFile({ ...draft, sections: [...draft.sections, { type: 'temps', id: 'time', end: 1, description: '' }] });
    const tampered = JSON.parse(JSON.stringify(invalid));
    tampered.project.sections[1].lines = [];
    expect(parseProjectFile(JSON.stringify(tampered))).toBeNull();
  });

  it('migrates version 3 JSON reactions according to movement categories', () => {
    const draft = defaultDraft();
    const phrase = draft.sections[0];
    if (phrase.type !== 'phrase') throw new Error('Default phrase missing');
    const { defenderHandMovement: _hand, defenderFootMovement: _foot, ...legacyLine } = line({ defender: 'B' });
    const oldDraft = { ...draft, fighters: withoutFighterColors(draft), sections: [{ ...phrase, lines: [{ ...legacyLine, defenderMovement: 'Marche' }] }] };
    const imported = parseProjectFile(JSON.stringify({ format: 'forge-choregraphique', version: 3, project: oldDraft }), new Map([['marche', 'pieds']]));
    expect(phrases(imported!)[0].lines[0]).toMatchObject({ defenderHandMovement: '', defenderFootMovement: 'Marche' });
  });

  it('adds an empty description when importing version 4 JSON choreographic times', () => {
    const draft = defaultDraft();
    const oldFile = createProjectFile({ ...draft, sections: [...draft.sections, { type: 'temps', id: 'time-v4', end: 4, description: '' }] }) as unknown as { version: number; project: ProjectDraft };
    oldFile.version = 4;
    const time = oldFile.project.sections[1];
    if (time.type !== 'temps') throw new Error('Choreographic time missing');
    const { description: _description, ...legacyTime } = time;
    oldFile.project.sections[1] = legacyTime as typeof time;
    expect(parseProjectFile(JSON.stringify({ format: 'forge-choregraphique', version: 4, project: { ...oldFile.project, fighters: withoutFighterColors(draft) } }))?.sections[1]).toEqual({ ...legacyTime, description: '' });
  });

  it('ignores empty lines and numbers exported actions within each phrase', () => {
    const firstPhrase = { type: 'phrase' as const, id: 'phrase-1', end: 2.5, lines: [
      line(),
      line({ id: 'empty', attacker: '', handMovement: '', footMovement: '', details: '', defender: '' }),
      line({ id: 'two', attacker: 'B', handMovement: 'Riposte', footMovement: 'Marche', details: 'en avançant', defender: 'A', defenderHandMovement: 'Esquive', defenderFootMovement: 'Marche', defenderDetails: 'sur le côté' }),
    ] };
    const emptyPhrase = { type: 'phrase' as const, id: 'phrase-2', end: 3, lines: [] };
    const thirdPhrase = { type: 'phrase' as const, id: 'phrase-3', end: 4, lines: [line({ id: 'three', attacker: 'C' })] };
    expect(formatProject({ ...defaultDraft(), fighters: [], sections: [firstPhrase, emptyPhrase, thirdPhrase] })).toBe(
      '0.0 - Début Phrase 1\n1.1 - Combattant A Parade\n1.2 - B Riposte Marche en avançant contre A qui Esquive Marche sur le côté\n2.5 - Fin Phrase 1\n\n3.0 - Début Phrase 3\n3.1 - C Parade\n4.0 - Fin Phrase 3',
    );
  });

  it('serializes choreographic times in sequence and excludes them from opposition duration', () => {
    const draft = defaultDraft();
    const phrase = draft.sections[0];
    if (phrase.type !== 'phrase') throw new Error('Default phrase missing');
    draft.sections = [
      { ...phrase, end: 10, lines: [line()] },
      { type: 'temps', id: 'time-1', end: 15, description: 'Un passage\navec déplacement.' },
      { type: 'phrase', id: 'phrase-2', end: 20, lines: [line({ id: 'line-2' })] },
    ];
    expect(calculateOppositionDuration(draft)).toBe('00m:15s');
    expect(formatProject(draft)).toContain('10.0 - Début Temps chorégraphique 1');
    expect(formatProject(draft)).toContain('15.0 - Fin Temps chorégraphique 1');
    expect(formatProject(draft)).toContain('10.0 - Début Temps chorégraphique 1\nUn passage\navec déplacement.\n15.0 - Fin Temps chorégraphique 1');
    expect(formatProject(draft)).toContain('15.0 - Début Phrase 2\n2.1 - Combattant A Parade');
  });

  it('allows exporting a project containing only a choreographic time', () => {
    const draft = defaultDraft();
    draft.sections = [{ type: 'phrase', id: 'p', end: 0, lines: [] }, { type: 'temps', id: 't', end: 3, description: '' }];
    expect(getExportError(draft)).toBeNull();
    expect(formatProject(draft)).toContain('0.0 - Début Temps chorégraphique 1');
  });

  it('exports reaction movement or detail only when a defender is present', () => {
    expect(formatProject(draftWithLines([line({ defender: 'B', defenderDetails: 'se protège' })]))).toBe('0.0 - Début Phrase 1\n1.1 - Combattant A Parade contre B qui se protège\n0.0 - Fin Phrase 1');
    expect(formatProject(draftWithLines([line({ defender: 'B', defenderHandMovement: 'Parade' })]))).toContain('1.1 - Combattant A Parade contre B qui Parade');
    expect(formatProject(draftWithLines([line({ defender: '', defenderHandMovement: 'Parade', defenderDetails: 'se protège' })]))).toContain('1.1 - Combattant A Parade');
  });

  it('includes targets next to their movements in text exports', () => {
    expect(formatProject(draftWithLines([line({ handMovement: 'Attaque', target: 'Zone 1', defender: 'B', defenderHandMovement: 'Riposte', defenderFootMovement: 'Marche', defenderTarget: 'Zone 2' })])))
      .toContain('Combattant A Attaque (cible : Zone 1) contre B qui Riposte Marche (cible : Zone 2)');
  });

  it('keeps project metadata and participant records out of the current text export', () => {
    const draft = draftWithLines([line()]);
    draft.info.title = 'Le duel';
    draft.info.club = 'Club SL';
    draft.info.notes = 'Intrigue et musique';
    draft.assistants.push({ id: 'assistant-1', firstName: 'Sam', lastName: 'Lee', licenseNumber: '00123', role: 'Figurant' });
    expect(formatProject(draft)).toBe('0.0 - Début Phrase 1\n1.1 - Combattant A Parade\n0.0 - Fin Phrase 1');
  });

  it('requires an attacker and at least one movement on each started line', () => {
    expect(getExportError(draftWithLines([line(), line({ id: 'empty', attacker: '', handMovement: '', footMovement: '', details: '', defender: '' })]))).toBeNull();
    expect(getExportError(draftWithLines([line({ attacker: '', details: 'en reculant' })]))).toMatch(/attaquant/i);
    expect(getExportError(draftWithLines([line({ handMovement: '', details: 'en reculant' })]))).toMatch(/mouvement de main ou de pieds/i);
    expect(getExportError(draftWithLines([line({ id: 'empty', attacker: '', handMovement: '', footMovement: '', details: '', defender: '' }), line({ id: 'second', handMovement: '', footMovement: '' })]))).toMatch(/ligne 1\.2/i);
    expect(getExportError(draftWithLines([line({ handMovement: '', footMovement: 'Retraite' })]))).toBeNull();
  });

  it('normalizes fields as single-line text without treating markup as executable', () => {
    const html = '<img src=x onerror=alert(1)>';
    expect(normalizeSingleLine(`${html}\nnext`, 100)).toBe(`${html}next`);
    expect(normalizeSingleLine('x'.repeat(120), 100)).toHaveLength(100);
  });

  it('normalizes accent and case for suggestion matching', () => {
    expect(normalizeSearch('ÉCH')).toBe('ech');
    expect(normalizeSearch('echelle')).toBe('echelle');
  });

  it('normalizes multiline project notes while preserving line breaks', () => {
    expect(normalizeMultiLine('Intrigue\r\nMusique\u0000', 5000)).toBe('Intrigue\nMusique');
    expect(normalizeMultiLine('x'.repeat(5100), 5000)).toHaveLength(5000);
  });

  it('calculates opposition time from started phrases and skips empty phrases', () => {
    const draft = defaultDraft();
    draft.sections = [
      { type: 'phrase', id: 'first', end: 10, lines: [line()] },
      { type: 'phrase', id: 'empty', end: 15, lines: [] },
      { type: 'phrase', id: 'last', end: 20.5555, lines: [line({ id: 'last-line' })] },
    ];
    expect(calculateOppositionDuration(draft)).toBe('00m:15.556s');
    draft.sections = [{ type: 'phrase', id: 'empty', end: 2, lines: [line({ attacker: '', handMovement: '', details: '' })] }];
    expect(calculateOppositionDuration(draft)).toBe('00m:00s');
  });

  it('rejects malformed or oversized persisted drafts', () => {
    expect(isProjectDraft({ ...defaultDraft(), sections: [{ type: 'phrase', id: 'phrase-1', end: 0, lines: [{ ...line(), attacker: 'x\ny' }] }] })).toBe(false);
    expect(isProjectDraft({ ...defaultDraft(), sections: [] })).toBe(false);
    expect(isProjectDraft({ ...defaultDraft(), sections: [{ type: 'phrase', id: 'phrase-1', end: 1, lines: [] }, { type: 'phrase', id: 'phrase-2', end: 0, lines: [] }] })).toBe(false);
    expect(isProjectDraft({ fighters: Array(51).fill('x'), lines: [] })).toBe(false);
  });

  it('recovers from malformed or inaccessible local storage', () => {
    const malformed = loadDraft({ getItem: (key) => key === STORAGE_KEY ? '{not json' : null, setItem: () => undefined, removeItem: () => undefined });
    expect(malformed.warning).toMatch(/invalide|illisible/i);
    expect(malformed.draft.fighters.map(({ name }) => name)).toEqual(['Combattant A', 'Combattant B']);

    const denied = loadDraft({ getItem: () => { throw new Error('denied'); }, setItem: () => undefined, removeItem: () => undefined });
    expect(denied.warning).toMatch(/stockage local/i);
  });

  it('reads a valid saved draft from the expected storage key', () => {
    const base = defaultDraft();
    const saved = { ...base, fighters: [{ ...base.fighters[0], name: 'A', color: '#aa5588' }], sections: [{ type: 'phrase' as const, id: 'phrase-1', end: 0, lines: [line()] }] };
    const loaded = loadDraft({ getItem: (key) => key === STORAGE_KEY ? JSON.stringify(saved) : null, setItem: () => undefined, removeItem: () => undefined });
    expect(loaded.draft).toEqual(saved);
    expect(loaded.warning).toBeNull();
  });

  it('migrates v8 local choreographic times to descriptions in v9', () => {
    const current = defaultDraft();
    const phrase = current.sections[0];
    if (phrase.type !== 'phrase') throw new Error('Default phrase missing');
    const oldDraft = { ...current, fighters: withoutFighterColors(current), sections: [phrase, { type: 'temps' as const, id: 'time-v8', end: 4 }] };
    const values = new Map([[V8_STORAGE_KEY, JSON.stringify(oldDraft)]]);
    const loaded = loadDraft({
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => { values.set(key, value); },
      removeItem: (key) => { values.delete(key); },
    });
    expect(loaded.migrated).toBe(true);
    expect(loaded.draft.sections[1]).toEqual({ type: 'temps', id: 'time-v8', end: 4, description: '' });
    expect(values.has(STORAGE_KEY)).toBe(true);
    expect(values.has(V8_STORAGE_KEY)).toBe(false);
  });

  it('migrates known legacy movements by category and keeps unknown actions in the hand field', () => {
    const categories = new Map<string, MovementCategory>([
      ['marche', 'pieds'],
      ['parade', 'main'],
      ['supernova', 'combine'],
    ]);
    const legacy = {
      fighters: ['A', 'B'],
      lines: [
        { id: 'known-foot', attacker: 'A', action: 'Marche', details: '', defender: 'B' },
        { id: 'known-hand', attacker: 'B', action: 'Parade', details: '', defender: 'A' },
        { id: 'known-combine', attacker: 'A', action: 'Supernova', details: '', defender: 'B' },
        { id: 'free', attacker: 'A', action: 'Mouvement libre', details: '', defender: '' },
      ],
    };
    const migrated = migrateLegacyDraft(legacy, categories);
    expect(phrases(migrated)).toHaveLength(1);
    expect(phrases(migrated)[0].lines[0]).toMatchObject({ handMovement: '', footMovement: 'Marche' });
    expect(phrases(migrated)[0].lines[1]).toMatchObject({ handMovement: 'Parade', footMovement: '' });
    expect(phrases(migrated)[0].lines[2]).toMatchObject({ handMovement: 'Supernova', footMovement: '' });
    expect(phrases(migrated)[0].lines[3]).toMatchObject({ handMovement: 'Mouvement libre', footMovement: '' });
  });

  it('persists the migrated draft under v6 before removing the v1 key', () => {
    const values = new Map([[LEGACY_STORAGE_KEY, JSON.stringify({
      fighters: ['A'],
      lines: [{ id: 'legacy', attacker: 'A', action: 'Marche', details: '', defender: '' }],
    })]]);
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value); },
      removeItem: (key: string) => { values.delete(key); },
    };
    const loaded = loadDraft(storage, new Map([['marche', 'pieds']]));
    expect(loaded.migrated).toBe(true);
    expect(phrases(loaded.draft)[0].lines[0].footMovement).toBe('Marche');
    expect(values.has(STORAGE_KEY)).toBe(true);
    expect(values.has(LEGACY_STORAGE_KEY)).toBe(false);
  });

  it('migrates v2 drafts by adding empty defender reaction fields', () => {
    const values = new Map([[OLDER_STORAGE_KEY, JSON.stringify({
      fighters: ['A', 'B'],
      lines: [{ id: 'prior', attacker: 'A', handMovement: 'Parade', footMovement: '', details: '', defender: 'B' }],
    })]]);
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value); },
      removeItem: (key: string) => { values.delete(key); },
    };
    const loaded = loadDraft(storage);
    expect(phrases(loaded.draft)[0].lines[0]).toMatchObject({ defender: 'B', defenderHandMovement: '', defenderFootMovement: '', defenderDetails: '' });
    expect(values.has(STORAGE_KEY)).toBe(true);
    expect(values.has(OLDER_STORAGE_KEY)).toBe(false);
  });

  it('migrates v3 lines into the first parent phrase', () => {
    const currentLine = line({ defender: 'B', defenderHandMovement: 'Riposte' });
    const { defenderHandMovement, defenderFootMovement: _foot, defenderTarget: _target, ...lineFields } = currentLine;
    const values = new Map([[PREVIOUS_STORAGE_KEY, JSON.stringify({ fighters: ['A'], lines: [{ ...lineFields, defenderTarget: '', defenderMovement: defenderHandMovement }] })]]);
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value); },
      removeItem: (key: string) => { values.delete(key); },
    };
    const loaded = loadDraft(storage);
    expect(loaded.migrated).toBe(true);
    expect(phrases(loaded.draft)).toHaveLength(1);
    expect(phrases(loaded.draft)[0].lines).toHaveLength(1);
    expect(values.has(STORAGE_KEY)).toBe(true);
    expect(values.has(PREVIOUS_STORAGE_KEY)).toBe(false);
  });

  it('migrates v4 project fields and phrase timings without changing action names', () => {
    const { target: _target, defenderTarget: _defenderTarget, defenderHandMovement, defenderFootMovement: _foot, ...lineFields } = line({ id: 'line-v4', defender: 'B', defenderHandMovement: 'Marche' });
    const oldLine = { ...lineFields, defenderMovement: defenderHandMovement };
    const oldDraft = { fighters: ['Combattant A'], phrases: [{ id: 'phrase-v4', end: 8.5, lines: [oldLine] }] };
    const values = new Map([[V4_STORAGE_KEY, JSON.stringify(oldDraft)]]);
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value); },
      removeItem: (key: string) => { values.delete(key); },
    };
    const loaded = loadDraft(storage, new Map([['marche', 'pieds']]));
    expect(loaded.draft.fighters[0]).toMatchObject({ name: 'Combattant A', firstName: '', lastName: '' });
    expect(phrases(loaded.draft)).toEqual(oldDraft.phrases.map((phrase) => ({ type: 'phrase', ...phrase, lines: phrase.lines.map(({ defenderMovement, ...action }) => ({ ...action, defenderHandMovement: defenderMovement === 'Marche' ? '' : defenderMovement, defenderFootMovement: defenderMovement === 'Marche' ? 'Marche' : '', target: '', defenderTarget: '' })) })));
    expect(loaded.draft.info.oppositionDuration).toBe('00m:00s');
    expect(values.has(STORAGE_KEY)).toBe(true);
    expect(values.has(V4_STORAGE_KEY)).toBe(false);
  });

  it('migrates the complete v5 draft to ordered phrase sections', () => {
    const previous = defaultDraft();
    const phrase = previous.sections[0];
    if (phrase.type !== 'phrase') throw new Error('Default phrase missing');
    const oldLines = phrase.lines.map(({ target: _target, defenderTarget: _defenderTarget, defenderHandMovement, defenderFootMovement, ...action }) => ({ ...action, defenderMovement: defenderHandMovement || defenderFootMovement }));
    const values = new Map([[V5_STORAGE_KEY, JSON.stringify({ ...previous, fighters: withoutFighterColors(previous), sections: undefined, phrases: [{ id: phrase.id, end: 7, lines: oldLines }] })]]);
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value); },
      removeItem: (key: string) => { values.delete(key); },
    };
    const loaded = loadDraft(storage, new Map([['marche', 'pieds']]));
    expect(loaded.migrated).toBe(true);
    expect(loaded.draft.sections).toEqual([{ type: 'phrase', id: phrase.id, end: 7, lines: phrase.lines }]);
    expect(values.has(V5_STORAGE_KEY)).toBe(false);
  });

  it('migrates the local v6 draft to v8 with empty targets and split defender movement', () => {
    const current = defaultDraft();
    const first = current.sections[0];
    if (first.type !== 'phrase') throw new Error('Default phrase missing');
    const { target: _target, defenderTarget: _defenderTarget, defenderHandMovement, defenderFootMovement: _foot, ...lineFields } = line({ ...first.lines[0], defender: 'B', defenderHandMovement: 'Marche' });
    const oldLine = { ...lineFields, defenderMovement: defenderHandMovement };
    const v6 = { ...current, fighters: withoutFighterColors(current), sections: [{ ...first, lines: [oldLine] }] };
    const values = new Map([[V6_STORAGE_KEY, JSON.stringify(v6)]]);
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value); },
      removeItem: (key: string) => { values.delete(key); },
    };
    const loaded = loadDraft(storage, new Map([['marche', 'pieds']]));
    expect(loaded.migrated).toBe(true);
    expect(phrases(loaded.draft)[0].lines[0]).toMatchObject({ defenderHandMovement: '', defenderFootMovement: 'Marche', target: '', defenderTarget: '' });
    expect(values.has(STORAGE_KEY)).toBe(true);
    expect(values.has(V6_STORAGE_KEY)).toBe(false);
  });

  it('migrates a v7 local draft by classifying old defender movements and retaining unknown text', () => {
    const current = defaultDraft();
    const phrase = current.sections[0];
    if (phrase.type !== 'phrase') throw new Error('Default phrase missing');
    const { defenderHandMovement: _hand, defenderFootMovement: _foot, ...lineFields } = phrase.lines[0];
    const oldLines = ['Marche', 'Riposte', 'Réaction libre'].map((defenderMovement, index) => ({
      ...lineFields,
      id: `v7-${index}`,
      defender: 'Combattant B',
      defenderMovement,
    }));
    const values = new Map([[V7_STORAGE_KEY, JSON.stringify({ ...current, fighters: withoutFighterColors(current), sections: [{ ...phrase, lines: oldLines }] })]]);
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value); },
      removeItem: (key: string) => { values.delete(key); },
    };
    const loaded = loadDraft(storage, new Map([['marche', 'pieds'], ['riposte', 'main']]));
    const lines = phrases(loaded.draft)[0].lines;
    expect(lines[0]).toMatchObject({ defenderHandMovement: '', defenderFootMovement: 'Marche' });
    expect(lines[1]).toMatchObject({ defenderHandMovement: 'Riposte', defenderFootMovement: '' });
    expect(lines[2]).toMatchObject({ defenderHandMovement: 'Réaction libre', defenderFootMovement: '' });
    expect(values.has(STORAGE_KEY)).toBe(true);
    expect(values.has(V7_STORAGE_KEY)).toBe(false);
  });

  it('keeps the old draft when migration cannot be written', () => {
    const values = new Map([[V4_STORAGE_KEY, JSON.stringify({ fighters: ['A'], phrases: [{ id: 'p', end: 0, lines: [] }] })]]);
    const loaded = loadDraft({
      getItem: (key) => values.get(key) ?? null,
      setItem: () => { throw new Error('quota'); },
      removeItem: (key) => { values.delete(key); },
    });
    expect(loaded.warning).toMatch(/n’a pas pu être enregistré/i);
    expect(values.has(V4_STORAGE_KEY)).toBe(true);
  });
});
