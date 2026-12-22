import { openApiDocument } from "@/api/openapi";
import { getEnv } from "@/env";

export function GET() {
  return Response.json(openApiDocument(getEnv().APP_URL));
}
