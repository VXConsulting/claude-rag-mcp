/**
 * Model Types - Dev Infrastructure
 *
 * Type definitions for AI models.
 * Note: In v1.0.0, we no longer call AI providers directly.
 * Claude Code handles model selection via its native --model flag.
 * These types are kept for tier configuration metadata only.
 */
/** Model names (for tier metadata only) */
export type ModelName = 'haiku' | 'sonnet' | 'opus' | 'flash' | 'pro' | 'devstral';
/** Provider name (deprecated - kept for backward compatibility) */
export type ProviderName = 'claude' | 'gemini' | 'mistral';
/** Model configuration for tier metadata */
export interface ModelConfig {
    provider: ProviderName;
    model: ModelName;
}
//# sourceMappingURL=models.d.ts.map