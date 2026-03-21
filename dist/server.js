#!/usr/bin/env node
/**
 * ACP Bridge Server
 *
 * Spawns a CLI agent process (e.g. `gemini --acp`) and bridges its stdio
 * ACP transport to WebSocket, so any browser or WebSocket client can
 * talk to the agent using the Agent Client Protocol.
 *
 * Usage:
 *   node dist/server.js [options]
 *
 * Options:
 *   --port <n>       HTTP / WS port (default: 3000, env: PORT)
 *   --command <cmd>  Full command to run, e.g. "gemini --acp"
 *                    (default: "gemini --acp", env: ACP_COMMAND)
 *   --cwd <dir>      Default working directory for agent sessions
 *                    (default: process.cwd(), env: ACP_CWD)
 *
 * WebSocket endpoint: ws://localhost:<port>/ws
 *   Query params (override per-connection):
 *     ?command=gemini+--acp   URL-encoded full command string
 *     ?cwd=/path/to/project   Working directory
 */
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { Readable, Writable } from "node:stream";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { WebSocketServer, WebSocket } from "ws";
import { AgentSideConnection, ClientSideConnection, ndJsonStream, } from "@agentclientprotocol/sdk";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------
// How long (ms) to keep the subprocess alive after the WebSocket disconnects.
// A long grace period lets OAuth callback servers finish even if the user
// navigates away from the SPA mid-flow.
const GRACE_PERIOD_MS = parseInt(process.env.ACP_GRACE_PERIOD_MS ?? String(5 * 60 * 1000), // 5 minutes
10);
function parseConfig() {
    const argv = process.argv.slice(2);
    let rawCommand = process.env.ACP_COMMAND ?? "gemini --acp";
    let port = parseInt(process.env.PORT ?? "3000", 10);
    let defaultCwd = process.env.ACP_CWD ?? process.cwd();
    for (let i = 0; i < argv.length; i++) {
        if (argv[i] === "--port" && argv[i + 1]) {
            port = parseInt(argv[++i], 10);
        }
        else if (argv[i] === "--command" && argv[i + 1]) {
            rawCommand = argv[++i];
        }
        else if (argv[i] === "--cwd" && argv[i + 1]) {
            defaultCwd = argv[++i];
        }
        else if (!argv[i].startsWith("--")) {
            rawCommand = argv.slice(i).join(" ");
            break;
        }
    }
    const parts = rawCommand.trim().split(/\s+/);
    return {
        port,
        command: parts[0],
        cmdArgs: parts.slice(1),
        defaultCwd,
    };
}
const config = parseConfig();
// ---------------------------------------------------------------------------
// WebSocket ↔ ACP Stream adapter
//
// The SDK's Stream type is { readable: ReadableStream<AnyMessage>,
//                             writable: WritableStream<AnyMessage> }.
// WebSocket messages are already serialized JSON strings, so we parse /
// stringify them here rather than going through the ndJson layer.
// ---------------------------------------------------------------------------
function createWebSocketStream(ws) {
    let controller;
    const readable = new ReadableStream({
        start(c) {
            controller = c;
            ws.on("message", (raw) => {
                const text = Buffer.isBuffer(raw)
                    ? raw.toString("utf8")
                    : Array.isArray(raw)
                        ? Buffer.concat(raw).toString("utf8")
                        : Buffer.from(raw).toString("utf8");
                try {
                    controller.enqueue(JSON.parse(text));
                }
                catch {
                    /* ignore malformed messages */
                }
            });
            ws.on("close", () => {
                try {
                    controller.close();
                }
                catch {
                    /* already closed */
                }
            });
            ws.on("error", (err) => {
                try {
                    controller.error(err);
                }
                catch {
                    /* already errored */
                }
            });
        },
    });
    const writable = new WritableStream({
        write(msg) {
            if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify(msg));
            }
        },
    });
    // The Stream type expects AnyMessage generics, but structurally compatible.
    return { readable, writable };
}
// ---------------------------------------------------------------------------
// Bridge: one WebSocket connection ↔ one subprocess
// ---------------------------------------------------------------------------
function createBridge(ws, command, cmdArgs, cwd) {
    console.log(`[bridge] spawn  ${command} ${cmdArgs.join(" ")}  (cwd=${cwd})`);
    const proc = spawn(command, cmdArgs, {
        cwd,
        stdio: ["pipe", "pipe", "pipe"],
        // On Windows the command might be a .cmd/.bat shim; shell:true handles that.
        shell: process.platform === "win32",
    });
    proc.stderr?.on("data", (chunk) => {
        const text = chunk.toString("utf8");
        process.stderr.write(`[agent] ${text}`);
        // Forward to the WebSocket client as a bridge notification so the SPA can
        // display OAuth URLs and other diagnostic output.
        if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({
                jsonrpc: "2.0",
                method: "_bridge/agentStderr",
                params: { text },
            }));
        }
    });
    proc.on("error", (err) => {
        console.error(`[bridge] spawn error: ${err.message}`);
        if (ws.readyState === WebSocket.OPEN) {
            ws.close(1011, `spawn failed: ${err.message}`);
        }
    });
    let killTimer = null;
    proc.on("exit", (code, signal) => {
        if (killTimer)
            clearTimeout(killTimer);
        console.log(`[bridge] process exited  code=${code}  signal=${signal}`);
        if (ws.readyState === WebSocket.OPEN) {
            ws.close(1000, "agent process exited");
        }
    });
    ws.on("close", () => {
        // Do NOT kill immediately — the agent may be mid-OAuth flow with a local
        // HTTP server that needs to stay alive until the browser callback arrives.
        console.log(`[bridge] ws closed – subprocess will be killed in ${GRACE_PERIOD_MS / 1000}s`);
        killTimer = setTimeout(() => {
            console.log("[bridge] grace period expired, killing subprocess");
            proc.kill();
        }, GRACE_PERIOD_MS);
    });
    // ---- stdio stream to subprocess (subprocess IS the agent) ---------------
    const subprocStream = ndJsonStream(Writable.toWeb(proc.stdin), Readable.toWeb(proc.stdout));
    // ---- Proxy wiring --------------------------------------------------------
    // wsAgentConn is set below; captured by reference in the proxy client closure.
    let wsAgentConn;
    // Track TerminalHandles so we can dispatch subsequent terminal/* calls.
    const terminals = new Map();
    // ClientSideConnection: bridge ←(client side)→ subprocess
    // The "client" here is the bridge itself, forwarding agent → ws callbacks.
    const subprocConn = new ClientSideConnection((_agentRef) => ({
        // ---- Notifications from agent → forward to WS client ----------------
        sessionUpdate: (p) => wsAgentConn.sessionUpdate(p),
        // ---- Requests from agent → forward to WS client ---------------------
        requestPermission: (p) => wsAgentConn.requestPermission(p),
        // ---- Optional file-system callbacks ----------------------------------
        readTextFile: (p) => wsAgentConn.readTextFile(p),
        writeTextFile: (p) => wsAgentConn.writeTextFile(p),
        // ---- Optional terminal callbacks ------------------------------------
        createTerminal: async (p) => {
            const handle = await wsAgentConn.createTerminal(p);
            terminals.set(handle.id, handle);
            return { terminalId: handle.id };
        },
        terminalOutput: async (p) => {
            const h = terminals.get(p.terminalId);
            if (!h)
                throw new Error(`terminal ${p.terminalId} not found`);
            return h.currentOutput();
        },
        waitForTerminalExit: async (p) => {
            const h = terminals.get(p.terminalId);
            if (!h)
                throw new Error(`terminal ${p.terminalId} not found`);
            return h.waitForExit();
        },
        killTerminal: async (p) => {
            const h = terminals.get(p.terminalId);
            if (!h)
                throw new Error(`terminal ${p.terminalId} not found`);
            return h.kill();
        },
        releaseTerminal: async (p) => {
            const h = terminals.get(p.terminalId);
            if (!h)
                throw new Error(`terminal ${p.terminalId} not found`);
            const res = await h.release();
            terminals.delete(p.terminalId);
            return res;
        },
        // ---- Extension pass-through -----------------------------------------
        extMethod: (m, p) => wsAgentConn.extMethod(m, p),
        extNotification: (m, p) => wsAgentConn.extNotification(m, p),
    }), subprocStream);
    // AgentSideConnection: bridge ←(agent side)→ WS client
    // The "agent" here is the bridge itself, forwarding WS client → subprocess.
    wsAgentConn = new AgentSideConnection((_conn) => ({
        // ---- Required methods -----------------------------------------------
        initialize: (p) => subprocConn.initialize(p),
        newSession: (p) => subprocConn.newSession(p),
        authenticate: (p) => subprocConn.authenticate(p),
        prompt: (p) => subprocConn.prompt(p),
        cancel: (p) => subprocConn.cancel(p),
        // ---- Optional methods -----------------------------------------------
        loadSession: (p) => subprocConn.loadSession(p),
        listSessions: (p) => subprocConn.listSessions(p),
        setSessionMode: (p) => subprocConn.setSessionMode(p),
        setSessionConfigOption: (p) => subprocConn.setSessionConfigOption(p),
        unstable_forkSession: (p) => subprocConn.unstable_forkSession(p),
        unstable_resumeSession: (p) => subprocConn.unstable_resumeSession(p),
        unstable_closeSession: (p) => subprocConn.unstable_closeSession(p),
        unstable_setSessionModel: (p) => subprocConn.unstable_setSessionModel(p),
        // ---- Extension pass-through -----------------------------------------
        extMethod: (m, p) => subprocConn.extMethod(m, p),
        extNotification: (m, p) => subprocConn.extNotification(m, p),
    }), createWebSocketStream(ws));
    // If subprocess closes first, make sure we clean up the ws stream too.
    subprocConn.closed.then(() => {
        if (ws.readyState === WebSocket.OPEN)
            ws.close(1000, "agent closed");
    });
}
// ---------------------------------------------------------------------------
// HTTP + WebSocket server
// ---------------------------------------------------------------------------
const app = express();
// Config endpoint consumed by the SPA on load.
app.get("/api/config", (_req, res) => {
    res.json({
        command: `${config.command} ${config.cmdArgs.join(" ")}`.trim(),
        cwd: config.defaultCwd,
    });
});
// Serve the SPA — look for dist/public first (production build), then src/public (dev / fallback).
const distPublic = path.join(__dirname, "public");
const srcPublic = path.join(__dirname, "..", "src", "public");
const publicDir = existsSync(distPublic) ? distPublic : srcPublic;
app.use(express.static(publicDir));
const httpServer = createServer(app);
const wss = new WebSocketServer({ server: httpServer, path: "/ws" });
wss.on("connection", (ws, req) => {
    const url = new URL(req.url ?? "/ws", "http://localhost");
    const rawCmd = url.searchParams.get("command") ??
        `${config.command} ${config.cmdArgs.join(" ")}`.trim();
    const parts = rawCmd.trim().split(/\s+/);
    const exe = parts[0];
    const args = parts.slice(1);
    const cwd = url.searchParams.get("cwd") ?? config.defaultCwd;
    console.log(`[server] new connection  addr=${req.socket.remoteAddress}`);
    createBridge(ws, exe, args, cwd);
});
httpServer.listen(config.port, () => {
    const cmd = `${config.command} ${config.cmdArgs.join(" ")}`.trim();
    console.log(`\n🌉  ACP Bridge`);
    console.log(`   Web UI       → http://localhost:${config.port}`);
    console.log(`   WS           → ws://localhost:${config.port}/ws`);
    console.log(`   Command      → ${cmd}`);
    console.log(`   CWD          → ${config.defaultCwd}`);
    console.log(`   Grace period → ${GRACE_PERIOD_MS / 1000}s  (ACP_GRACE_PERIOD_MS to override)\n`);
});
