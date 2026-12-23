import assert from 'node:assert/strict';
import test from 'node:test';
import { createStore } from '../js/lib/store.js';

function memory(start = {}) {
  const map = new Map(Object.entries(start));
  return { map, getItem: k => map.get(k) ?? null, setItem: (k, v) => { map.set(k, String(v)); }, removeItem: k => { map.delete(k); } };
}
const addWord = s => ({ ...s, words: { ...s.words, abate: { box: 1 } } });

test('a new visitor starts with an empty record', () => {
  const s = createStore(memory()).get();
  assert.deepEqual([s.exam, s.attempts, s.mistakes, s.words, s.essays], [null, [], {}, {}, []]);
  assert.equal(s.settings.newPerDay, 10);
});

test('changes survive the next visit and stay under our own key', () => {
  const box = memory({ 'belajar-bayes-tema': 'dark' });
  createStore(box).update(addWord);
  assert.deepEqual(createStore(box).get().words, { abate: { box: 1 } });
  assert.deepEqual([...box.map.keys()].sort(), ['belajar-bayes-tema', 'menuju-340:data']);
});

test('fields added in a later version get their defaults', () => {
  const box = memory({ 'menuju-340:data': JSON.stringify({ v: 1, words: { abate: { box: 2 } }, settings: { other: 1 }, attempts: 'broken' }) });
  const s = createStore(box).get();
  assert.deepEqual(s.settings, { newPerDay: 10, other: 1 });
  assert.deepEqual([s.words.abate.box, s.attempts, s.essays, s.drill], [2, [], [], null]);
});

test('blocked storage keeps working for this visit and says so', () => {
  const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() {} };
  for (const storage of [blocked, null]) {
    const store = createStore(storage);
    store.update(addWord);
    assert.equal(store.status, 'blocked');
    assert.deepEqual(store.get().words, { abate: { box: 1 } });
  }
});

test('full storage is reported, and the warning goes away once saving works again', () => {
  const box = memory();
  const store = createStore(box);
  assert.equal(store.status, 'ok');
  const save = box.setItem;
  box.setItem = () => { throw new Error('QuotaExceededError'); };
  store.update(addWord);
  assert.equal(store.status, 'blocked');
  box.setItem = save;
  store.update(s => s);
  assert.equal(store.status, 'ok');
  assert.deepEqual(createStore(box).get().words, { abate: { box: 1 } });
});

test('unreadable data is put aside, never overwritten', () => {
  for (const raw of ['{"v":1,"words":', 'null', '[]', '"text"']) {
    const box = memory({ 'menuju-340:data': raw });
    const store = createStore(box);
    assert.equal(store.status, 'recovered', raw);
    assert.equal(box.map.get('menuju-340:rusak'), raw);
    store.update(addWord);
    assert.equal(box.map.get('menuju-340:rusak'), raw);
  }
});

test('an export can be imported on another device', () => {
  const from = createStore(memory());
  from.update(addWord);
  const to = createStore(memory());
  to.importText(from.exportText());
  assert.deepEqual(to.get(), from.get());
});

test('importing something else is refused and changes nothing', () => {
  const store = createStore(memory());
  store.update(addWord);
  const before = store.get();
  for (const text of ['not json', '{}', 'null', '{"app":"other","v":1,"data":{}}', '{"app":"menuju-340","v":99,"data":{}}', '{"app":"menuju-340","v":1}']) {
    assert.throws(() => store.importText(text), undefined, text);
    assert.equal(store.get(), before);
  }
});

test('screens hear about changes until they stop listening', () => {
  const store = createStore(memory());
  let heard = 0;
  const stop = store.subscribe(() => { heard++; });
  store.update(addWord);
  stop();
  store.update(addWord);
  assert.equal(heard, 1);
});

test('a change made in another tab is picked up instead of overwritten', () => {
  const box = memory(), here = createStore(box), other = createStore(box);
  other.update(addWord);
  here.reload();
  here.update(s => ({ ...s, essays: ['mine'] }));
  assert.deepEqual(createStore(box).get().words, { abate: { box: 1 } });
});

test('a reset empties the record', () => {
  const box = memory(), store = createStore(box);
  store.update(addWord);
  store.reset();
  assert.deepEqual(createStore(box).get().words, {});
});
