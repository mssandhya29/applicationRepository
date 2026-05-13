# Appian MCP Server Setup

## Quick Start (Node.js — no install needed)

1. Unzip this folder to:  `C:\Users\<you>\Desktop\VS Code\Appian`
2. Open that folder in your terminal
3. Run Claude Code:  `claude`
4. Type `/mcp` inside Claude Code — you should see **appian** listed ✅

## How it works

`.claude.json` tells Claude Code to launch `node ./appian-mcp-server/index.js`
using the `APPIAN_API_KEY` and `APPIAN_BASE_URL` already baked in.

The server uses only Node.js built-in modules (https, readline) — **no npm install required**.

## Tools exposed

| Tool | What it does |
|------|-------------|
| `list_applications` | List all applications in the Appian instance |
| `submit_leave_request` | Submit a leave request |
| `submit_food_request` | Submit a food/meal request |
| `submit_reimbursement_request` | Submit an expense claim |
| `submit_profile_update` | Update employee profile |

## Troubleshooting

- **MCP not showing?** → Make sure you're running `claude` from inside the `Appian` folder
- **node not found?** → Run `node --version` to confirm Node.js is installed
- **Auth error?** → The API key in `.claude.json` may have expired; replace it

## Python alternative (optional)

If you prefer Python, update `.claude.json` to:
```json
{
  "mcpServers": {
    "appian": {
      "command": "python",
      "args": ["./appian_mcp_server.py"],
      "env": {
        "APPIAN_API_KEY": "<your-key-here>"
      }
    }
  }
}
```
Then run:  `pip install requests python-dotenv`
