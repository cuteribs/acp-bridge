

---

## Method: **initialize**

### request

```JSON
{
    "jsonrpc": "2.0",
    "id": 0,
    "method": "initialize",
    "params": {
        "clientCapabilities": {
            "_meta": {
                "terminal-auth": true
            },
            "auth": {
                "terminal": false
            },
            "fs": {
                "readTextFile": false,
                "writeTextFile": false
            },
            "terminal": false
        },
        "clientInfo": {
            "name": "acp-bridge-web",
            "title": "ACP Bridge Web",
            "version": "1.0.0"
        },
        "protocolVersion": 1
    }
}
```

### response

```JSON
{
    "jsonrpc": "2.0",
    "id": 0,
    "result": {
        "protocolVersion": 1,
        "agentCapabilities": {
            "loadSession": true,
            "mcpCapabilities": {
                "http": true,
                "sse": true
            },
            "promptCapabilities": {
                "embeddedContext": true,
                "image": true
            },
            "sessionCapabilities": {
                "fork": {},
                "list": {},
                "resume": {}
            }
        },
        "authMethods": [{
                "description": "Run `opencode auth login` in the terminal",
                "name": "Login with opencode",
                "id": "opencode-login",
                "_meta": {
                    "terminal-auth": {
                        "command": "opencode",
                        "args": ["auth", "login"],
                        "label": "OpenCode Login"
                    }
                }
            }
        ],
        "agentInfo": {
            "name": "OpenCode",
            "version": "1.2.27"
        }
    }
}
```
---

## Method: **session/new**

### request

```javascript
{
  jsonrpc: '2.0',
  id: 1,
  method: 'session/new',
  params: { cwd: 'E:\\git\\acp-bridge', mcpServers: [] }
}
```

### response

```JSON
{
    "jsonrpc": "2.0",
    "id": 1,
    "result": {
        "sessionId": "e6861618-3cf7-466a-8587-9cb00a6e48a2",
        "models": {
            "availableModels": [{
                    "modelId": "gemini-3-pro-preview",
                    "name": "Gemini 3 Pro (Preview)",
                    "description": "Gemini 3 Pro (Preview)",
                    "_meta": {
                        "copilotUsage": "1x",
                        "copilotEnablement": "enabled"
                    }
                }, {
                    "modelId": "gpt-5.4",
                    "name": "GPT-5.4",
                    "description": "GPT-5.4",
                    "_meta": {
                        "copilotUsage": "1x",
                        "copilotEnablement": "enabled"
                    }
                }, {
                    "modelId": "gpt-5.3-codex",
                    "name": "GPT-5.3-Codex",
                    "description": "GPT-5.3-Codex",
                    "_meta": {
                        "copilotUsage": "1x",
                        "copilotEnablement": "enabled"
                    }
                }, {
                    "modelId": "gpt-5.2-codex",
                    "name": "GPT-5.2-Codex",
                    "description": "GPT-5.2-Codex",
                    "_meta": {
                        "copilotUsage": "1x",
                        "copilotEnablement": "enabled"
                    }
                }, {
                    "modelId": "gpt-5.2",
                    "name": "GPT-5.2",
                    "description": "GPT-5.2",
                    "_meta": {
                        "copilotUsage": "1x",
                        "copilotEnablement": "enabled"
                    }
                }, {
                    "modelId": "gpt-5.1-codex-max",
                    "name": "GPT-5.1-Codex-Max",
                    "description": "GPT-5.1-Codex-Max",
                    "_meta": {
                        "copilotUsage": "1x",
                        "copilotEnablement": "enabled"
                    }
                }, {
                    "modelId": "gpt-5.1-codex",
                    "name": "GPT-5.1-Codex",
                    "description": "GPT-5.1-Codex",
                    "_meta": {
                        "copilotUsage": "1x",
                        "copilotEnablement": "enabled"
                    }
                }, {
                    "modelId": "gpt-5.1",
                    "name": "GPT-5.1",
                    "description": "GPT-5.1",
                    "_meta": {
                        "copilotUsage": "1x",
                        "copilotEnablement": "enabled"
                    }
                }, {
                    "modelId": "gpt-5.4-mini",
                    "name": "GPT-5.4 mini",
                    "description": "GPT-5.4 mini",
                    "_meta": {
                        "copilotUsage": "0.33x",
                        "copilotEnablement": "enabled"
                    }
                }, {
                    "modelId": "gpt-5.1-codex-mini",
                    "name": "GPT-5.1-Codex-Mini",
                    "description": "GPT-5.1-Codex-Mini",
                    "_meta": {
                        "copilotUsage": "0.33x",
                        "copilotEnablement": "enabled"
                    }
                }, {
                    "modelId": "gpt-5-mini",
                    "name": "GPT-5 mini",
                    "description": "GPT-5 mini",
                    "_meta": {
                        "copilotUsage": "0x",
                        "copilotEnablement": "enabled"
                    }
                }, {
                    "modelId": "gpt-4.1",
                    "name": "GPT-4.1",
                    "description": "GPT-4.1",
                    "_meta": {
                        "copilotUsage": "0x",
                        "copilotEnablement": "enabled"
                    }
                }
            ],
            "currentModelId": "gemini-3-pro-preview"
        },
        "modes": {
            "availableModes": [{
                    "id": "https://agentclientprotocol.com/protocol/session-modes#agent",
                    "name": "Agent",
                    "description": "Default agent mode for conversational interactions"
                }, {
                    "id": "https://agentclientprotocol.com/protocol/session-modes#plan",
                    "name": "Plan",
                    "description": "Plan mode for creating and executing multi-step plans"
                }, {
                    "id": "https://agentclientprotocol.com/protocol/session-modes#autopilot",
                    "name": "Autopilot",
                    "description": "Autonomous mode that runs until task completion without user interaction (experimental)"
                }
            ],
            "currentModeId": "https://agentclientprotocol.com/protocol/session-modes#agent"
        },
        "configOptions": [{
                "type": "select",
                "id": "mode",
                "name": "Mode",
                "currentValue": "https://agentclientprotocol.com/protocol/session-modes#agent",
                "options": [{
                        "value": "https://agentclientprotocol.com/protocol/session-modes#agent",
                        "name": "Agent"
                    }, {
                        "value": "https://agentclientprotocol.com/protocol/session-modes#plan",
                        "name": "Plan"
                    }, {
                        "value": "https://agentclientprotocol.com/protocol/session-modes#autopilot",
                        "name": "Autopilot"
                    }
                ],
                "category": "mode"
            }, {
                "type": "select",
                "id": "model",
                "name": "Model",
                "currentValue": "gemini-3-pro-preview",
                "options": [{
                        "value": "gemini-3-pro-preview",
                        "name": "Gemini 3 Pro (Preview)"
                    }, {
                        "value": "gpt-5.4",
                        "name": "GPT-5.4"
                    }, {
                        "value": "gpt-5.3-codex",
                        "name": "GPT-5.3-Codex"
                    }, {
                        "value": "gpt-5.2-codex",
                        "name": "GPT-5.2-Codex"
                    }, {
                        "value": "gpt-5.2",
                        "name": "GPT-5.2"
                    }, {
                        "value": "gpt-5.1-codex-max",
                        "name": "GPT-5.1-Codex-Max"
                    }, {
                        "value": "gpt-5.1-codex",
                        "name": "GPT-5.1-Codex"
                    }, {
                        "value": "gpt-5.1",
                        "name": "GPT-5.1"
                    }, {
                        "value": "gpt-5.4-mini",
                        "name": "GPT-5.4 mini"
                    }, {
                        "value": "gpt-5.1-codex-mini",
                        "name": "GPT-5.1-Codex-Mini"
                    }, {
                        "value": "gpt-5-mini",
                        "name": "GPT-5 mini"
                    }, {
                        "value": "gpt-4.1",
                        "name": "GPT-4.1"
                    }
                ],
                "category": "model"
            }
        ]
    }
}
```

---













