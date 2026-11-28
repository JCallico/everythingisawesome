import test from 'node:test';
import assert from 'node:assert/strict';
import { createAIService, resetAIService } from '../AIServiceFactory.js';
import { GrokAIService } from '../GrokAIService.js';
import { GeminiAIService } from '../GeminiAIService.js';
import { ClaudeAIService } from '../ClaudeAIService.js';
import { OpenAIAIService } from '../OpenAIAIService.js';
import { OpenCodeAIService } from '../OpenCodeAIService.js';

test('factory creates every supported provider and reuses its singleton', t => {
  const previousProvider = process.env.AI_PROVIDER;
  t.after(() => {
    resetAIService();
    if (previousProvider === undefined) delete process.env.AI_PROVIDER;
    else process.env.AI_PROVIDER = previousProvider;
  });

  const providers = [
    ['grok', GrokAIService],
    ['gemini', GeminiAIService],
    ['claude', ClaudeAIService],
    ['openai', OpenAIAIService],
    ['opencode', OpenCodeAIService]
  ];

  for (const [provider, ServiceClass] of providers) {
    process.env.AI_PROVIDER = provider;
    resetAIService();

    const service = createAIService();
    assert.ok(service instanceof ServiceClass, `Expected ${provider} service`);
    assert.strictEqual(createAIService(), service);
  }
});
