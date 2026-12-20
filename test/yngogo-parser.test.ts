import assert from 'node:assert/strict';
import { test } from 'node:test';

import { robotsExemptOrigins } from '../src/config';
import { parseYngogoList } from '../src/parsers/yngogo.parser';

const listHtml = `
<table class="basic-table01">
  <tr><th>번호</th><th>제목</th><th>작성자</th><th>작성일</th></tr>
  <tr>
    <td>1</td>
    <td><a href="javascript:void(0);" onclick="fnView('1005200821', 'admin', '', '','');">제35회 정기학술발표회 안내</a></td>
    <td>관리자</td>
    <td>2026.12.11</td>
  </tr>
</table>`;

test('영남고고학회 목록 API는 https로 직접 호출한다', async () => {
  const urls: string[] = [];
  const fetchImpl: typeof fetch = (input) => {
    urls.push(String(input));
    return Promise.resolve(new Response(listHtml));
  };

  const posts = await parseYngogoList(
    '',
    '32000001120',
    '32000001157',
    '32000001711',
    fetchImpl,
  );

  // http://로 POST하면 301을 body 없는 GET으로 따라가 빈 목록이 된다.
  assert.deepEqual(urls, [
    'https://www.yngogo.or.kr/module/ntt/unity/selectNttListAjax.ink',
  ]);
  assert.equal(posts.length, 1);
  assert.equal(posts[0].uniqId, '1005200821');
  assert.equal(posts[0].title, '제35회 정기학술발표회 안내');
  // 저장된 기사 URL과 정확히 일치해야 중복으로 걸러지므로 공개 URL은 http를 유지한다.
  assert.equal(
    posts[0].detailUrl,
    'http://www.yngogo.or.kr/subList/32000001120?pmode=detail&nttSeq=1005200821&bbsSeq=32000001157&sitecntntsSeq=32000001711',
  );
});

test('robots.txt 면제는 API를 호출하는 https origin에 걸린다', () => {
  assert.ok(robotsExemptOrigins.includes('https://www.yngogo.or.kr'));
});
