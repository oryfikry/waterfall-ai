import { Elysia, t } from "elysia";
import { generateText } from "../lib/llm";
import { authMiddleware, requireUser } from "../middleware/auth";

export const llmRoutes = new Elysia({ prefix: "/api/llm" })
  .use(authMiddleware)
  .post(
    "/generate",
    async ({ user, body }) => {
      requireUser(user);
      const result = await generateText(body.messages);
      return result;
    },
    {
      body: t.Object({
        messages: t.Array(
          t.Object({
            role: t.Union([
              t.Literal("system"),
              t.Literal("user"),
              t.Literal("assistant"),
            ]),
            content: t.String(),
          }),
        ),
      }),
    },
  );
