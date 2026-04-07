import { LLM } from '@page-agent/llms'
import { mouse, keyboard, screen, Point, Button, Key } from '@nut-tree-fork/nut-js'
import * as z from 'zod'

export class DesktopAgent {
  constructor(config) {
    this.config = config
    this.llm = new LLM({
      baseURL: config.baseURL || process.env.LLM_BASE_URL,
      apiKey: config.apiKey || process.env.LLM_API_KEY,
      model: config.model || process.env.LLM_MODEL_NAME || 'qwen3.5-plus'
    })
    this.status = 'idle'
    this.abortController = new AbortController()
    this.history = []
  }

  async execute(task, onUpdate) {
    this.status = 'running'
    this.abortController = new AbortController()
    this.history = []

    let step = 0
    let maxSteps = this.config.maxSteps || 20

    onUpdate({ status: 'running', message: 'Starting task...', step })

    // Tools setup
    const tools = {
      done: {
        description: 'Complete the task. Text is your final response to the user.',
        inputSchema: z.object({
          text: z.string(),
        }),
        execute: async (input) => {
          return input.text
        }
      },
      click: {
        description: 'Click at a specific x, y coordinate',
        inputSchema: z.object({
          x: z.number(),
          y: z.number(),
        }),
        execute: async (input) => {
          await mouse.setPosition(new Point(input.x, input.y))
          await mouse.click(Button.LEFT)
          return `Clicked at ${input.x}, ${input.y}`
        }
      },
      type_text: {
        description: 'Type text using the keyboard',
        inputSchema: z.object({
          text: z.string()
        }),
        execute: async (input) => {
          await keyboard.type(input.text)
          return `Typed text: ${input.text}`
        }
      },
      press_key: {
        description: 'Press a specific key (e.g. ENTER, TAB, ESCAPE)',
        inputSchema: z.object({
          key: z.string()
        }),
        execute: async (input) => {
          const keyMap = {
            'ENTER': Key.Enter,
            'TAB': Key.Tab,
            'ESCAPE': Key.Escape,
            'SPACE': Key.Space
          }
          const nutKey = keyMap[input.key.toUpperCase()]
          if (nutKey) {
            await keyboard.pressKey(nutKey)
            await keyboard.releaseKey(nutKey)
            return `Pressed key: ${input.key}`
          } else {
            return `Unsupported key: ${input.key}`
          }
        }
      }
    }

    const messages = [
      { role: 'system', content: 'You are a desktop automation agent with native computer use. You can click and type. First, consider the user request and make a plan. Then execute tools sequentially. Call "done" when the task is fully complete.' },
      { role: 'user', content: task }
    ]

    while (step < maxSteps && !this.abortController.signal.aborted) {
      try {
        onUpdate({ status: 'running', message: `Step ${step + 1}: Analyzing screen...`, step })

        // Note: For full Anthropic/Qwen vision support, we would grab screenshot and attach as base64 image content here.
        // const screenshot = await screen.grab()
        // But for this simple text-based mock (with no full VLM implemented for nut-js yet), we just run the loop

        const result = await this.llm.invoke(
          messages,
          tools,
          this.abortController.signal
        )

        const toolName = result.toolCall.name
        const output = result.toolResult

        onUpdate({ status: 'running', message: `Step ${step + 1}: Executed action '${toolName}'. Result: ${output}`, step })

        messages.push({
          role: 'assistant',
          content: '', // Or assistant thinking message if present
          tool_calls: [{
            id: result.rawResponse.choices[0].message.tool_calls[0].id,
            type: 'function',
            function: {
              name: toolName,
              arguments: JSON.stringify(result.toolCall.args)
            }
          }]
        })

        messages.push({
          role: 'tool',
          tool_call_id: result.rawResponse.choices[0].message.tool_calls[0].id,
          name: toolName,
          content: output
        })

        if (toolName === 'done') {
           this.status = 'completed'
           onUpdate({ status: 'completed', message: `Task finished: ${output}` })
           return { success: true, data: output }
        }

        step++;
      } catch (err) {
        onUpdate({ status: 'error', message: err.message, step })
        return { success: false, data: err.message }
      }
    }

    if (step >= maxSteps) {
      onUpdate({ status: 'error', message: 'Max steps reached.' })
      return { success: false, data: 'Max steps reached' }
    }
  }

  stop() {
    this.abortController.abort()
    this.status = 'idle'
  }
}
