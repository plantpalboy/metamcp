export interface ToolArgumentInput {
  key: string;
  value: string;
  type: string;
  required: boolean;
  description?: string;
}

interface JsonSchemaProperty {
  type?: string;
  default?: unknown;
  example?: unknown;
  description?: string;
  [key: string]: unknown;
}

interface ToolInputSchema {
  properties?: Record<string, JsonSchemaProperty>;
  required?: string[];
}

export type BuildToolArgumentsResult =
  | { ok: true; arguments: Record<string, unknown> }
  | { ok: false; paramName: string };

function inputTypeForSchema(schema: JsonSchemaProperty): string {
  if (schema.type === "number" || schema.type === "integer") {
    return "number";
  }
  if (schema.type === "boolean") {
    return "boolean";
  }
  if (
    schema.type === "string" ||
    schema.type === "array" ||
    schema.type === "object"
  ) {
    return schema.type === "string" ? "text" : "json";
  }
  return "json";
}

function requiredDefaultValueForSchema(schema: JsonSchemaProperty): string {
  if (schema.type === "string") {
    return (schema.default as string) || (schema.example as string) || "";
  }
  if (schema.type === "number" || schema.type === "integer") {
    return schema.default?.toString() || schema.example?.toString() || "0";
  }
  if (schema.type === "boolean") {
    return schema.default?.toString() || "false";
  }
  if (schema.type === "array" || schema.type === "object") {
    return JSON.stringify(
      schema.default || schema.example || (schema.type === "array" ? [] : {}),
      null,
      2,
    );
  }
  return JSON.stringify(schema.default || schema.example || null, null, 2);
}

/**
 * Builds the form inputs for a tool's input schema.
 *
 * Required arguments keep their schema default (or a type fallback) so the
 * form always submits a value the tool needs. Optional arguments start empty so
 * an untouched field is omitted from the call instead of being sent as an
 * empty string, zero or false that the downstream tool may reject.
 */
export function createToolArgumentInputs(
  inputSchema?: ToolInputSchema,
): ToolArgumentInput[] {
  const properties = inputSchema?.properties || {};
  const required = inputSchema?.required || [];

  return Object.entries(properties).map(([key, schema]) => {
    const isRequired = required.includes(key);
    return {
      key,
      value: isRequired ? requiredDefaultValueForSchema(schema) : "",
      type: inputTypeForSchema(schema),
      required: isRequired,
      description: schema.description,
    };
  });
}

/**
 * Parses the tool argument form inputs into the arguments object sent to
 * tools/call. Optional inputs left empty are omitted entirely.
 */
export function buildToolArguments(
  inputs: ToolArgumentInput[],
): BuildToolArgumentsResult {
  const args: Record<string, unknown> = {};

  for (const input of inputs) {
    const rawValue = input.value;
    const trimmedValue = rawValue.trim();

    if (!input.required && trimmedValue === "") {
      continue;
    }

    try {
      if (input.type === "number") {
        args[input.key] = trimmedValue === "" ? 0 : parseFloat(trimmedValue);
      } else if (input.type === "boolean") {
        args[input.key] = rawValue === "true";
      } else if (input.type === "json") {
        args[input.key] = trimmedValue === "" ? null : JSON.parse(rawValue);
      } else {
        args[input.key] = rawValue;
      }
    } catch {
      return { ok: false, paramName: input.key };
    }
  }

  return { ok: true, arguments: args };
}
