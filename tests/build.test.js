import test from 'node:test';
import assert from 'node:assert/strict';
import { embedJson, fillTemplate } from '../scripts/build.mjs';

test('dane z </script> nie rozrywają HTML', () => {
    const value = { n: '</script><!--<x>' };
    const text = embedJson(value);
    assert.ok(!text.includes('<'));
    assert.deepEqual(JSON.parse(text), value);
});

test('szablon wstawia treść dosłownie, także ze znakami $', () => {
    assert.equal(fillTemplate('a<!--X-->b', { X: "$& $' $1" }), "a$& $' $1b");
    assert.throws(() => fillTemplate('<!--BRAK-->', {}));
});
