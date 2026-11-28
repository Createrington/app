import { vi } from "vitest";

export type Answer = unknown;
export type Answers = Record<string, Answer>;

export interface Call {
  route: string;
  input: unknown;
}

export interface Backend {
  answer: (route: string, answer: Answer) => void;
  inputsOf: (route: string) => unknown[];
  routes: () => string[];
}

export interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (error: unknown) => void;
}

const HTTP_STATUS_OF = {
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  PRECONDITION_FAILED: 412,
  PAYLOAD_TOO_LARGE: 413,
  UNPROCESSABLE_CONTENT: 422,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
} as const;

const JSON_RPC_CODE_OF: Record<FailureCode, number> = {
  BAD_REQUEST: -32600,
  UNAUTHORIZED: -32001,
  FORBIDDEN: -32003,
  NOT_FOUND: -32004,
  CONFLICT: -32009,
  PRECONDITION_FAILED: -32012,
  PAYLOAD_TOO_LARGE: -32013,
  UNPROCESSABLE_CONTENT: -32022,
  TOO_MANY_REQUESTS: -32029,
  INTERNAL_SERVER_ERROR: -32603,
  SERVICE_UNAVAILABLE: -32053,
};

export type FailureCode = keyof typeof HTTP_STATUS_OF;

const FAILURE = Symbol("failure");

interface Failure {
  [FAILURE]: true;
  code: FailureCode;
  message: string;
}

export function fails(code: FailureCode, message: string = code): Failure {
  return { [FAILURE]: true, code, message };
}

export function deferred<T = unknown>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined;
  let reject: (error: unknown) => void = () => undefined;
  const promise = new Promise<T>((done, refuse) => {
    resolve = done;
    reject = refuse;
  });
  return { promise, resolve, reject };
}

function isFailure(value: unknown): value is Failure {
  return typeof value === "object" && value !== null && FAILURE in value;
}

let unanswered: string[] = [];

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

async function settle(answer: Answer, input: unknown): Promise<unknown> {
  const value: unknown =
    typeof answer === "function"
      ? await (answer as (input: unknown) => unknown)(input)
      : await answer;
  return value;
}

function trpcInputsOf(url: URL, body: string | null, count: number): unknown[] {
  const raw = body ?? url.searchParams.get("input");
  const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
  return Array.from({ length: count }, (_, index) => parsed[String(index)]);
}

async function bodyOf(request: Request): Promise<string | null> {
  if (request.method === "GET" || request.method === "HEAD") return null;
  const text = await request.text();
  return text.length > 0 ? text : null;
}

export function mockBackend(answers: Answers = {}): Backend {
  const table = new Map(Object.entries(answers));
  const calls: Call[] = [];
  unanswered = [];

  async function answerOne(route: string, input: unknown) {
    calls.push({ route, input });
    if (!table.has(route)) {
      unanswered.push(route);
      return fails("INTERNAL_SERVER_ERROR", `No answer for ${route}`);
    }
    try {
      return await settle(table.get(route), input);
    } catch (error) {
      return fails(
        "INTERNAL_SERVER_ERROR",
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  async function answerTrpc(url: URL, body: string | null) {
    const procedures = url.pathname.replace(/^\/trpc\//, "").split(",");
    const inputs = trpcInputsOf(url, body, procedures.length);
    const results = await Promise.all(
      procedures.map(async (procedure, index) => {
        const value = await answerOne(procedure, inputs[index]);
        if (!isFailure(value)) {
          return { result: { data: value }, error: undefined };
        }
        return {
          error: {
            message: value.message,
            code: JSON_RPC_CODE_OF[value.code],
            data: {
              code: value.code,
              httpStatus: HTTP_STATUS_OF[value.code],
              path: procedure,
            },
          },
        };
      }),
    );
    const statuses = results.map((result) =>
      result.error ? result.error.data.httpStatus : 200,
    );
    const status = statuses.every((code) => code === statuses[0])
      ? statuses[0]
      : 207;
    return json(results, status);
  }

  async function restInputOf(request: Request, url: URL): Promise<unknown> {
    const type = request.headers.get("content-type") ?? "";
    if (type.includes("multipart/form-data")) return request.formData();
    const body = await bodyOf(request);
    if (body === null) return url.searchParams;
    return type.includes("json") || /^[[{]/.test(body)
      ? (JSON.parse(body) as unknown)
      : body;
  }

  async function answerRest(request: Request, url: URL) {
    const route = `${request.method} ${url.pathname}`;
    const input = await restInputOf(request, url);
    const value = await answerOne(route, input);
    if (isFailure(value)) {
      return json(
        { message: value.message, error: { code: value.code } },
        HTTP_STATUS_OF[value.code],
      );
    }
    if (value instanceof Response) return value;
    return value === undefined
      ? new Response(null, { status: 204 })
      : json(value);
  }

  vi.stubGlobal(
    "fetch",
    async (resource: RequestInfo | URL, init?: RequestInit) => {
      const request =
        resource instanceof Request
          ? resource.clone()
          : new Request(
              new URL(String(resource), window.location.origin),
              init,
            );
      const url = new URL(request.url, window.location.origin);
      return url.pathname.startsWith("/trpc/")
        ? answerTrpc(url, await bodyOf(request))
        : answerRest(request, url);
    },
  );

  return {
    answer: (route, answer) => void table.set(route, answer),
    inputsOf: (route) =>
      calls.filter((call) => call.route === route).map((call) => call.input),
    routes: () => calls.map((call) => call.route),
  };
}

export function resetBackend(): string[] {
  const left = unanswered;
  unanswered = [];
  vi.unstubAllGlobals();
  return left;
}
