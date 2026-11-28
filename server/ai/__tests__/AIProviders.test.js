import test from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import { ClaudeAIService } from '../ClaudeAIService.js';
import { OpenAIAIService } from '../OpenAIAIService.js';
import { OpenCodeAIService } from '../OpenCodeAIService.js';

const story = { title: 'A hopeful discovery', summary: 'Researchers helped their community.' };

test('Claude uses the Messages API and parses text content', async t => {
  let request;
  t.mock.method(axios, 'post', async (url, payload, options) => {
    request = { url, payload, options };
    return { data: { content: [{ type: 'text', text: 'A thoughtful summary.' }] } };
  });

  const service = new ClaudeAIService({ apiKey: 'test-key', model: 'claude-test' });
  const result = await service.generateSummary('Article text', 0);

  assert.equal(result, 'A thoughtful summary.');
  assert.equal(service.getProviderName(), 'Claude');
  assert.equal(service.getModelName(), 'claude-test');
  assert.equal(request.url, 'https://api.anthropic.com/v1/messages');
  assert.equal(request.payload.model, 'claude-test');
  assert.equal(request.payload.max_tokens, 300);
  assert.equal(request.payload.messages[0].role, 'user');
  assert.match(request.payload.messages[0].content, /Article text/);
  assert.equal(request.options.headers['x-api-key'], 'test-key');
  assert.equal(request.options.headers['anthropic-version'], '2023-06-01');
});

test('Claude reports that image generation is unsupported', async () => {
  const service = new ClaudeAIService({ apiKey: 'test-key' });
  await assert.rejects(service.generateImage('A sunrise'), /not supported/);
});

test('OpenAI uses the Responses API and parses nested output text', async t => {
  let request;
  t.mock.method(axios, 'post', async (url, payload, options) => {
    request = { url, payload, options };
    return {
      data: {
        output: [{
          type: 'message',
          content: [{ type: 'output_text', text: 'A balanced opinion.' }]
        }]
      }
    };
  });

  const service = new OpenAIAIService({ apiKey: 'test-key', model: 'gpt-test' });
  const result = await service.generateOpinion('https://example.com/story', 'Hopeful story', 0);

  assert.equal(result, 'A balanced opinion.');
  assert.equal(service.getProviderName(), 'OpenAI');
  assert.equal(request.url, 'https://api.openai.com/v1/responses');
  assert.equal(request.payload.model, 'gpt-test');
  assert.equal(request.payload.max_output_tokens, 1000);
  assert.match(request.payload.input, /Hopeful story/);
  assert.equal(request.options.headers.Authorization, 'Bearer test-key');
});

test('OpenAI supports output_text and configurable token limits', async t => {
  const previous = process.env.OPENAI_SUMMARY_MAX_TOKENS;
  t.after(() => {
    if (previous === undefined) delete process.env.OPENAI_SUMMARY_MAX_TOKENS;
    else process.env.OPENAI_SUMMARY_MAX_TOKENS = previous;
  });
  process.env.OPENAI_SUMMARY_MAX_TOKENS = '42';

  let payload;
  t.mock.method(axios, 'post', async (_url, body) => {
    payload = body;
    return { data: { output_text: '  Concise summary.  ' } };
  });

  const service = new OpenAIAIService({ apiKey: 'test-key' });
  assert.equal(await service.generateSummary('Article text', 0), 'Concise summary.');
  assert.equal(payload.max_output_tokens, 42);
});

test('OpenAI generates base64 images with the Images API', async t => {
  let request;
  t.mock.method(axios, 'post', async (url, payload, options) => {
    request = { url, payload, options };
    return { data: { data: [{ b64_json: 'aW1hZ2UtZGF0YQ==' }] } };
  });

  const service = new OpenAIAIService({ apiKey: 'test-key', imageModel: 'image-test' });
  assert.equal(await service.generateImage('A hopeful sunrise'), 'aW1hZ2UtZGF0YQ==');
  assert.equal(request.url, 'https://api.openai.com/v1/images/generations');
  assert.equal(request.payload.model, 'image-test');
  assert.equal(request.payload.size, '1024x1536');
  assert.equal(request.options.headers.Authorization, 'Bearer test-key');
});

test('OpenCode uses Chat Completions and supports session routing', async t => {
  let request;
  t.mock.method(axios, 'post', async (url, payload, options) => {
    request = { url, payload, options };
    return { data: { choices: [{ message: { content: ' 91 ' } }] } };
  });

  const service = new OpenCodeAIService({
    apiKey: 'test-key',
    model: 'kimi-test',
    sessionId: 'batch-test'
  });

  assert.equal(await service.analyzeSentiment('A hopeful article', 0), 91);
  assert.equal(service.getProviderName(), 'OpenCode');
  assert.equal(request.url, 'https://opencode.ai/inference/openai/v1/chat/completions');
  assert.equal(request.payload.model, 'kimi-test');
  assert.equal(request.payload.max_tokens, 128);
  assert.equal(request.payload.temperature, 0.3);
  assert.equal(request.options.headers.Authorization, 'Bearer test-key');
  assert.equal(request.options.headers['User-Agent'], 'everythingisawesome/1.0');
  assert.equal(request.options.headers['x-opencode-session'], 'batch-test');
});

test('OpenCode generates base64 images with its Images endpoint', async t => {
  let request;
  t.mock.method(axios, 'post', async (url, payload) => {
    request = { url, payload };
    return { data: { data: [{ b64_json: 'b3BlbmNvZGUtaW1hZ2U=' }] } };
  });

  const service = new OpenCodeAIService({ apiKey: 'test-key' });
  assert.equal(await service.generateImage('A community celebration'), 'b3BlbmNvZGUtaW1hZ2U=');
  assert.equal(request.url, 'https://opencode.ai/inference/openai/v1/images/generations');
  assert.equal(request.payload.model, 'gpt-image-2.5-sunburst');
});

test('shared text operations sanitize image prompts', async t => {
  t.mock.method(axios, 'post', async () => ({
    data: { content: [{ type: 'text', text: '"A hopeful\ncommunity garden"' }] }
  }));

  const service = new ClaudeAIService({ apiKey: 'test-key' });
  assert.equal(
    await service.generateImagePrompt(story, 0),
    'A hopeful community garden'
  );
});

test('shared text operations reject invalid sentiment scores', async t => {
  t.mock.method(axios, 'post', async () => ({
    data: { choices: [{ message: { content: 'not-a-score' } }] }
  }));

  const service = new OpenCodeAIService({ apiKey: 'test-key' });
  await assert.rejects(
    service.analyzeSentiment('Article text', 0),
    /Invalid sentiment score/
  );
});
