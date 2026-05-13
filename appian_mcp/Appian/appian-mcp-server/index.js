// appian-mcp-server/index.js
const https = require("https");
const readline = require("readline");

const APPIAN_API_KEY = process.env.APPIAN_API_KEY;
const APPIAN_BASE_URL = process.env.APPIAN_BASE_URL;
const APPIAN_ENDPOINT = "/suite/webapi/m2tTqA";
const APPIAN_APPS_ENDPOINT = "/suite/api/application";

function send(obj) {
  process.stdout.write(JSON.stringify(obj) + "\n");
}

function getFromAppian(path) {
  return new Promise((resolve, reject) => {
    const hostname = APPIAN_BASE_URL.replace(/^https?:\/\//, "");
    const options = {
      hostname,
      path,
      method: "GET",
      rejectUnauthorized: false,
      headers: {
        "Appian-API-Key": APPIAN_API_KEY,
        "Accept": "application/json",
      },
    };

    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try {
          resolve(JSON.parse(data));
        } catch {
          resolve({ raw: data, status_code: res.statusCode });
        }
      });
    });

    req.on("error", reject);
    req.end();
  });
}

function postToAppian(payload) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(payload);
    const options = {
      hostname: APPIAN_BASE_URL.replace("https://", ""),
      path: APPIAN_ENDPOINT,
      method: "POST",
      rejectUnauthorized: false, // handles corporate SSL
      headers: {
        "Appian-API-Key": APPIAN_API_KEY,
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(body),
      },
    };

    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try {
          resolve(JSON.parse(data));
        } catch {
          resolve({ raw: data, status_code: res.statusCode });
        }
      });
    });

    req.on("error", reject);
    req.write(body);
    req.end();
  });
}

function handle(req) {
  const method = req.method || "";
  const rid = req.id;

  if (method === "initialize") {
    send({
      jsonrpc: "2.0", id: rid,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "appian-hrms", version: "1.0.0" },
      },
    });

  } else if (method === "tools/list") {
    send({
      jsonrpc: "2.0", id: rid,
      result: {
        tools: [
          {
            name: "list_applications",
            description: "List all applications available in the Appian instance.",
            inputSchema: {
              type: "object",
              properties: {},
            },
          },
          {
            name: "submit_leave_request",
            description: "Submit a leave request for an employee in Appian",
            inputSchema: {
              type: "object",
              properties: {
                employeeName: { type: "string", description: "Full name of the employee" },
                startDate:    { type: "string", description: "Start date YYYY-MM-DD" },
                endDate:      { type: "string", description: "End date YYYY-MM-DD" },
                leaveType:    { type: "string", description: "Casual Leave / Sick Leave / Earned Leave" },
                reason:       { type: "string", description: "Reason for leave" },
              },
              required: ["employeeName", "startDate", "endDate"],
            },
          },
          {
            name: "submit_food_request",
            description: "Submit a food/meal request for an employee in Appian",
            inputSchema: {
              type: "object",
              properties: {
                employeeName:        { type: "string", description: "Full name of the employee" },
                mealDate:            { type: "string", description: "Date of meal YYYY-MM-DD" },
                mealType:            { type: "string", description: "Breakfast / Lunch / Dinner / Snacks" },
                items:               { type: "string", description: "Comma-separated food items" },
                specialInstructions: { type: "string", description: "Any special instructions" },
              },
              required: ["employeeName", "mealDate", "mealType", "items"],
            },
          },
          {
            name: "submit_reimbursement_request",
            description: "Submit a reimbursement/expense request for an employee in Appian",
            inputSchema: {
              type: "object",
              properties: {
                employeeName: { type: "string", description: "Full name of the employee" },
                expenseDate:  { type: "string", description: "Date of expense YYYY-MM-DD" },
                expenseType:  { type: "string", description: "Travel / Meals / Accommodation / Equipment" },
                amount:       { type: "number", description: "Expense amount" },
                currency:     { type: "string", description: "Currency e.g. INR" },
                description:  { type: "string", description: "Description of the expense" },
              },
              required: ["employeeName", "expenseDate", "expenseType", "amount"],
            },
          },
          {
            name: "submit_profile_update",
            description: "Submit a profile update request for an employee in Appian",
            inputSchema: {
              type: "object",
              properties: {
                employeeName:              { type: "string", description: "Full name of the employee" },
                updateType:                { type: "string", description: "Contact Update / Address Update / Bank Details Update" },
                phoneNumber:               { type: "string", description: "New phone number" },
                emergencyContactName:      { type: "string", description: "Emergency contact name" },
                emergencyContactRelation:  { type: "string", description: "Relation to employee" },
                emergencyContactPhone:     { type: "string", description: "Emergency contact phone" },
              },
              required: ["employeeName", "updateType"],
            },
          },
        ],
      },
    });

  } else if (method === "tools/call") {
    const tool = req.params?.name;
    const args = req.params?.arguments || {};

    if (tool === "list_applications") {
      getFromAppian(APPIAN_APPS_ENDPOINT)
        .then((data) => {
          send({
            jsonrpc: "2.0", id: rid,
            result: {
              content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
            },
          });
        })
        .catch((err) => {
          send({
            jsonrpc: "2.0", id: rid,
            result: {
              content: [{ type: "text", text: `Error: ${err.message}` }],
              isError: true,
            },
          });
        });
      return;
    }

    // Map tool name to request type
    const requestTypeMap = {
      submit_leave_request:       "Leave Request",
      submit_food_request:        "Food Request",
      submit_reimbursement_request: "Reimbursement Request",
      submit_profile_update:      "Profile Update",
    };

    const requestType = requestTypeMap[tool];

    if (!requestType) {
      send({
        jsonrpc: "2.0", id: rid,
        error: { code: -32601, message: `Unknown tool: ${tool}` },
      });
      return;
    }

    const payload = { request: requestType, ...args };

    postToAppian(payload)
      .then((data) => {
        send({
          jsonrpc: "2.0", id: rid,
          result: {
            content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
          },
        });
      })
      .catch((err) => {
        send({
          jsonrpc: "2.0", id: rid,
          result: {
            content: [{ type: "text", text: `Error: ${err.message}` }],
            isError: true,
          },
        });
      });

  } else if (method === "notifications/initialized") {
    // no response needed

  } else if (rid !== undefined) {
    send({
      jsonrpc: "2.0", id: rid,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  }
}

const rl = readline.createInterface({ input: process.stdin });
rl.on("line", (line) => {
  line = line.trim();
  if (!line) return;
  try {
    handle(JSON.parse(line));
  } catch (e) {
    // ignore malformed input
  }
});