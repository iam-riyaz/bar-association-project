export interface RequestOptions {
  method?: string;
  body?: any;
  headers?: Record<string, string>;
  rawBody?: any;
}

export interface ApiResponse<T = any> {
  status: number;
  data: T;
  headers: Headers;
  ok: boolean;
}

export const TEST_BASE_URL = process.env.TEST_BASE_URL || "http://localhost:3000";

export class CookieClient {
  public baseUrl: string;
  public cookies: Map<string, string>;

  constructor(baseUrl: string = TEST_BASE_URL) {
    this.baseUrl = baseUrl;
    this.cookies = new Map();
  }

  updateCookies(headers: Headers): void {
    const setCookies = (headers as any).getSetCookie ? (headers as any).getSetCookie() : [];
    for (const raw of setCookies) {
      const [pair] = raw.split(";");
      const idx = pair.indexOf("=");
      if (idx > 0) {
        const k = pair.slice(0, idx).trim();
        const v = pair.slice(idx + 1).trim();
        if (!v) this.cookies.delete(k);
        else this.cookies.set(k, v);
      }
    }
  }

  cookieHeader(): string {
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }

  clearCookies(): void {
    this.cookies.clear();
  }

  async req<T = any>(path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    const method = options.method || "GET";
    const reqHeaders: Record<string, string> = { ...(options.headers || {}) };
    const cookie = this.cookieHeader();
    if (cookie) reqHeaders["Cookie"] = cookie;

    // By default include origin header for state-changing requests to satisfy CSRF protection
    if (["POST", "PUT", "PATCH", "DELETE"].includes(method.toUpperCase())) {
      if (!reqHeaders["Origin"]) {
        reqHeaders["Origin"] = this.baseUrl;
      }
    }

    let payload: any = options.rawBody;
    if (options.body !== undefined && !(options.body instanceof FormData)) {
      reqHeaders["Content-Type"] = "application/json";
      payload = JSON.stringify(options.body);
    } else if (options.body instanceof FormData) {
      payload = options.body;
    }

    const res = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: reqHeaders,
      body: payload,
    });

    this.updateCookies(res.headers);
    const contentType = res.headers.get("content-type") || "";
    let data: any;
    if (contentType.includes("application/json")) {
      data = await res.json().catch(() => null);
    } else {
      data = await res.text().catch(() => "");
    }

    return {
      status: res.status,
      data,
      headers: res.headers,
      ok: res.ok,
    };
  }

  async login(identifier: string, password: string, portal: "ADMIN" | "MEMBER" = "ADMIN"): Promise<ApiResponse> {
    return await this.req("/api/v1/auth/login", {
      method: "POST",
      body: { identifier, password, portal },
    });
  }

  async logout(): Promise<ApiResponse> {
    return await this.req("/api/v1/auth/logout", { method: "POST" });
  }
}

/**
 * Pre-authenticated client factories for testing standard actor roles
 */
export async function getAdminClient(): Promise<CookieClient> {
  const client = new CookieClient();
  const res = await client.login("admin@barassociation.example.org", "Admin@12345", "ADMIN");
  if (!res.ok) throw new Error(`Admin login failed: ${JSON.stringify(res.data)}`);
  return client;
}

export async function getSuperAdminClient(): Promise<CookieClient> {
  const client = new CookieClient();
  const res = await client.login("superadmin@barassociation.example.org", "Admin@12345", "ADMIN");
  if (!res.ok) throw new Error(`Super Admin login failed: ${JSON.stringify(res.data)}`);
  return client;
}

export async function getTreasurerClient(): Promise<CookieClient> {
  const client = new CookieClient();
  const res = await client.login("treasurer@barassociation.example.org", "Treasurer@123", "ADMIN");
  if (!res.ok) throw new Error(`Treasurer login failed: ${JSON.stringify(res.data)}`);
  return client;
}

export async function getDocOfficerClient(): Promise<CookieClient> {
  const client = new CookieClient();
  const res = await client.login("docofficer@barassociation.example.org", "DocOfficer@123", "ADMIN");
  if (!res.ok) throw new Error(`Doc Officer login failed: ${JSON.stringify(res.data)}`);
  return client;
}

export async function getComplaintOfficerClient(): Promise<CookieClient> {
  const client = new CookieClient();
  const res = await client.login("complaintofficer@barassociation.example.org", "Complaint@123", "ADMIN");
  if (!res.ok) throw new Error(`Complaint Officer login failed: ${JSON.stringify(res.data)}`);
  return client;
}

export async function getMemberClient(accountIndex = 1): Promise<CookieClient> {
  const client = new CookieClient();
  const email = `advocate${accountIndex}@barassociation.example.org`;
  const res = await client.login(email, "Member@12345", "MEMBER");
  if (!res.ok) throw new Error(`Member login failed for ${email}: ${JSON.stringify(res.data)}`);
  return client;
}

export function getPublicClient(): CookieClient {
  return new CookieClient();
}
