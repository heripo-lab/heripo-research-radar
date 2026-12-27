import type {
  CrawlingTarget,
  CrawlingTargetGroup,
} from '@llm-newsletter-kit/core';

import { GenerateNewsletter } from '@llm-newsletter-kit/core';
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  createCrawlingTargetGroups,
  isolateDetailParserErrors,
} from '../src/config/crawling-targets';

test('모든 대상의 parseDetail은 파서가 던져도 동기 예외 대신 거부된 프로미스를 돌려준다', async () => {
  const offlineFetch: typeof fetch = () =>
    Promise.reject(new Error('unexpected network request'));
  const targets = createCrawlingTargetGroups(offlineFetch).flatMap(
    (group) => group.targets,
  );
  let rejected = 0;

  for (const target of targets) {
    // cheerio.load(null)은 동기 예외를 던진다.
    const result = target.parseDetail(null as unknown as string);
    assert.ok(result instanceof Promise, target.id);
    await result.catch(() => {
      rejected += 1;
    });
  }

  assert.ok(rejected > 0);
});

test('상세 페이지 하나의 파서 예외는 그 기사만 빠뜨리고 실행을 중단시키지 않는다', async () => {
  const target = (
    id: string,
    parseDetail: CrawlingTarget['parseDetail'],
  ): CrawlingTarget => ({
    id,
    name: id,
    url: `https://${id}.test/`,
    parseList: () => [
      {
        uniqId: id,
        title: id,
        date: '2026-12-27',
        detailUrl: `https://${id}.test/detail`,
        dateType: 'registered',
      } as never,
    ],
    parseDetail,
  });
  const groups: CrawlingTargetGroup[] = [
    {
      id: 'group',
      name: 'group',
      targets: [
        target('broken', () => {
          throw new RangeError('Maximum call stack size exceeded');
        }),
        target('healthy', () => ({
          detailContent: '본문',
          hasAttachedFile: false,
          hasAttachedImage: false,
        })),
      ],
    },
  ];
  const saved: string[] = [];
  const errors: string[] = [];

  const result = await new GenerateNewsletter({
    outputLanguage: '한국어',
    expertField: '문화유산',
    dateService: {
      getCurrentISODateString: () => '2026-12-27',
      getPublicationISODateString: () => '2026-12-27',
      getDisplayDateString: () => '2026년 12월 27일',
    },
    taskService: { start: async () => 1, end: async () => {} },
    crawlingProvider: {
      crawlingTargetGroups: isolateDetailParserErrors(groups),
      customFetch: async () => new Response('<p></p>'),
      fetchExistingArticlesByUrls: async () => [],
      saveCrawledArticles: async (articles: { title: string }[]) => {
        saved.push(...articles.map((article) => article.title));
        return articles.length;
      },
    },
    analysisProvider: {
      fetchUnscoredArticles: async () => [],
      fetchTags: async () => [],
    },
    contentGenerateProvider: {
      fetchArticleCandidates: async () => [],
      htmlTemplate: {
        html: '{{T}}{{C}}',
        markers: { title: 'T', content: 'C' },
      },
    },
    options: {
      logger: {
        debug: () => {},
        info: () => {},
        error: (entry: { event: string }) => errors.push(entry.event),
      },
    },
  } as never).generate();

  assert.equal(result, null);
  assert.deepEqual(saved, ['healthy']);
  assert.deepEqual(errors, ['crawl.detail.parse.failed']);
});
