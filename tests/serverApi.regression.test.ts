import assert from "node:assert/strict";
import http from "node:http";
import express from "express";
import { createApiV1Router } from "../server/routes/apiV1";
import { DEFAULT_SETTINGS, makeCabinet } from "../src/lib/defaults";
import { kickH } from "../src/lib/model";
import { defaultRoomConfig, generateRoomParts } from "../src/lib/polyboard";

async function runTests() {
  // 1. Continuous plinth honors per-cabinet kickHeight override
  {
    const base = { ...makeCabinet("base", 600, 720, 560, "Base 140"), hasToeKick: true, kickHeight: 140 };
    const baseRoom = defaultRoomConfig();
    const project = {
      name: "Test",
      reference: "",
      date: "",
      customer: "",
      notes: "",
      room: {
        ...baseRoom,
        enabled: true,
        continuousPlinth: true,
        countertop: { ...baseRoom.countertop, enabled: true },
      },
    };
    const parts = generateRoomParts(project, [base], DEFAULT_SETTINGS);
    const plinth = parts.find((p) => p.cabId.startsWith("room:plinth:"));
    assert.ok(plinth, "continuous plinth part should be emitted for kicked base cabinets");
    assert.equal(plinth.h, 140, "continuous plinth fascia should honor per-cabinet kickHeight");
    assert.equal(kickH(base, DEFAULT_SETTINGS), 140, "kickH returns per-cabinet kickHeight");
  }

  // 2. Express API v1 routes & input validation
  const app = express();
  app.use(express.json({ limit: "8mb" }));
  app.use("/api/v1", createApiV1Router());
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr === "object", "ephemeral test server bound");
    const baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;

    // Health check
    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as { ok: boolean; dialectsCount: number };
    assert.equal(healthJson.ok, true);
    assert.ok(healthJson.dialectsCount > 0);

    // Recalculate rejects invalid height/depth bounds
    const badHeightRes = await fetch(`${baseUrl}/cabinets/recalculate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cabinet: { ...makeCabinet("base", 600, 720, 560, "Bad Height"), height: 99999 } }),
    });
    assert.equal(badHeightRes.status, 400);

    const badDepthRes = await fetch(`${baseUrl}/cabinets/recalculate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cabinet: { ...makeCabinet("base", 600, 720, 560, "Bad Depth"), depth: 10 } }),
    });
    assert.equal(badDepthRes.status, 400);

    // CNC emit validates sheetIndex
    const cab = makeCabinet("base", 600, 720, 560, "CNC Test");
    const negSheetRes = await fetch(`${baseUrl}/cnc/emit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cabinets: [cab], sheetIndex: -1 }),
    });
    assert.equal(negSheetRes.status, 400);

    const outOfRangeRes = await fetch(`${baseUrl}/cnc/emit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cabinets: [cab], sheetIndex: 999 }),
    });
    assert.equal(outOfRangeRes.status, 400);

    const okEmitRes = await fetch(`${baseUrl}/cnc/emit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cabinets: [cab], sheetIndex: 0 }),
    });
    assert.equal(okEmitRes.status, 200);
    const emitJson = (await okEmitRes.json()) as { lineCount: number; program: string };
    assert.ok(emitJson.lineCount > 0 && emitJson.program.length > 0);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  console.log("[PASS] serverApi.regression.test.ts");
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
