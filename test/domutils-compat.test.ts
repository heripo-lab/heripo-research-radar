import * as cheerio from 'cheerio';
import assert from 'node:assert/strict';
import { test } from 'node:test';

// vendor/domutils-compat puts domutils 4.1+ under cheerio 1.2.0. These tests
// fail if the override stops applying, or if a domutils update removes a
// function cheerio calls.

test('cheerio 셀렉터와 탐색 함수가 domutils 4에서 동작한다', () => {
  const $ = cheerio.load(
    '<ul><li class="a">하나</li><li><a href="/2">둘</a></li><li>셋</li></ul>',
  );

  assert.equal($('li:has(a)').text(), '둘');
  assert.equal($('li:contains("셋")').index(), 2);
  assert.equal($('li').eq(0).next().find('a').attr('href'), '/2');
  assert.equal($('li').filter('.a').siblings().length, 2);
  assert.equal($('li').first().add('li:last-child').length, 2);

  $('li.a').remove();
  assert.equal($('ul').children().length, 2);
});

test('깊게 중첩된 문서에서도 텍스트를 추출한다', () => {
  const $ = cheerio.load('');
  const root = $('<div></div>');
  // Build the nesting node by node: parsing it would test the parser instead.
  let parent = root.append('<b></b>').children();
  for (let i = 0; i < 20_000; i++) {
    parent = parent.append('<b></b>').children();
  }
  parent.text('끝');

  // domutils 3 overflows the call stack here (GHSA-f3vc-4w2g-4762).
  assert.equal(root.text(), '끝');
});
