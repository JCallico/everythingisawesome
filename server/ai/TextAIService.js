import { AIService } from './AIService.js';
import {
  getSentimentAnalysisPrompt,
  getSummaryPrompt,
  getOpinionPrompt,
  getImageGenerationPrompt
} from './AIServicePrompts.js';

/**
 * Shared text operations for providers with different HTTP API formats.
 */
export class TextAIService extends AIService {
  constructor(config = {}, environmentPrefix) {
    super(config);
    this.environmentPrefix = environmentPrefix;
  }

  async _generateText(_prompt, _maxTokens, _temperature) {
    throw new Error('Method not implemented');
  }

  _getMaxTokens(operation, fallback) {
    const value = parseInt(process.env[`${this.environmentPrefix}_${operation}_MAX_TOKENS`], 10);
    return Number.isInteger(value) && value > 0 ? value : fallback;
  }

  async _withRetries(operation, callback, retries) {
    try {
      return await callback();
    } catch (error) {
      if (retries <= 0) {
        throw error;
      }

      console.warn(`Retrying ${operation} (${this.getProviderName()})... (${retries} attempts left)`);
      await new Promise(resolve => setTimeout(resolve, 1000));
      return this._withRetries(operation, callback, retries - 1);
    }
  }

  async analyzeSentiment(articleText, retries = 3) {
    const prompt = getSentimentAnalysisPrompt(articleText);

    return this._withRetries('sentiment analysis', async () => {
      const content = await this._generateText(
        prompt,
        this._getMaxTokens('SENTIMENT', 128),
        0.3
      );
      const score = parseInt(content, 10);

      if (Number.isNaN(score) || score < 0 || score > 100) {
        throw new Error(`Invalid sentiment score received from ${this.getProviderName()}`);
      }

      return score;
    }, retries);
  }

  async generateSummary(articleText, retries = 3) {
    const prompt = getSummaryPrompt(articleText);

    return this._withRetries('summary generation', async () => {
      const summary = await this._generateText(
        prompt,
        this._getMaxTokens('SUMMARY', 300),
        0.7
      );
      if (!summary) {
        throw new Error(`Empty summary received from ${this.getProviderName()}`);
      }
      return summary;
    }, retries);
  }

  async generateOpinion(articleUrl, articleTitle, retries = 3) {
    const prompt = getOpinionPrompt(articleUrl, articleTitle);

    return this._withRetries('opinion generation', async () => {
      const opinion = await this._generateText(
        prompt,
        this._getMaxTokens('OPINION', 1000),
        0.8
      );
      if (!opinion) {
        throw new Error(`Empty opinion received from ${this.getProviderName()}`);
      }
      return opinion;
    }, retries);
  }

  async generateImagePrompt(story, retries = 3) {
    const prompt = getImageGenerationPrompt(story);

    return this._withRetries('image prompt generation', async () => {
      const generatedPrompt = await this._generateText(
        prompt,
        this._getMaxTokens('IMAGE_PROMPT', 300),
        0.7
      );
      return generatedPrompt
        .replace(/['"]/g, '')
        .replace(/\n/g, ' ')
        .substring(0, 500);
    }, retries);
  }
}
