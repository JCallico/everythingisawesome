import axios from 'axios';
import { TextAIService } from './TextAIService.js';

export class OpenCodeAIService extends TextAIService {
  constructor(config = {}) {
    super(config, 'OPENCODE');
    this.apiKey = config.apiKey || process.env.OPENCODE_API_KEY;
    this.model = config.model || process.env.OPENCODE_MODEL || 'kimi-k3';
    this.imageModel = config.imageModel || process.env.OPENCODE_IMAGE_MODEL || 'gpt-image-2.5-sunburst';
    this.apiUrl = config.apiUrl || process.env.OPENCODE_API_URL || 'https://opencode.ai/inference/openai/v1/chat/completions';
    this.imageApiUrl = config.imageApiUrl || process.env.OPENCODE_IMAGE_API_URL || 'https://opencode.ai/inference/openai/v1/images/generations';
    this.sessionId = config.sessionId || process.env.OPENCODE_SESSION_ID;
    this.timeout = config.timeout || 30000;
  }

  getProviderName() {
    return 'OpenCode';
  }

  getModelName() {
    return this.model;
  }

  _headers() {
    const headers = {
      'Authorization': `Bearer ${this.apiKey}`,
      'Content-Type': 'application/json',
      'User-Agent': 'everythingisawesome/1.0'
    };

    if (this.sessionId) {
      headers['x-opencode-session'] = this.sessionId;
    }

    return headers;
  }

  async _generateText(prompt, maxTokens, temperature) {
    if (!this.apiKey) {
      throw new Error('OPENCODE_API_KEY not found');
    }

    try {
      const response = await axios.post(this.apiUrl, {
        model: this.model,
        messages: [{ role: 'user', content: prompt }],
        max_tokens: maxTokens,
        temperature
      }, {
        headers: this._headers(),
        timeout: this.timeout
      });

      const content = response.data?.choices?.[0]?.message?.content;
      if (typeof content !== 'string' || !content.trim()) {
        throw new Error('Unexpected response format from OpenCode API');
      }

      return content.trim();
    } catch (error) {
      console.error('Error calling OpenCode API:', error.message);
      throw error;
    }
  }

  async generateImage(prompt) {
    if (!this.apiKey) {
      throw new Error('OPENCODE_API_KEY not found');
    }

    try {
      const response = await axios.post(this.imageApiUrl, {
        model: this.imageModel,
        prompt,
        size: '1024x1536'
      }, {
        headers: this._headers(),
        timeout: this.timeout
      });

      const image = response.data?.data?.[0]?.b64_json;
      if (!image) {
        throw new Error(`No image data returned from OpenCode Model (${this.imageModel})`);
      }

      return image;
    } catch (error) {
      console.error(`Error generating image with OpenCode (${this.imageModel}):`, error.message);
      throw error;
    }
  }
}
