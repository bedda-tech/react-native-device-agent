// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type {
  AgentOptions,
  AppBridgeClient,
  AgentEvent,
  AgentAction,
  ToolCall,
  Tool,
  ToolParameters,
  ToolProperty,
  LLMProviderInterface,
  UseAgentState,
  ChatMessage,
  ChatMessageKind,
} from './types';

// ---------------------------------------------------------------------------
// Agent core
// ---------------------------------------------------------------------------

export { AgentLoop } from './agent/AgentLoop';
export { ScreenSerializer } from './agent/ScreenSerializer';
export { ScreenshotPreprocessor } from './agent/ScreenshotPreprocessor';
export type { PreprocessedScreenshot } from './agent/ScreenshotPreprocessor';
export { ToolParser } from './agent/ToolParser';
export { TaskPlanner } from './agent/TaskPlanner';
export type { SubTask, PlannerEvent, TaskPlannerOptions } from './agent/TaskPlanner';

// ---------------------------------------------------------------------------
// Tools
// ---------------------------------------------------------------------------

export { ToolRegistry } from './tools/ToolRegistry';
export { PHONE_TOOLS, PHONE_TOOL_PRESETS } from './tools/PhoneTools';
export { toOpenAIFunction, toAnthropicTool, toGemmaFunction, validateArgs } from './tools/ToolSchema';
export { ToolBuilder } from './tools/ToolBuilder';

// ---------------------------------------------------------------------------
// App bridge (optional app_* tools served by the foreground app)
// ---------------------------------------------------------------------------

export {
  APP_BRIDGE_TOOLS,
  APP_BRIDGE_PROMPT,
  APP_BRIDGE_UNAVAILABLE,
  createFetchBridgeClient,
} from './bridge/appBridge';

// ---------------------------------------------------------------------------
// Providers
// ---------------------------------------------------------------------------

export { LLMProvider } from './providers/LLMProvider';
export { GemmaProvider } from './providers/GemmaProvider';
export type { GemmaProviderOptions } from './providers/GemmaProvider';
export { CloudProvider } from './providers/CloudProvider';
export type { CloudProviderOptions } from './providers/CloudProvider';
export { FallbackProvider } from './providers/FallbackProvider';
export type { FallbackProviderOptions, ComplexityHeuristics } from './providers/FallbackProvider';
export { FunctionGemmaProvider } from './providers/FunctionGemmaProvider';
export type { FunctionGemmaProviderOptions } from './providers/FunctionGemmaProvider';
export { DualModelProvider } from './providers/DualModelProvider';
export type { DualModelProviderOptions } from './providers/DualModelProvider';

// ---------------------------------------------------------------------------
// React hooks
// ---------------------------------------------------------------------------

export { useAgent } from './hooks/useAgent';
export { useAgentChat } from './hooks/useAgentChat';
export type { UseAgentChatState } from './hooks/useAgentChat';
export { useTaskPlanner } from './hooks/useTaskPlanner';
export type { UseTaskPlannerState } from './hooks/useTaskPlanner';
export { useTaskQueue } from './hooks/useTaskQueue';
export type { UseTaskQueueState, TaskQueueItem, TaskQueueResult } from './hooks/useTaskQueue';
export { useAgentMetrics } from './hooks/useAgentMetrics';
export type { AgentMetrics, AgentOutcome } from './hooks/useAgentMetrics';
