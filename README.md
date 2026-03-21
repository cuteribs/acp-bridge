# ACP Bridge

A bridge service that launches a CLI agent (e.g. `gemini --acp`) and proxies its
stdio ACP transport to WebSocket.  It also serves a single-page web UI so you can
chat with any ACP-compatible agent directly in the browser.

```
Browser / WS client
     │  WebSocket  (JSON-RPC 2.0 messages)
     ▼
 ACP Bridge  (AgentSideConnection ↔ ClientSideConnection)
     │  stdio  (ndjson / ACP)
     ▼
CLI agent process  (e.g. gemini --acp)
```

## Install

```bash
npm install
npm run build
```

## Run

```bash
# default command is "gemini --acp"
npm start

# custom command
node dist/server.js --command "gemini --acp" --port 3000 --cwd /my/project

# or via env vars
PORT=8080 ACP_COMMAND="my-agent --acp" ACP_CWD=/workspace node dist/server.js
```

Then open **http://localhost:3000** in your browser.

## Development

```bash
npm run dev   # runs with tsx (no build step)
```

## WebSocket API

Connect to `ws://localhost:3000/ws` using any ACP-compatible client.

Query parameters (optional — override server defaults per connection):

| Param     | Example                | Description                  |
|-----------|------------------------|------------------------------|
| `command` | `gemini+--acp`         | Full command to spawn        |
| `cwd`     | `/home/user/project`   | Working directory for agent  |

The bridge fully proxies the [Agent Client Protocol](https://agentclientprotocol.com):
`initialize` → `session/new` → `session/prompt` + `session/update` + tool calls, etc.

## Web UI features

- Configure bridge URL, agent command, and working directory
- Connect / disconnect
- Create multiple independent sessions
- Chat with streaming agent responses
- Tool-call display (expandable with status updates)
- Permission-request dialogs
- Agent plan display
- Cancel an in-progress prompt (`session/cancel`)
- File writes offered as browser downloads
