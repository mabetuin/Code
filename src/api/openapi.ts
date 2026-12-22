import { z } from "zod";
import { ENDPOINTS } from "./contract";

const SESSION = "session";

function schemaOf(schema: z.ZodType) {
  return z.toJSONSchema(schema, { io: "input", unrepresentable: "any" });
}

/** OpenAPI 3.1 document generated from the API contract. */
export function openApiDocument(serverUrl: string) {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const e of ENDPOINTS) {
    const parameters = [
      ...Object.entries(e.params ?? {}).map(([name, schema]) => ({
        name,
        in: "path",
        required: true,
        schema: schemaOf(schema),
      })),
      ...Object.entries(e.query ?? {}).map(([name, schema]) => ({
        name,
        in: "query",
        required: true,
        schema: schemaOf(schema),
      })),
    ];
    paths[e.path] ??= {};
    (paths[e.path] as Record<string, unknown>)[e.method] = {
      tags: [e.tag],
      summary: e.summary,
      ...(e.auth ? { security: [{ [SESSION]: [] }] } : {}),
      ...(parameters.length > 0 ? { parameters } : {}),
      ...(e.body
        ? {
            requestBody: {
              required: true,
              content: { "application/json": { schema: schemaOf(e.body) } },
            },
          }
        : {}),
      responses: Object.fromEntries(
        Object.entries(e.responses).map(([status, r]) => [
          status,
          {
            description: r.description,
            ...(r.schema
              ? {
                  content: {
                    "application/json": { schema: schemaOf(r.schema) },
                  },
                }
              : {}),
          },
        ]),
      ),
    };
  }
  return {
    openapi: "3.1.0",
    info: {
      title: "Code de la route en Europe – API",
      version: "1",
      description:
        "Routes V1 : connexion sans mot de passe, compte, accord parental, progression, modules hors ligne. " +
        "Toute requête qui modifie quelque chose doit venir du site lui-même (en-tête Origin vérifié).",
    },
    servers: [{ url: serverUrl }],
    components: {
      securitySchemes: {
        [SESSION]: { type: "apiKey", in: "cookie", name: "session" },
      },
    },
    paths,
  };
}
