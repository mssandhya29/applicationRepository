import json
import sys
import os
import requests
from dotenv import load_dotenv

load_dotenv()

APPIAN_API_KEY   = os.getenv("APPIAN_API_KEY")
APPIAN_BASE_URL  = os.getenv("APPIAN_BASE_URL", "https://appiandev.wns.com")
APPIAN_URL       = f"{APPIAN_BASE_URL}/suite/webapi/m2tTqA"
APPIAN_APPS_URL  = f"{APPIAN_BASE_URL}/suite/api/application"

def send(obj):
    sys.stdout.write(json.dumps(obj) + "\n")
    sys.stdout.flush()

def handle(req):
    method = req.get("method", "")
    rid    = req.get("id")

    if method == "initialize":
        send({
            "jsonrpc": "2.0", "id": rid,
            "result": {
                "protocolVersion": "2024-11-05",
                "capabilities": {"tools": {}},
                "serverInfo": {"name": "appian-hrms", "version": "1.0.0"}
            }
        })

    elif method == "tools/list":
        send({
            "jsonrpc": "2.0", "id": rid,
            "result": {
                "tools": [
                {
                    "name": "list_applications",
                    "description": "List all applications available in the Appian instance.",
                    "inputSchema": {
                        "type": "object",
                        "properties": {}
                    }
                },
                {
                    "name": "submit_hrms_request",
                    "description": (
                        "Submit an HRMS request to Appian. "
                        "Handles Leave Request, Food Request, "
                        "Reimbursement Request, and Profile Update."
                    ),
                    "inputSchema": {
                        "type": "object",
                        "properties": {
                            "request":       {"type": "string",  "description": "One of: Leave Request, Food Request, Reimbursement Request, Profile Update"},
                            "employeeName":  {"type": "string",  "description": "Full name of the employee"},
                            "startDate":     {"type": "string",  "description": "Start date YYYY-MM-DD"},
                            "endDate":       {"type": "string",  "description": "End date YYYY-MM-DD"},
                            "leaveType":     {"type": "string",  "description": "Casual Leave / Sick Leave / Earned Leave etc."},
                            "reason":        {"type": "string",  "description": "Reason for leave"},
                            "mealDate":      {"type": "string",  "description": "Date of meal YYYY-MM-DD"},
                            "mealType":      {"type": "string",  "description": "Breakfast / Lunch / Dinner / Snacks"},
                            "items":         {"type": "string",  "description": "Comma-separated food items"},
                            "expenseDate":   {"type": "string",  "description": "Date of expense YYYY-MM-DD"},
                            "expenseType":   {"type": "string",  "description": "Travel / Meals / Accommodation / Equipment"},
                            "amount":        {"type": "number",  "description": "Expense amount"},
                            "currency":      {"type": "string",  "description": "Currency code e.g. INR"},
                            "description":   {"type": "string",  "description": "Description of expense"},
                            "updateType":    {"type": "string",  "description": "Contact Update / Address Update / Bank Details Update"},
                            "phoneNumber":   {"type": "string",  "description": "New phone number"},
                            "emergencyContactName":     {"type": "string"},
                            "emergencyContactRelation": {"type": "string"},
                            "emergencyContactPhone":    {"type": "string"},
                        },
                        "required": ["request", "employeeName"]
                    }
                }
                ]
            }
        })

    elif method == "tools/call":
        tool = req.get("params", {}).get("name")
        args = req.get("params", {}).get("arguments", {})

        if tool == "list_applications":
            try:
                resp = requests.get(
                    APPIAN_APPS_URL,
                    headers={
                        "Appian-API-Key": APPIAN_API_KEY,
                        "Accept": "application/json"
                    },
                    verify=False,
                    timeout=30
                )
                try:
                    data = resp.json()
                except Exception:
                    data = {"raw": resp.text, "status_code": resp.status_code}
                send({
                    "jsonrpc": "2.0", "id": rid,
                    "result": {
                        "content": [{"type": "text", "text": json.dumps(data, indent=2)}]
                    }
                })
            except Exception as e:
                send({
                    "jsonrpc": "2.0", "id": rid,
                    "result": {
                        "content": [{"type": "text", "text": f"Error: {str(e)}"}],
                        "isError": True
                    }
                })

        elif tool == "submit_hrms_request":
            try:
                resp = requests.post(
                    APPIAN_URL,
                    json=args,
                    headers={
                        "Appian-API-Key": APPIAN_API_KEY,
                        "Content-Type":   "application/json"
                    },
                    verify=False,
                    timeout=30
                )
                try:
                    data = resp.json()
                except Exception:
                    data = {"raw": resp.text, "status_code": resp.status_code}

                send({
                    "jsonrpc": "2.0", "id": rid,
                    "result": {
                        "content": [{"type": "text", "text": json.dumps(data, indent=2)}]
                    }
                })
            except Exception as e:
                send({
                    "jsonrpc": "2.0", "id": rid,
                    "result": {
                        "content": [{"type": "text", "text": f"Error: {str(e)}"}],
                        "isError": True
                    }
                })
        else:
            send({
                "jsonrpc": "2.0", "id": rid,
                "error": {"code": -32601, "message": f"Unknown tool: {tool}"}
            })

    elif method == "notifications/initialized":
        pass  # notification — no response needed

    else:
        if rid is not None:
            send({
                "jsonrpc": "2.0", "id": rid,
                "error": {"code": -32601, "message": f"Method not found: {method}"}
            })

def main():
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            handle(json.loads(line))
        except json.JSONDecodeError:
            pass

if __name__ == "__main__":
    main()