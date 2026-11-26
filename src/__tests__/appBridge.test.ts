/**
 * App bridge: the loop offers app_* tools only when `appBridge` is set, and
 * falls back to the screen tools when the bridge answers nothing.
 */

import type { AgentEvent, AppBridgeClient, LLMProviderInterface, Tool } from '../types';
import { AgentLoop } from '../agent/AgentLoop';
import { APP_BRIDGE_PROMPT, APP_BRIDGE_UNAVAILABLE } from '../bridge/appBridge';

const mockController = {
  getAccessibilityTree: jest.fn().mockResolvedValue({ nodeId: 'root', text: 'Home', children: [] }),
  tapNode: jest.fn().mockResolvedValue(true),
  tap: jest.fn().mockResolvedValue(true),
};

jest.mock('react-native-accessibility-controller', () => mockController, { virtual: true });

/** Replays scripted replies and records the prompt and tool list of each call. */
class ScriptedProvider implements LLMProviderInterface {
  prompts: string[] = [];
  toolNames: string[][] = [];
  private i = 0;
  constructor(private readonly replies: string[]) {}

  async generate(prompt: string): Promise<string> {
    return this.generateWithTools(prompt, []);
  }

  async generateWithTools(prompt: string, tools: Tool[]): Promise<string> {
    this.prompts.push(prompt);
    this.toolNames.push(tools.map((t) => t.name));
    return this.replies[Math.min(this.i++, this.replies.length - 1)];
  }
}

const DONE = '{"name":"task_complete","arguments":{"summary":"done"}}';

async function runLoop(loop: AgentLoop): Promise<AgentEvent[]> {
  const events: AgentEvent[] = [];
  for await (const e of loop.run('open settings')) events.push(e);
  return events;
}

const actions = (events: AgentEvent[]) =>
  events.filter((e): e is Extract<AgentEvent, { type: 'action' }> => e.type === 'action');

beforeEach(() => jest.clearAllMocks());

describe('app bridge', () => {
  it('is off by default: no app_* tools and no prompt line', async () => {
    const provider = new ScriptedProvider([DONE]);
    await runLoop(new AgentLoop({ provider, settleMs: 0 }));

    expect(provider.toolNames[0].some((n) => n.startsWith('app_'))).toBe(false);
    expect(provider.prompts[0]).not.toContain(APP_BRIDGE_PROMPT);
  });

  it('offers app_* tools and routes calls to the client when the app answers', async () => {
    const client = jest.fn<ReturnType<AppBridgeClient>, Parameters<AppBridgeClient>>(
      async (name) => (name === 'snapshot' ? { components: [{ ref: 'Save' }] } : { ok: true }),
    );
    const steps = [{ ref: 'Save', action: 'press' }];
    const provider = new ScriptedProvider([
      '{"name":"app_snapshot","arguments":{}}',
      JSON.stringify({ name: 'app_act', arguments: { steps } }),
      DONE,
    ]);
    const loop = new AgentLoop({ provider, settleMs: 0, appBridge: client });
    const events = await runLoop(loop);

    expect(provider.toolNames[0]).toEqual(expect.arrayContaining(['app_snapshot', 'app_act', 'app_query', 'tap']));
    expect(provider.prompts[0]).toContain(APP_BRIDGE_PROMPT);
    expect(client).toHaveBeenNthCalledWith(1, 'snapshot', {});
    expect(client).toHaveBeenNthCalledWith(2, 'act', { steps });
    expect(actions(events).map((a) => a.tool)).toEqual(['app_snapshot', 'app_act']);
    expect(events[events.length - 1]).toEqual({ type: 'complete', result: 'done' });
    expect(mockController.tapNode).not.toHaveBeenCalled();
  });

  it.each([
    ['the client resolves null', async () => null],
    ['the client throws', async () => { throw new Error('no socket'); }],
  ])('falls back to screen tools when %s', async (_label, impl) => {
    const client = jest.fn(impl) as unknown as AppBridgeClient;
    const provider = new ScriptedProvider([
      '{"name":"app_snapshot","arguments":{}}',
      '{"name":"tap","arguments":{"x":10,"y":20}}',
      DONE,
    ]);
    const events = await runLoop(new AgentLoop({ provider, settleMs: 0, appBridge: client }));

    const [snap, tap] = actions(events);
    expect(snap.tool).toBe('app_snapshot');
    expect(snap.result).toEqual(APP_BRIDGE_UNAVAILABLE);
    expect(tap.tool).toBe('tap');
    expect(mockController.tap).toHaveBeenCalledWith(10, 20);
    expect(provider.toolNames[1]).toContain('tap');
  });
});
