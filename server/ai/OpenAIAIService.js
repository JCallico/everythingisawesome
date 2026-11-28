import axios from 'axios';
import { TextAIService } from './TextAIService.js';

export class OpenAIAIService extends TextAIService {
  constructor(config = {}) {
    super(config, 'OPENAI');
    this.apiKey = config.apiKey || process.env.OPENAI_API_KEY;
    this.model = config.model || process.env.OPENAI_MODEL || 'gpt-6-luna';
    this.imageModel = config.imageModel || process.env.OPENAI_IMAGE_MODEL || 'gpt-image-2.5-flare';
    this.apiUrl = config.apiUrl || process.env.OPENAI_API_URL || 'https://api.openai.com/v1/responses';
    this.imageApiUrl = config.imageApiUrl || process.env.OPENAI_IMAGE_API_URL || 'https://api.openai.com/v1/images/generations';
    this.timeout = config.timeout || 30000;
  }

  getProviderName() {
    return 'OpenAI';
  }

  getModelName() {
    return this.model;
  }

  _headers() {
    return {
      'Authorization': `Bearer ${this.apiKey}`,
      'Content-Type': 'application/json'
    };
  }

  async _generateText(prompt, maxTokens, _temperature) {
    if (!this.apiKey) {
      throw new Error('OPENAI_API_KEY not found');
    }

    const payload = {
      model: this.model,
      input: prompt,
      max_output_tokens: maxTokens
    };

    try {
      const response = await axios.post(this.apiUrl, payload, {
        headers: this._headers(),
        timeout: this.timeout
      });

      if (response.data?.output_text?.trim()) {
        return response.data.output_text.trim();
      }

      const content = response.data?.output
        ?.filter(item => item.type === 'message')
        .flatMap(item => item.content || [])
        .filter(part => part.type === 'output_text')
        .map(part => part.text)
        .join('\n')
        .trim();

      if (!content) {
        throw new Error('Unexpected response format from OpenAI API');
      }

      return content;
    } catch (error) {
      console.error('Error calling OpenAI API:', error.message);
      throw error;
    }
  }

  async generateImage(prompt) {
    if (!this.apiKey) {
      throw new Error('OPENAI_API_KEY not found');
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
        throw new Error(`No image data returned from OpenAI Model (${this.imageModel})`);
      }

      return image;
    } catch (error) {
      console.error(`Error generating image with OpenAI (${this.imageModel}):`, error.message);
      throw error;
    }
  }
}
