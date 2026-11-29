import { createAnthropic } from '@ai-sdk/anthropic';
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { withPromptCaching } from '../src/llm/prompt-cache';

/**
 * The other prompt-cache tests stop at `providerOptions`, which is the wrapper's
 * own output. Whether that option reaches Anthropic as `cache_control` is the
 * adapter's decision, and the adapter changes under us: `@ai-sdk/anthropic`
 * 4.0.111 reworked which system messages keep their cache control. Nothing in
 * this package fails loudly when a breakpoint is dropped — the prompt still
 * answers, it is just billed in full on every article — so the HTTP body is
 * asserted here.
 */

type AnthropicBlock = { type: string; text: string; cache_control?: unknown };
type AnthropicBody = { system?: AnthropicBlock[]; messages: unknown[] };

const reply = () =>
  new Response(
    JSON.stringify({
      id: 'msg_test',
      type: 'message',
      role: 'assistant',
      model: 'claude-sonnet-4-6',
      content: [{ type: 'text', text: 'ok' }],
      stop_reason: 'end_turn',
      stop_sequence: null,
      usage: { input_tokens: 1, output_tokens: 1 },
    }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  );

const send = async (modelId: string) => {
  let body: AnthropicBody | undefined;

  const anthropic = createAnthropic({
    apiKey: 'test-anthropic-key',
    fetch: (_url, init) => {
      body = JSON.parse(String(init?.body)) as AnthropicBody;
      return Promise.resolve(reply());
    },
  });

  const model = withPromptCaching(anthropic(modelId));
  if (typeof model === 'string') throw new Error('Unresolved model ID');

  await model.doGenerate({
    prompt: [
      { role: 'system', content: 'instructions' },
      { role: 'user', content: [{ type: 'text', text: 'article' }] },
    ],
  });

  if (!body) throw new Error('The adapter made no request');
  return body;
};

test('the Anthropic request body marks the instruction block for the cache', async () => {
  const body = await send('claude-sonnet-4-6');

  assert.deepEqual(body.system, [
    {
      type: 'text',
      text: 'instructions',
      cache_control: { type: 'ephemeral' },
    },
  ]);
});

test('the Anthropic request body leaves the article unmarked', async () => {
  // Anthropic caches the prefix up to and including the marked block, so a
  // breakpoint that slipped onto the user turn would cache the article as well
  // and never hit twice — a silent cost increase rather than a failure.
  const body = await send('claude-sonnet-4-6');

  assert.equal(JSON.stringify(body.messages).includes('cache_control'), false);
});
