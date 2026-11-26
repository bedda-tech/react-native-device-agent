/**
 * Sends one tool call to the foreground app's bridge. Resolve null (or reject)
 * when no bridge is listening.
 */
export type AppBridgeClient = (
  name: 'snapshot' | 'query' | 'act',
  input: unknown,
) => Promise<unknown | null>;

/**
 * Configuration for the agent loop.
 */
export interface AgentOptions {
  /** LLM provider instance (on-device or cloud). */
  provider: LLMProviderInterface;
  /**
   * Optional bridge into the foreground app's own agent tools (`app_snapshot`,
   * `app_query`, `app_act`). When set, the loop offers those tools and their
   * prompt line. A tool answers `{ available: false }` when the client returns
   * null or throws, and the model then uses the screen tools. Default: off.
   */
  appBridge?: AppBridgeClient;
  /** Maximum number of observe-think-act cycles before giving up. Default: 20. */
  maxSteps?: number;
  /** Milliseconds to wait after an action for the screen to settle. Default: 500. */
  settleMs?: number;
  /**
   * Enable vision mode: capture a screenshot at each observation step and
   * pass it to the provider alongside the accessibility tree text.
   *
   * Requires `provider` to implement `generateWithVision` (e.g. GemmaProvider
   * configured with a `generateWithImageFn`). Falls back to text-only if the
   * provider does not implement `generateWithVision`.
   *
   * Default: false.
   */
  useVision?: boolean;
  /**
   * Number of times to retry a failed LLM inference call before emitting an
   * error event. Uses exponential backoff: attempt N waits 2^N * 500 ms.
   * Default: 0 (no retries).
   */
  retryOnError?: number;
  /**
   * Additional instructions appended to the system/task prompt on every step.
   * Applies to all providers, including on-device GemmaProvider.
   * Use this to pass user-defined custom instructions into the agent.
   */
  systemPromptSuffix?: string;
  /**
   * Maximum character length of the serialized screen state included in each
   * prompt. When the full accessibility tree exceeds this limit, only clickable,
   * editable, scrollable, and focused nodes are kept. Default: 6000 characters.
   * Set to 0 to disable truncation (not recommended for complex screens).
   */
  maxScreenLength?: number;
  /** Callback invoked on every action the agent takes. */
  onAction?: (action: AgentAction) => void;
  /** Callback invoked when the model emits reasoning/thinking text before a tool call. */
  onThinking?: (content: string) => void;
  /**
   * Callback invoked after each screen observation step.
   * Fires immediately after the observation event is yielded.
   * Useful for external progress bars or debug panels without subscribing
   * to the full history stream.
   */
  onObservation?: (observation: { screenState: string; step: number }) => void;
  /** Callback invoked when the agent completes a task. */
  onComplete?: (result: string) => void;
  /** Callback invoked when the agent explicitly fails a task via task_failed. */
  onFailed?: (reason: string) => void;
  /**
   * Maximum wall-clock milliseconds the loop may run before being terminated.
   * When the timeout elapses between iterations the loop yields
   * `{ type: 'timeout' }` and stops. Default: 0 (no timeout).
   */
  timeoutMs?: number;
  /** Callback invoked when the agent times out (only fires when timeoutMs > 0). */
  onTimeout?: () => void;
  /** Callback invoked when the agent exhausts all steps without completing the task. */
  onMaxSteps?: () => void;
  /** Callback invoked on error. */
  onError?: (error: Error) => void;
  /**
   * Restrict which phone tools are offered to the LLM for this task.
   *
   * When specified, only tools whose `name` is in this list are passed to the
   * provider. `task_complete` and `task_failed` are always included regardless
   * (the loop depends on them to exit). Omit for all PHONE_TOOLS (default).
   *
   * @example
   * // Read-only analysis — the agent can read the screen but cannot act
   * { toolFilter: ['read_screen', 'screenshot'] }
   *
   * // Form-filling only — restrict navigation side-effects
   * { toolFilter: ['tap', 'type_text', 'scroll'] }
   */
  toolFilter?: string[];
  /**
   * Maximum number of action + observation history entries included in each
   * prompt. When the history grows beyond this limit, the oldest entries are
   * dropped and replaced with a summary line. Protects context window on
   * long-running tasks. Default: 0 (no limit).
   */
  maxHistoryItems?: number;
  /**
   * Static key-value context injected into every prompt.
   *
   * Use this to pass user-specific or session-specific information to the LLM
   * without embedding it in the task description or systemPromptSuffix.
   *
   * @example
   * ```typescript
   * new AgentLoop({
   *   provider,
   *   context: {
   *     username: 'Matt',
   *     language: 'Spanish',
   *     'preferred-search': 'Google',
   *   },
   * })
   * ```
   */
  context?: Record<string, string>;
  /**
   * Callback invoked after each observation step with the current and maximum
   * step counts. Fires immediately after `onObservation`.
   *
   * Useful for driving a progress bar without consuming the full event stream:
   * ```typescript
   * onProgress: (step, maxSteps) => setProgress(step / maxSteps),
   * ```
   */
  onProgress?: (step: number, maxSteps: number) => void;
}

/**
 * Events yielded by the agent loop generator.
 */
export type AgentEvent =
  | {
      type: 'action';
      tool: string;
      args: Record<string, unknown>;
      /**
       * The value returned by the tool handler after execution.
       * `undefined` while the action is still in-flight.
       * `false` (boolean) or an Error typically indicates failure.
       */
      result?: unknown;
    }
  | { type: 'observation'; screenState: string; step: number; screenshotPath?: string }
  | { type: 'thinking'; content: string }
  | { type: 'complete'; result: string }
  | { type: 'failed'; reason: string }
  | { type: 'error'; error: Error }
  | { type: 'max_steps_reached' }
  | { type: 'timeout' };

/**
 * A single action taken by the agent.
 */
export interface AgentAction {
  tool: string;
  args: Record<string, unknown>;
  timestamp: number;
}

/**
 * A parsed tool call extracted from LLM output.
 */
export interface ToolCall {
  name: string;
  arguments: Record<string, unknown>;
}

/**
 * Definition of a tool the agent can use.
 */
export interface Tool {
  name: string;
  description: string;
  parameters: ToolParameters;
}

/**
 * JSON Schema-style parameter definition for a tool.
 */
export interface ToolParameters {
  type: 'object';
  properties: Record<string, ToolProperty>;
  required?: string[];
}

/**
 * A single property in a tool's parameter schema.
 */
export interface ToolProperty {
  type: 'string' | 'number' | 'boolean' | 'object' | 'array';
  description?: string;
  enum?: string[];
}

/**
 * Abstract interface that all LLM providers must implement.
 */
export interface LLMProviderInterface {
  /** Generate a text response. */
  generate(prompt: string): Promise<string>;
  /** Generate a response with tool-calling support. */
  generateWithTools(prompt: string, tools: Tool[]): Promise<string>;
  /**
   * Generate a response with tool-calling support and a screenshot image.
   * Providers that do not support vision may fall back to `generateWithTools`.
   * @param prompt - The text prompt
   * @param tools - Available tools
   * @param imagePath - Local file path to the screenshot (no `file://` prefix)
   */
  generateWithVision?(
    prompt: string,
    tools: Tool[],
    imagePath: string,
  ): Promise<string>;
}

/**
 * State returned by the useAgent hook.
 */
export interface UseAgentState {
  /** Whether the agent is currently running a task. */
  isRunning: boolean;
  /** History of events from the current or most recent task. */
  history: AgentEvent[];
  /** Start executing a task. */
  execute: (task: string) => Promise<void>;
  /** Stop the currently running task. */
  stop: () => void;
}

/**
 * Visual kind of a chat message — controls how the UI renders it.
 *
 *   'text'   — standard chat bubble (user commands, agent summaries, errors)
 *   'action' — action bullet with a status dot (agent tool calls)
 *   'screen' — horizontal divider labelling a screen observation step
 */
export type ChatMessageKind = 'text' | 'action' | 'screen';

/**
 * Chat message in the agent conversation.
 */
export interface ChatMessage {
  /** Unique identifier for this message. */
  id: string;
  role: 'user' | 'agent' | 'system';
  /** Display text for the message. */
  text: string;
  /**
   * Visual kind. Defaults to 'text' when absent.
   * - 'text'   → standard bubble
   * - 'action' → action bullet with status dot
   * - 'screen' → horizontal divider showing observation step
   */
  kind?: ChatMessageKind;
  /**
   * True while an action is still in-flight (dot is grey).
   * False (or absent) once the loop has moved past this action (dot is green).
   */
  pending?: boolean;
  timestamp: number;
}
