import { buildSnapshot, computeChanges, hashJson, keyOf, planIncoming } from '../syncModel';

const entry = (id, modifiedAt, title = 'Note') => ({ id, modifiedAt, title });

describe('sync model', () => {
  test('hashes the same JSON the same way, and different JSON differently', () => {
    expect(hashJson('{"a":1}')).toBe(hashJson('{"a":1}'));
    expect(hashJson('{"a":1}')).not.toBe(hashJson('{"a":2}'));
  });

  test('pushes new and changed records, and tombstones removed ones', () => {
    const snap = buildSnapshot({ entries: [entry('e1', 10), entry('e2', 20, 'changed')] });
    const meta = {
      [keyOf('entries', 'e2')]: { h: 'old-hash' },
      [keyOf('entries', 'gone')]: { h: 'x' },
    };
    const changes = computeChanges(snap, meta, 99);
    const byId = Object.fromEntries(changes.map((c) => [c.id, c]));
    expect(byId.e1).toMatchObject({ collection: 'entries', deleted: false, modifiedAt: 10 });
    expect(byId.e2).toMatchObject({ deleted: false, modifiedAt: 20 });
    expect(byId.gone).toMatchObject({ collection: 'entries', deleted: true, modifiedAt: 99 });
  });

  test('skips records the server already has', () => {
    const snap = buildSnapshot({ entries: [entry('e1', 10)] });
    const meta = { [keyOf('entries', 'e1')]: { h: snap.get(keyOf('entries', 'e1')).hash } };
    expect(computeChanges(snap, meta)).toEqual([]);
  });

  test('never tombstones documents such as the profile', () => {
    const snap = buildSnapshot({});
    const changes = computeChanges(snap, { [keyOf('documents', 'profile')]: { h: 'x' } });
    expect(changes).toEqual([]);
  });

  test('keeps a newer unsent local edit over an older remote change', () => {
    const local = entry('e1', 50, 'mine');
    const snap = buildSnapshot({ entries: [local] });
    const meta = { [keyOf('entries', 'e1')]: { h: 'synced-earlier', m: 10 } };
    const remote = { collection: 'entries', id: 'e1', modifiedAt: 20, deleted: false, data: entry('e1', 20, 'theirs') };
    expect(planIncoming([remote], snap, meta).apply).toEqual([]);
  });

  test('takes a remote change when nothing local is pending', () => {
    const snap = buildSnapshot({ entries: [] });
    const remote = { collection: 'entries', id: 'e9', modifiedAt: 20, deleted: false, data: entry('e9', 20) };
    const { apply, metaUpdates } = planIncoming([remote], snap, {});
    expect(apply).toHaveLength(1);
    expect(metaUpdates[keyOf('entries', 'e9')]).toMatchObject({ m: 20 });
  });
});
