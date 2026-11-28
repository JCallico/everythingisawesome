import axios from 'axios';
import { TextAIService } from './TextAIService.js';

export class ClaudeAIService extends TextAIService {
  constructor(config = {}) {
    super(config, 'CLAUDE');
    this.apiKey = config.apiKey || process.env.CLAUDE_API_KEY;
    this.model = config.model || process.env.CLAUDE_MODEL || 'claude-sonnet-5-5';
    this.apiUrl = config.apiUrl || process.env.CLAUDE_API_URL || 'https://api.anthropic.com/v1/messages';
    this.timeout = config.timeout || 30000;
  }

  getProviderName() {
    return 'Claude';
  }

  getModelName() {
    return this.model;
  }

  async _generateText(prompt, maxTokens, _temperature) {
    if (!this.apiKey) {
      throw new Error('CLAUDE_API_KEY not found');
    }

    try {
      const response = await axios.post(this.apiUrl, {
        model: this.model,
        max_tokens: maxTokens,
        messages: [{ role: 'user', content: prompt }]
      }, {
        headers: {
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01',
          'Content-Type': 'application/json'
        },
        timeout: this.timeout
      });

      const content = response.data?.content
        ?.filter(block => block.type === 'text')
        .map(block => block.text)
        .join('\n')
        .trim();

      if (!content) {
        throw new Error('Unexpected response format from Claude API');
      }

      return content;
    } catch (error) {
      console.error('Error calling Claude API:', error.message);
      throw error;
    }
  }

  async generateImage(_prompt) {
    throw new Error('Image generation is not supported by Claude; using themed fallback');
  }
}
