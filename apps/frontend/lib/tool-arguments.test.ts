import { describe, expect, it } from "vitest";

import { buildToolArguments, createToolArgumentInputs } from "./tool-arguments";

describe("createToolArgumentInputs", () => {
  const schema = {
    type: "object",
    properties: {
      query: { type: "string", description: "Search query" },
      time_range: { type: "string", enum: ["day", "week"] },
      num_results: { type: "integer", minimum: 1 },
      safe: { type: "boolean" },
      filters: { type: "object" },
      sort: { type: "string", default: "relevance" },
      limit: { type: "integer", default: 10 },
    },
    required: ["query"],
  };

  it("starts optional inputs empty so untouched fields are omitted", () => {
    const inputs = createToolArgumentInputs(schema);

    expect(inputs.find((input) => input.key === "query")).toEqual({
      key: "query",
      value: "",
      type: "text",
      required: true,
      description: "Search query",
    });
    for (const key of [
      "time_range",
      "num_results",
      "safe",
      "filters",
      "sort",
      "limit",
    ]) {
      const input = inputs.find((item) => item.key === key);
      expect(input?.value).toBe("");
      expect(input?.required).toBe(false);
    }
  });

  it("uses schema defaults and type fallbacks for required inputs", () => {
    const inputs = createToolArgumentInputs({
      properties: {
        count: { type: "number" },
        enabled: { type: "boolean", default: true },
        items: { type: "array", default: ["a"] },
        name: { type: "string", default: "demo" },
      },
      required: ["count", "enabled", "items", "name"],
    });

    expect(inputs).toEqual([
      { key: "count", value: "0", type: "number", required: true },
      { key: "enabled", value: "true", type: "boolean", required: true },
      {
        key: "items",
        value: JSON.stringify(["a"], null, 2),
        type: "json",
        required: true,
      },
      { key: "name", value: "demo", type: "text", required: true },
    ]);
  });
});

describe("buildToolArguments", () => {
  it("omits optional arguments that were left empty", () => {
    const inputs = createToolArgumentInputs({
      properties: {
        query: { type: "string" },
        time_range: { type: "string" },
        num_results: { type: "integer" },
        safe: { type: "boolean" },
        filters: { type: "object" },
      },
      required: ["query"],
    });
    inputs.find((input) => input.key === "query")!.value = "ollama MTP";

    const result = buildToolArguments(inputs);

    expect(result).toEqual({
      ok: true,
      arguments: { query: "ollama MTP" },
    });
  });

  it("includes optional arguments once the user fills them in", () => {
    const inputs = createToolArgumentInputs({
      properties: {
        query: { type: "string" },
        num_results: { type: "integer" },
        safe: { type: "boolean" },
        filters: { type: "object" },
      },
      required: ["query"],
    });
    inputs.find((input) => input.key === "query")!.value = "ollama";
    inputs.find((input) => input.key === "num_results")!.value = "5";
    inputs.find((input) => input.key === "safe")!.value = "true";
    inputs.find((input) => input.key === "filters")!.value = '{"lang":"en"}';

    expect(buildToolArguments(inputs)).toEqual({
      ok: true,
      arguments: {
        query: "ollama",
        num_results: 5,
        safe: true,
        filters: { lang: "en" },
      },
    });
  });

  it("reports invalid JSON for a filled-in optional object argument", () => {
    const inputs = createToolArgumentInputs({
      properties: {
        filters: { type: "object" },
      },
      required: [],
    });
    inputs[0].value = "{not json";

    expect(buildToolArguments(inputs)).toEqual({
      ok: false,
      paramName: "filters",
    });
  });

  it("keeps required empty strings and zero values", () => {
    const inputs = createToolArgumentInputs({
      properties: {
        text: { type: "string" },
        count: { type: "number" },
      },
      required: ["text", "count"],
    });

    expect(buildToolArguments(inputs)).toEqual({
      ok: true,
      arguments: { text: "", count: 0 },
    });
  });
});
