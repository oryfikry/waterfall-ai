import { describe, expect, it, mock } from "bun:test";
import * as prdModule from "../lib/prd";
import { app } from "../index";
import { db } from "../lib/db";
import { prdGenerationEvents } from "@waterfall/db/schema";

const mockAnalyzeAmbiguity = mock(
  async (): Promise<Awaited<ReturnType<typeof prdModule.analyzeAmbiguity>>> => ({
    isComplete: true,
    questions: [],
  }),
);

const mockGeneratePrdSections = mock(
  async (): Promise<
    Awaited<ReturnType<typeof prdModule.generatePrdSections>>
  > => ({
    title: "Test PRD",
    sections: [{ title: "Overview", contentMd: "This is the overview." }],
  }),
);

mock.module("../lib/prd", () => ({
  analyzeAmbiguity: mockAnalyzeAmbiguity,
  generatePrdSections: mockGeneratePrdSections,
  createPrd: prdModule.createPrd,
  saveClarifyingQuestions: prdModule.saveClarifyingQuestions,
  saveSections: prdModule.saveSections,
  updateSection: prdModule.updateSection,
  snapshotVersion: prdModule.snapshotVersion,
  approvePrd: prdModule.approvePrd,
  getPrdWithSections: prdModule.getPrdWithSections,
}));

async function createTestUser(): Promise<{ cookie: string; userId: number }> {
  const email = `test-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;
  const password = "password123!";
  const res = await app.handle(
    new Request("http://localhost/api/auth/sign-up/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, name: "Test User" }),
    }),
  );
  const cookie = res.headers.get("set-cookie") ?? "";
  const body = (await res.json()) as { user: { id: string } };
  return { cookie, userId: Number(body.user.id) };
}

async function createTestProject(cookie: string): Promise<number> {
  const res = await app.handle(
    new Request("http://localhost/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ name: "Test Project", description: "Test" }),
    }),
  );
  expect(res.status).toBe(201);
  const body = (await res.json()) as { id: number };
  return body.id;
}

describe("prd routes", () => {
  it("returns 401 when not authenticated", async () => {
    const res = await app.handle(
      new Request("http://localhost/api/prds/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: 1, description: "a".repeat(50) }),
      }),
    );
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  it("returns 422 for an invalid payload", async () => {
    const res = await app.handle(
      new Request("http://localhost/api/prds/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: 1, description: "too short" }),
      }),
    );
    expect(res.status).toBe(422);
  });

  it("returns clarifications when input is ambiguous", async () => {
    mockAnalyzeAmbiguity.mockImplementation(async () => ({
      isComplete: false,
      questions: [{ id: "q1", question: "Who is the target user?" }],
    }));

    const { cookie } = await createTestUser();
    const projectId = await createTestProject(cookie);

    const res = await app.handle(
      new Request("http://localhost/api/prds/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({ projectId, description: "a".repeat(50) }),
      }),
    );

    expect(res.status).toBe(201);
    const body = (await res.json()) as {
      status: string;
      clarifications: Array<{ question: string }>;
    };
    expect(body.status).toBe("draft");
    expect(body.clarifications[0].question).toBe("Who is the target user?");
  });

  it("returns sections when input is complete", async () => {
    mockAnalyzeAmbiguity.mockImplementation(async () => ({
      isComplete: true,
      questions: [],
    }));
    mockGeneratePrdSections.mockImplementation(async () => ({
      title: "Test PRD",
      sections: [{ title: "Overview", contentMd: "This is the overview." }],
    }));

    const { cookie } = await createTestUser();
    const projectId = await createTestProject(cookie);

    const res = await app.handle(
      new Request("http://localhost/api/prds/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({ projectId, description: "a".repeat(50) }),
      }),
    );

    expect(res.status).toBe(201);
    const body = (await res.json()) as {
      status: string;
      title: string;
      sections: Array<{ title: string; contentMd: string }>;
    };
    expect(body.status).toBe("draft");
    expect(body.title).toBe("Test PRD");
    expect(body.sections[0].title).toBe("Overview");
  });

  it("generates sections after clarifications are answered", async () => {
    mockAnalyzeAmbiguity.mockImplementation(async () => ({
      isComplete: false,
      questions: [{ id: "q1", question: "Who is the target user?" }],
    }));
    mockGeneratePrdSections.mockImplementation(async () => ({
      title: "Test PRD",
      sections: [{ title: "Overview", contentMd: "Overview content." }],
    }));

    const { cookie } = await createTestUser();
    const projectId = await createTestProject(cookie);

    const generateRes = await app.handle(
      new Request("http://localhost/api/prds/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({ projectId, description: "a".repeat(50) }),
      }),
    );
    const generateBody = (await generateRes.json()) as {
      id: number;
      clarifications: Array<{ id: number; question: string }>;
    };

    const clarifyRes = await app.handle(
      new Request(
        `http://localhost/api/prds/${generateBody.id}/clarify`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Cookie: cookie },
          body: JSON.stringify({
            answers: [
              {
                questionId: generateBody.clarifications[0].id,
                answer: "Solo developers",
              },
            ],
          }),
        },
      ),
    );

    expect(clarifyRes.status).toBe(200);
    const clarifyBody = (await clarifyRes.json()) as {
      sections: Array<{ title: string }>;
    };
    expect(clarifyBody.sections[0].title).toBe("Overview");
  });

  it("returns 429 when the free-tier PRD quota is exhausted", async () => {
    const { cookie, userId } = await createTestUser();
    const projectId = await createTestProject(cookie);

    await db.insert(prdGenerationEvents).values([
      { userId },
      { userId },
      { userId },
    ]);

    const res = await app.handle(
      new Request("http://localhost/api/prds/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({ projectId, description: "a".repeat(50) }),
      }),
    );

    expect(res.status).toBe(429);
    const body = await res.json();
    expect(body.error).toBe("quota_exceeded");
  });

  it("edits a section and bumps the version", async () => {
    mockAnalyzeAmbiguity.mockImplementation(async () => ({
      isComplete: true,
      questions: [],
    }));
    mockGeneratePrdSections.mockImplementation(async () => ({
      title: "Test PRD",
      sections: [{ title: "Overview", contentMd: "Original overview." }],
    }));

    const { cookie } = await createTestUser();
    const projectId = await createTestProject(cookie);

    const generateRes = await app.handle(
      new Request("http://localhost/api/prds/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({ projectId, description: "a".repeat(50) }),
      }),
    );
    const { id: prdId } = (await generateRes.json()) as { id: number };

    const getRes = await app.handle(
      new Request(`http://localhost/api/prds/${prdId}`, {
        headers: { Cookie: cookie },
      }),
    );
    const prd = (await getRes.json()) as {
      sections: Array<{ id: number }>;
    };

    const patchRes = await app.handle(
      new Request(
        `http://localhost/api/prds/${prdId}/sections/${prd.sections[0].id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json", Cookie: cookie },
          body: JSON.stringify({
            title: "Overview",
            contentMd: "Updated overview.",
          }),
        },
      ),
    );

    expect(patchRes.status).toBe(200);
    const patchBody = (await patchRes.json()) as { version: number };
    expect(patchBody.version).toBe(2);
  });

  it("approves a PRD", async () => {
    mockAnalyzeAmbiguity.mockImplementation(async () => ({
      isComplete: true,
      questions: [],
    }));
    mockGeneratePrdSections.mockImplementation(async () => ({
      title: "Test PRD",
      sections: [{ title: "Overview", contentMd: "Overview." }],
    }));

    const { cookie } = await createTestUser();
    const projectId = await createTestProject(cookie);

    const generateRes = await app.handle(
      new Request("http://localhost/api/prds/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({ projectId, description: "a".repeat(50) }),
      }),
    );
    const { id: prdId } = (await generateRes.json()) as { id: number };

    const approveRes = await app.handle(
      new Request(`http://localhost/api/prds/${prdId}/approve`, {
        method: "POST",
        headers: { Cookie: cookie },
      }),
    );

    expect(approveRes.status).toBe(200);
    const approveBody = (await approveRes.json()) as { status: string };
    expect(approveBody.status).toBe("approved");
  });
});
