import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { type InValue } from "@libsql/client";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import type { AddressInfo } from "net";
import bcrypt from "bcryptjs";

const dir = mkdtempSync(join(tmpdir(), "api-test-"));

// ponytail: file: URL stays local so tests never hit the network.
process.env.TURSO_DATABASE_URL = `file:${join(dir, "test.db").split("\\").join("/")}`;
process.env.JWT_SECRET = "unit-test-secret-0123456789abcdef";
process.env.ADMIN_NAME = "Admin";
process.env.ADMIN_USERNAME = "admin";
process.env.ADMIN_EMAIL = "admin@example.com";
process.env.ADMIN_PASSWORD = "admin-password-123";

const { db, migrate, query, queryOne } = await import("./db");
const { newId } = await import("./ids");
const { seedRoles } = await import("./seeders/roles");
const { seedAdmin } = await import("./seeders/admin");
const { createApp } = await import("./app");
const { requireJwtSecret } = await import("./config");
const { jwtVerify } = await import("jose");
import type { Server } from "node:http";

const insertReturningId = async (sql: string, args: InValue[] = []): Promise<number> => {
  const result = await db.execute({ sql, args });
  return result.rows[0]!.id as number;
};

const insertReturningUuid = async (sql: string, args: InValue[] = []): Promise<string> => {
  const result = await db.execute({ sql, args });
  return result.rows[0]!.id as string;
};

let server: Server;
let baseUrl: string;

const login = (body: unknown, contentType = "application/json") =>
  fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": contentType },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

beforeAll(async () => {
  await migrate();
  await seedAdmin();
  server = createApp().listen(0);
  baseUrl = `http://localhost:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.close();
  db.close();
  try {
    rmSync(dir, { recursive: true, force: true });
  } catch {
    // Windows may keep the WAL locked briefly after close
  }
});

describe("migrations", () => {
  test("applies all migrations on a fresh database", async () => {
    const applied = (
      await query<{ id: number }>("SELECT id FROM schema_migrations ORDER BY id ASC")
    ).map((row) => row.id);
    expect(applied).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);

    const columns = (
      await query<{ name: string }>("PRAGMA table_info(users)")
    ).map((column) => column.name);
    expect(columns).toContain("password_hash");
    expect(columns).toContain("username");

    const roomTypeCols = (
      await query<{ name: string }>("PRAGMA table_info(room_types)")
    ).map((column) => column.name);
    expect(roomTypeCols).toContain("amenities");
    expect(roomTypeCols).toContain("photos");

    const roomTypeIdType = (
      await query<{ name: string; type: string }>("PRAGMA table_info(room_types)")
    ).find((column) => column.name === "id")!.type;
    expect(roomTypeIdType).toBe("TEXT");

    for (const table of ["rooms", "reservations", "pricing_rules"]) {
      const foreignKeyType = (
        await query<{ name: string; type: string }>(`PRAGMA table_info(${table})`)
      ).find((column) => column.name === "room_type_id")!.type;
      expect(foreignKeyType).toBe("TEXT");
    }
  });

  test("is idempotent on rerun", async () => {
    await migrate();
    const count = (
      await queryOne<{ n: number }>("SELECT COUNT(*) AS n FROM schema_migrations")
    )!.n;
    expect(count).toBe(12);
  });
});

describe("admin seeder", () => {
  test("creates exactly one admin with a stored hash, not plaintext", async () => {
    const admins = await query<{ id: number; role: string; password_hash: string }>(
      "SELECT id, role, password_hash FROM users WHERE email = 'admin@example.com'",
    );
    expect(admins.length).toBe(1);
    expect(admins[0]!.role).toBe("admin");
    expect(admins[0]!.password_hash).not.toBe("admin-password-123");
  });

  test("rotates credentials on rerun and stays idempotent", async () => {
    const before = (
      await queryOne<{ password_hash: string }>(
        "SELECT password_hash FROM users WHERE email = 'admin@example.com'",
      )
    )!.password_hash;

    process.env.ADMIN_PASSWORD = "rotated-password-456";
    await seedAdmin();
    process.env.ADMIN_PASSWORD = "admin-password-123";

    const rows = await query<{ password_hash: string }>(
      "SELECT password_hash FROM users WHERE email = 'admin@example.com'",
    );
    expect(rows.length).toBe(1);
    expect(rows[0]!.password_hash).not.toBe(before);
    expect(await bcrypt.compare("rotated-password-456", rows[0]!.password_hash)).toBeTrue();
  });
});

describe("POST /api/auth/login", () => {
  test("returns 200 with token, expiry, and user DTO on success", async () => {
    const res = await login({
      email: "admin@example.com",
      password: "rotated-password-456",
    });
    expect(res.status).toBe(200);

    const json = (await res.json()) as {
      data: {
        access_token: string;
        expires_in: number;
        user: {
          id: number;
          username: string;
          name: string;
          email: string;
          role: string;
        };
      };
    };
    expect(json.data.expires_in).toBe(3600);
    expect(json.data.user).toEqual({
      id: expect.any(Number),
      username: "admin",
      name: "Admin",
      email: "admin@example.com",
      role: "admin",
    });

    const secret = new TextEncoder().encode(process.env.JWT_SECRET);
    const { payload } = await jwtVerify(json.data.access_token, secret, {
      issuer: "roomly-api",
      audience: "roomly",
    });
    expect(payload.sub).toBe(String(json.data.user.id));
    expect(payload.role).toBe("admin");
    expect(payload.exp! - payload.iat!).toBe(3600);
  });

  test("normalizes email case and whitespace", async () => {
    const res = await login({
      email: "  ADMIN@Example.COM ",
      password: "rotated-password-456",
    });
    expect(res.status).toBe(200);
  });

  test("logs in with username as identifier", async () => {
    const res = await login({ username: "admin", password: "rotated-password-456" });
    expect(res.status).toBe(200);

    const { data } = (await res.json()) as { data: { user: { email: string } } };
    expect(data.user.email).toBe("admin@example.com");
  });

  test("returns 400 for missing, invalid, or malformed fields", async () => {
    for (const body of [
      {},
      { email: "not-an-email", password: "x" },
      { email: "admin@example.com" },
      { password: "x" },
    ]) {
      const res = await login(body);
      expect(res.status).toBe(400);
    }

    const malformed = await login("{not json", "application/json");
    expect(malformed.status).toBe(400);

    const notObject = await login("just a string");
    expect(notObject.status).toBe(400);
  });

  test("returns identical 401 bodies for unknown email, wrong password, and missing hash", async () => {
    await db.execute(
      "INSERT INTO users (name, email, role) VALUES ('No Hash', 'nohash@example.com', 'staff')",
    );

    const cases = [
      { email: "ghost@example.com", password: "whatever-123" },
      { email: "admin@example.com", password: "wrong-password" },
      { email: "nohash@example.com", password: "whatever-123" },
    ];

    const responses = await Promise.all(cases.map((body) => login(body)));
    const bodies = await Promise.all(responses.map((res) => res.json()));

    for (const res of responses) expect(res.status).toBe(401);
    expect(bodies[1]).toEqual(bodies[0]);
    expect(bodies[2]).toEqual(bodies[0]);
  });

  test("never leaks password material in responses", async () => {
    const res = await login({
      email: "admin@example.com",
      password: "rotated-password-456",
    });
    const text = JSON.stringify(await res.json());
    expect(text).not.toContain("password_hash");
    expect(text.toLowerCase().includes("password")).toBeFalse();
  });
});

describe("configuration", () => {
  const original = process.env.JWT_SECRET!;

  test("rejects a missing or too-short JWT secret", () => {
    delete process.env.JWT_SECRET;
    expect(() => requireJwtSecret()).toThrow(/JWT_SECRET/);

    process.env.JWT_SECRET = "too-short";
    expect(() => requireJwtSecret()).toThrow(/JWT_SECRET/);
  });

  test("accepts a valid secret", () => {
    process.env.JWT_SECRET = original;
    expect(requireJwtSecret()).toBe(original);
  });
});

describe("permissions API", () => {
  const url = () => `${baseUrl}/api/permissions`;
  const get = (token?: string) =>
    fetch(url(), token ? { headers: { Authorization: `Bearer ${token}` } } : {});

  let guestToken: string;

  beforeAll(async () => {
    const res = await login({ email: "admin@example.com", password: "rotated-password-456" });
    guestToken = ((await res.json()) as { data: { access_token: string } }).data.access_token;
  });

  test("returns 401 without or with an invalid token", async () => {
    expect((await get()).status).toBe(401);
    expect((await get("not-a-jwt")).status).toBe(401);
  });

  test("lists every seeded permission in seed order for any authenticated user", async () => {
    const res = await get(guestToken);
    expect(res.status).toBe(200);

    const { data } = (await res.json()) as {
      data: { slug: string; name: string; description: string }[];
    };
    expect(data.map((permission) => permission.slug)).toEqual([
      "rooms.browse",
      "bookings.create",
      "bookings.view_own",
      "bookings.cancel_own",
      "bookings.view_all",
      "bookings.check_in",
      "bookings.check_out",
      "rooms.update_status",
      "room_types.manage",
      "pricing.manage",
      "reports.occupancy.view",
      "reports.revenue.view",
      "refunds.approve",
      "reviews.moderate",
      "staff.manage",
      "permissions.manage",
      "users.manage",
    ]);
    expect(data[0]!.name).toBe("Browse rooms");
    expect(typeof data[0]!.description).toBe("string");
  });
});

describe("GET /api/auth/me", () => {
  const meUrl = () => `${baseUrl}/api/auth/me`;
  const get = (token?: string) =>
    fetch(meUrl(), token ? { headers: { Authorization: `Bearer ${token}` } } : {});

  let adminToken: string;

  beforeAll(async () => {
    const res = await login({ email: "admin@example.com", password: "rotated-password-456" });
    adminToken = ((await res.json()) as { data: { access_token: string } }).data.access_token;
  });

  test("returns 401 without token or with malformed token", async () => {
    expect((await get()).status).toBe(401);
    expect((await get("invalid-token")).status).toBe(401);
  });

  test("returns current user info with complete role and permissions", async () => {
    const res = await get(adminToken);
    expect(res.status).toBe(200);

    const json = (await res.json()) as {
      data: {
        id: number;
        username: string | null;
        name: string;
        email: string;
        role: {
          slug: string;
          name: string;
          description: string;
        };
        permissions: string[];
      };
    };

    expect(json.data.username).toBe("admin");
    expect(json.data.email).toBe("admin@example.com");
    expect(json.data.role).toEqual({
      slug: "admin",
      name: "Admin",
      description: "Administrator dengan akses penuh ke seluruh fitur aplikasi.",
    });
    expect(json.data.permissions).toContain("permissions.manage");
    expect(json.data.permissions).toContain("users.manage");
    expect(JSON.stringify(json.data)).not.toContain("password");
  });
});

describe("roles API", () => {
  const rolesUrl = (path = "") => `${baseUrl}/api/roles${path}`;
  const get = (path: string, token: string) =>
    fetch(rolesUrl(path), { headers: { Authorization: `Bearer ${token}` } });
  const put = (path: string, body: unknown, token: string) =>
    fetch(rolesUrl(path), {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
  const viewPermissions = async (path: string, token: string) => {
    const res = await get(path, token);
    expect(res.status).toBe(200);
    return ((await res.json()) as { data: { permissions: string[] } }).data.permissions;
  };

  let adminToken: string;
  let guestToken: string;

  beforeAll(async () => {
    const admin = await login({ email: "admin@example.com", password: "rotated-password-456" });
    adminToken = ((await admin.json()) as { data: { access_token: string } }).data.access_token;

    await db.execute({
      sql: "INSERT INTO users (name, email, role, password_hash) VALUES ('Staff', 'guest@example.com', 'staff', ?)",
      args: [await bcrypt.hash("guest-password-123", 12)],
    });
    const guest = await login({ email: "guest@example.com", password: "guest-password-123" });
    guestToken = ((await guest.json()) as { data: { access_token: string } }).data.access_token;
  });

  // ponytail: restore seeded permissions after tests that replace staff's set.
  afterAll(async () => {
    await seedRoles();
  });

  test("returns 401 without or with an invalid token", async () => {
    expect((await fetch(rolesUrl())).status).toBe(401);
    expect((await get("/staff", "not-a-jwt")).status).toBe(401);
  });

  test("lists every seeded role with its permissions for any authenticated user", async () => {
    const res = await get("/", guestToken);
    expect(res.status).toBe(200);

    const { data } = (await res.json()) as {
      data: { slug: string; name: string; description: string; permissions: string[] }[];
    };
    expect(data.map((role) => role.slug)).toEqual(["guest", "staff", "admin"]);
    expect(data[0]!.permissions).toEqual([
      "rooms.browse",
      "bookings.create",
      "bookings.view_own",
      "bookings.cancel_own",
    ]);
    const admin = data.find((role) => role.slug === "admin")!;
    expect(admin.permissions).toContain("permissions.manage");
  });

  test("returns one role and 404 for an unknown slug", async () => {
    const res = await get("/staff", guestToken);
    expect(res.status).toBe(200);

    const { data } = (await res.json()) as { data: { slug: string; description: string } };
    expect(data.slug).toBe("staff");
    expect(typeof data.description).toBe("string");

    expect((await get("/missing", guestToken)).status).toBe(404);
  });

  test("returns 403 when the caller lacks permissions.manage", async () => {
    const res = await put("/staff/permissions", { permissions: [] }, guestToken);
    expect(res.status).toBe(403);
  });

  test("replaces the permission set and persists it", async () => {
    const res = await put(
      "/staff/permissions",
      { permissions: ["rooms.browse", "bookings.view_all"] },
      adminToken,
    );
    expect(res.status).toBe(200);

    const { data } = (await res.json()) as { data: { slug: string; permissions: string[] } };
    expect(data.slug).toBe("staff");
    expect(data.permissions).toEqual(["rooms.browse", "bookings.view_all"]);
    expect(await viewPermissions("/staff", adminToken)).toEqual([
      "rooms.browse",
      "bookings.view_all",
    ]);
  });

  test("rejects unknown permission slugs without writing", async () => {
    const res = await put(
      "/staff/permissions",
      { permissions: ["rooms.browse", "bogus.slug"] },
      adminToken,
    );
    expect(res.status).toBe(400);
    expect(await viewPermissions("/staff", adminToken)).toEqual([
      "rooms.browse",
      "bookings.view_all",
    ]);
  });

  test("returns 404 for an unknown role and 400 for invalid bodies", async () => {
    expect((await put("/missing/permissions", { permissions: [] }, adminToken)).status).toBe(404);
    expect(
      (await put("/staff/permissions", { permissions: ["rooms.browse", "rooms.browse"] }, adminToken))
        .status,
    ).toBe(400);
    expect((await put("/staff/permissions", { permissions: "rooms.browse" }, adminToken)).status).toBe(400);
    expect((await put("/staff/permissions", {}, adminToken)).status).toBe(400);
  });

  test("accepts an empty permission set", async () => {
    const res = await put("/staff/permissions", { permissions: [] }, adminToken);
    expect(res.status).toBe(200);
    expect(await viewPermissions("/staff", adminToken)).toEqual([]);
  });
});

describe("users API", () => {
  const usersUrl = (path = "") => `${baseUrl}/api/users${path}`;
  const get = (path: string, token?: string) =>
    fetch(usersUrl(path), token ? { headers: { Authorization: `Bearer ${token}` } } : {});
  const post = (path: string, body: unknown, token?: string) =>
    fetch(usersUrl(path), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
  const patch = (path: string, body: unknown, token?: string) =>
    fetch(usersUrl(path), {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
  const del = (path: string, token?: string) =>
    fetch(usersUrl(path), {
      method: "DELETE",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

  let adminToken: string;
  let guestToken: string;

  beforeAll(async () => {
    const admin = await login({ email: "admin@example.com", password: "rotated-password-456" });
    adminToken = ((await admin.json()) as { data: { access_token: string } }).data.access_token;

    const guest = await login({ email: "guest@example.com", password: "guest-password-123" });
    guestToken = ((await guest.json()) as { data: { access_token: string } }).data.access_token;
  });

  test("returns 401 without or with an invalid token", async () => {
    expect((await get("")).status).toBe(401);
    expect((await get("", "not-a-jwt")).status).toBe(401);
    expect((await post("", {}, "not-a-jwt")).status).toBe(401);
  });

  test("returns 403 when the caller lacks users.manage", async () => {
    expect((await get("", guestToken)).status).toBe(403);
    expect((await get("/1", guestToken)).status).toBe(403);
    expect((await post("", {}, guestToken)).status).toBe(403);
    expect((await patch("/1", {}, guestToken)).status).toBe(403);
    expect((await del("/1", guestToken)).status).toBe(403);
  });

  test("creates a new user and allows login with credentials", async () => {
    const payload = {
      username: "staff_john",
      email: "john@example.com",
      password: "secure-password-123",
      role: "staff",
    };

    const res = await post("", payload, adminToken);
    expect(res.status).toBe(201);

    const json = (await res.json()) as {
      data: { id: number; username: string; email: string; role: string };
    };
    expect(json.data.username).toBe("staff_john");
    expect(json.data.email).toBe("john@example.com");
    expect(json.data.role).toBe("staff");

    const text = JSON.stringify(json);
    expect(text).not.toContain("password_hash");
    expect(text.toLowerCase().includes("password")).toBeFalse();

    const authRes = await login({ email: "john@example.com", password: "secure-password-123" });
    expect(authRes.status).toBe(200);
  });

  test("validates input and rejects duplicate email/username", async () => {
    const shortPass = await post(
      "",
      { username: "short_p", email: "short@example.com", password: "123", role: "staff" },
      adminToken,
    );
    expect(shortPass.status).toBe(400);

    const badEmail = await post(
      "",
      { username: "bad_e", email: "not-an-email", password: "valid-pass-123", role: "staff" },
      adminToken,
    );
    expect(badEmail.status).toBe(400);

    const bogusRole = await post(
      "",
      { username: "bogus_r", email: "bogus@example.com", password: "valid-pass-123", role: "superhero" },
      adminToken,
    );
    expect(bogusRole.status).toBe(400);

    const dupEmail = await post(
      "",
      { username: "john_clone", email: "john@example.com", password: "valid-pass-123", role: "staff" },
      adminToken,
    );
    expect(dupEmail.status).toBe(409);

    const dupUser = await post(
      "",
      { username: "staff_john", email: "john2@example.com", password: "valid-pass-123", role: "staff" },
      adminToken,
    );
    expect(dupUser.status).toBe(409);
  });

  test("lists all users without exposing password hashes", async () => {
    const res = await get("", adminToken);
    expect(res.status).toBe(200);

    const json = (await res.json()) as { data: { id: number; email: string }[] };
    expect(Array.isArray(json.data)).toBeTrue();
    expect(json.data.length).toBeGreaterThanOrEqual(2);

    const text = JSON.stringify(json);
    expect(text).not.toContain("password_hash");
  });

  test("retrieves a single user by id and returns 404 for unknown id", async () => {
    const listRes = await get("", adminToken);
    const listJson = (await listRes.json()) as { data: { id: number; username: string }[] };
    const first = listJson.data[0]!;

    const res = await get(`/${first.id}`, adminToken);
    expect(res.status).toBe(200);
    const json = (await res.json()) as { data: { id: number } };
    expect(json.data.id).toBe(first.id);

    expect((await get("/99999", adminToken)).status).toBe(404);
    expect((await get("/not-a-number", adminToken)).status).toBe(400);
  });

  test("updates an existing user and reflects changes", async () => {
    const created = await post(
      "",
      { username: "to_update", email: "update@example.com", password: "initial-password-123", role: "admin" },
      adminToken,
    );
    const { id } = ((await created.json()) as { data: { id: number } }).data;

    const patchRes = await patch(
      `/${id}`,
      { email: "updated@example.com", role: "staff" },
      adminToken,
    );
    expect(patchRes.status).toBe(200);
    const patchedJson = (await patchRes.json()) as { data: { email: string; role: string } };
    expect(patchedJson.data.email).toBe("updated@example.com");
    expect(patchedJson.data.role).toBe("staff");

    const passPatch = await patch(
      `/${id}`,
      { password: "new-secret-password-123" },
      adminToken,
    );
    expect(passPatch.status).toBe(200);

    expect(
      (await login({ email: "updated@example.com", password: "initial-password-123" })).status,
    ).toBe(401);

    expect(
      (await login({ email: "updated@example.com", password: "new-secret-password-123" })).status,
    ).toBe(200);

    const conflictPatch = await patch(
      `/${id}`,
      { email: "john@example.com" },
      adminToken,
    );
    expect(conflictPatch.status).toBe(409);
  });

  test("deletes a user and confirms 404 afterwards", async () => {
    const created = await post(
      "",
      { username: "to_delete", email: "delete_me@example.com", password: "temp-password-123", role: "staff" },
      adminToken,
    );
    const { id } = ((await created.json()) as { data: { id: number } }).data;

    const delRes = await del(`/${id}`, adminToken);
    expect(delRes.status).toBe(200);

    expect((await get(`/${id}`, adminToken)).status).toBe(404);
    expect((await del(`/${id}`, adminToken)).status).toBe(404);
  });
});

describe("room-types API", () => {
  const roomTypesUrl = (path: string) => `${baseUrl}/api/room-types${path}`;
  const get = (path: string, token?: string) =>
    fetch(roomTypesUrl(path), {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  const post = (path: string, body: unknown, token?: string) =>
    fetch(roomTypesUrl(path), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
  const patch = (path: string, body: unknown, token?: string) =>
    fetch(roomTypesUrl(path), {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
  const del = (path: string, token?: string) =>
    fetch(roomTypesUrl(path), {
      method: "DELETE",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

  let adminToken: string;
  let guestToken: string;

  beforeAll(async () => {
    const admin = await login({ email: "admin@example.com", password: "rotated-password-456" });
    adminToken = ((await admin.json()) as { data: { access_token: string } }).data.access_token;

    const guest = await login({ email: "guest@example.com", password: "guest-password-123" });
    guestToken = ((await guest.json()) as { data: { access_token: string } }).data.access_token;
  });

  test("returns 401 without or with an invalid token", async () => {
    expect((await get("")).status).toBe(401);
    expect((await get("", "bad-token")).status).toBe(401);
    expect((await post("", {}, "bad-token")).status).toBe(401);
  });

  test("returns 403 on mutation endpoints for staff role", async () => {
    expect((await post("", { name: "Deluxe", capacity: 2, base_price: 500000 }, guestToken)).status).toBe(403);
    expect((await patch("/1", { base_price: 600000 }, guestToken)).status).toBe(403);
    expect((await del("/1", guestToken)).status).toBe(403);
  });

  test("creates a room type and validates fields", async () => {
    const payload = {
      name: "Standard King",
      capacity: 2,
      base_price: 450000,
      description: "King bed room",
      amenities: ["WiFi", "AC"],
      photos: ["https://example.com/king.jpg"],
    };

    const res = await post("", payload, adminToken);
    expect(res.status).toBe(201);
    const json = (await res.json()) as { data: { id: string; name: string; amenities: string[]; photos: string[] } };
    expect(json.data.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(json.data.name).toBe("Standard King");
    expect(json.data.amenities).toEqual(["WiFi", "AC"]);
    expect(json.data.photos).toEqual(["https://example.com/king.jpg"]);

    expect((await post("", payload, adminToken)).status).toBe(409);
    expect((await post("", { name: "", capacity: 0, base_price: -100 }, adminToken)).status).toBe(400);
    expect((await post("", { name: "Single", capacity: 1, base_price: 250000, photos: ["bad"] }, adminToken)).status).toBe(400);
  });

  test("lists room types and applies filters", async () => {
    await post("", { name: "Family Suite", capacity: 5, base_price: 1200000 }, adminToken);

    const allRes = await get("", guestToken);
    expect(allRes.status).toBe(200);
    const all = ((await allRes.json()) as { data: { name: string; capacity: number }[] }).data;
    expect(all.length).toBeGreaterThanOrEqual(2);

    const filtered = await get("?capacity_min=4", guestToken);
    expect(filtered.status).toBe(200);
    const filteredList = ((await filtered.json()) as { data: { name: string; capacity: number }[] }).data;
    expect(filteredList.every((rt) => rt.capacity >= 4)).toBeTrue();
  });

  test("retrieves a single room type and returns 404 for unknown", async () => {
    const list = ((await (await get("", guestToken)).json()) as { data: { id: string }[] }).data;
    const first = list[0]!;

    const res = await get(`/${first.id}`, guestToken);
    expect(res.status).toBe(200);
    const json = (await res.json()) as { data: { id: string } };
    expect(json.data.id).toBe(first.id);

    expect((await get(`/${newId()}`, guestToken)).status).toBe(404);
    expect((await get("/not-a-uuid", guestToken)).status).toBe(400);
  });

  test("updates a room type with PATCH", async () => {
    const created = await post("", { name: "To Update", capacity: 2, base_price: 300000 }, adminToken);
    const { id } = ((await created.json()) as { data: { id: string } }).data;

    const res = await patch(`/${id}`, { base_price: 350000, amenities: ["Coffee"] }, adminToken);
    expect(res.status).toBe(200);
    const json = (await res.json()) as { data: { base_price: number; amenities: string[] } };
    expect(json.data.base_price).toBe(350000);
    expect(json.data.amenities).toEqual(["Coffee"]);

    expect((await patch(`/${id}`, {}, adminToken)).status).toBe(400);
  });

  test("deletes room type and guards against FK reference deletion", async () => {
    const created = await post("", { name: "Guarded Suite", capacity: 2, base_price: 600000 }, adminToken);
    const { id } = ((await created.json()) as { data: { id: string } }).data;

    await db.execute({
      sql: "INSERT INTO rooms (id, room_type_id, room_number, status) VALUES (?, ?, 'G-101', 'available')",
      args: [newId(), id],
    });

    const delGuarded = await del(`/${id}`, adminToken);
    expect(delGuarded.status).toBe(409);

    await db.execute("DELETE FROM rooms WHERE room_number = 'G-101'");

    const delSuccess = await del(`/${id}`, adminToken);
    expect(delSuccess.status).toBe(200);
    expect((await get(`/${id}`, guestToken)).status).toBe(404);
  });
});

describe("reservations API", () => {
  const reservationsUrl = (path = "") => `${baseUrl}/api/reservations${path}`;
  const get = (path: string, token?: string) =>
    fetch(reservationsUrl(path), {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

  let userAToken: string;
  let userBToken: string;
  let reservationAId: number;
  let reservationBId: number;

  beforeAll(async () => {
    await db.execute({
      sql: "INSERT INTO users (name, email, role, password_hash) VALUES ('Res User A', 'resusera@example.com', 'guest', ?)",
      args: [await bcrypt.hash("res-pass-a-123", 12)],
    });
    await db.execute({
      sql: "INSERT INTO users (name, email, role, password_hash) VALUES ('Res User B', 'resuserb@example.com', 'guest', ?)",
      args: [await bcrypt.hash("res-pass-b-123", 12)],
    });

    const loginA = await login({ email: "resusera@example.com", password: "res-pass-a-123" });
    userAToken = ((await loginA.json()) as { data: { access_token: string } }).data.access_token;
    const loginB = await login({ email: "resuserb@example.com", password: "res-pass-b-123" });
    userBToken = ((await loginB.json()) as { data: { access_token: string } }).data.access_token;

    const guestAId = await insertReturningId(
      "INSERT INTO guests (name, email) VALUES ('Res User A', 'resusera@example.com') RETURNING id",
    );
    const guestBId = await insertReturningId(
      "INSERT INTO guests (name, email) VALUES ('Res User B', 'resuserb@example.com') RETURNING id",
    );

    const roomTypeId = await insertReturningUuid(
      "INSERT INTO room_types (id, name, base_price, capacity, description, amenities, photos) VALUES (?, 'Res Test Type', 500000, 2, 'Test', '[]', '[]') RETURNING id",
      [newId()],
    );

    reservationAId = await insertReturningId(
      "INSERT INTO reservations (guest_id, room_type_id, check_in, check_out, status, total_price, paid_at) VALUES (?, ?, '2026-12-01', '2026-12-03', 'confirmed', 1000000, datetime('now')) RETURNING id",
      [guestAId, roomTypeId],
    );
    reservationBId = await insertReturningId(
      "INSERT INTO reservations (guest_id, room_type_id, check_in, check_out, status, total_price, paid_at) VALUES (?, ?, '2026-12-04', '2026-12-06', 'confirmed', 1000000, datetime('now')) RETURNING id",
      [guestBId, roomTypeId],
    );

    // Decoy reservation whose guest_id numerically matches user B's id but whose
    // guest email belongs to user A's guest record, to guard against id-based leaks.
    await db.execute({
      sql: "INSERT INTO guests (name, email) VALUES ('Decoy Guest', 'resusera@example.com')",
    });
  });

  test("returns 401 without or with an invalid token", async () => {
    expect((await get("")).status).toBe(401);
    expect((await get("", "not-a-jwt")).status).toBe(401);
    expect((await get(`/${reservationAId}`)).status).toBe(401);
  });

  test("lists only the authenticated user's own reservations", async () => {
    const resA = await get("", userAToken);
    expect(resA.status).toBe(200);
    const dataA = ((await resA.json()) as { data: { id: string }[] }).data;
    const idsA = dataA.map((r) => r.id);
    expect(idsA).toContain(String(reservationAId));
    expect(idsA).not.toContain(String(reservationBId));

    const resB = await get("", userBToken);
    expect(resB.status).toBe(200);
    const dataB = ((await resB.json()) as { data: { id: string }[] }).data;
    const idsB = dataB.map((r) => r.id);
    expect(idsB).toContain(String(reservationBId));
    expect(idsB).not.toContain(String(reservationAId));
  });

  test("denies access to another user's reservation", async () => {
    expect((await get(`/${reservationAId}`, userBToken)).status).toBe(403);
    expect((await get(`/${reservationBId}`, userAToken)).status).toBe(403);
  });

  test("allows access to the owner's own reservation", async () => {
    expect((await get(`/${reservationAId}`, userAToken)).status).toBe(200);
    expect((await get(`/${reservationBId}`, userBToken)).status).toBe(200);
  });
});
describe("public room-types API", () => {
  const publicUrl = (path = "") => `${baseUrl}/api/public/room-types${path}`;
  const get = (path = "") => fetch(publicUrl(path));

  let publicRoomTypeId: string;

  beforeAll(async () => {
    publicRoomTypeId = await insertReturningUuid(
      "INSERT INTO room_types (id, name, base_price, capacity, description, amenities, photos) VALUES (?, 'Public Deluxe', 725000, 3, 'Kamar publik untuk tamu', '[\"WiFi\",\"AC\"]', '[]') RETURNING id",
      [newId()],
    );
  });

  test("lists room types without any Authorization header", async () => {
    const res = await get();
    expect(res.status).toBe(200);

    const { data } = (await res.json()) as {
      data: { id: string; name: string; description: string | null }[];
    };
    expect(Array.isArray(data)).toBeTrue();
    expect(data.some((rt) => rt.id === publicRoomTypeId)).toBeTrue();
    expect(data.every((rt) => !("password_hash" in rt))).toBeTrue();
  });

  test("applies the capacity filter on the public catalog", async () => {
    const res = await get("?capacity_min=3");
    expect(res.status).toBe(200);

    const { data } = (await res.json()) as { data: { capacity: number }[] };
    expect(data.every((rt) => rt.capacity >= 3)).toBeTrue();
  });

  test("returns one room type without any Authorization header", async () => {
    const res = await get(`/${publicRoomTypeId}`);
    expect(res.status).toBe(200);

    const { data } = (await res.json()) as {
      data: { id: string; name: string; amenities: string[] };
    };
    expect(data.id).toBe(publicRoomTypeId);
    expect(data.name).toBe("Public Deluxe");
    expect(data.amenities).toEqual(["WiFi", "AC"]);
  });

  test("returns 404 for an unknown id and 400 for a non-uuid id", async () => {
    expect((await get(`/${newId()}`)).status).toBe(404);
    expect((await get("/not-a-uuid")).status).toBe(400);
  });

  test("keeps the staff room-types route behind authentication", async () => {
    expect((await fetch(`${baseUrl}/api/room-types`)).status).toBe(401);
  });
});

describe("refunds, reviews, and reports API", () => {
  const request = (
    path: string,
    options: { method?: string; token?: string; body?: unknown } = {},
  ) =>
    fetch(`${baseUrl}${path}`, {
      method: options.method ?? "GET",
      headers: {
        ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    });

  let adminToken: string;
  let adminId: number;
  let refundTokenA: string;
  let refundTokenB: string;
  let reviewTokenA: string;
  let reviewTokenB: string;
  let reportToken: string;

  let refundReservationId: number;
  let refundRejectReservationId: number;
  let nonCancelledReservationId: number;
  let noPaidReservationId: number;
  let refundPaymentId: string;
  let refundRejectPaymentId: string;

  let reviewReservationId: number;
  let notCheckedOutReservationId: number;
  let reviewRoomTypeId: string;

  let reportRoomTypeId: string;
  let createdRefundId: string;
  let rejectedRefundId: string;
  let createdReviewId: number;

  beforeAll(async () => {
    const adminLogin = await login({
      email: "admin@example.com",
      password: "rotated-password-456",
    });
    const adminJson = (await adminLogin.json()) as {
      data: { access_token: string; user: { id: number } };
    };
    adminToken = adminJson.data.access_token;
    adminId = adminJson.data.user.id;

    const password = "fixture-pass-123";
    const passwordHash = await bcrypt.hash(password, 12);

    const createUser = async (name: string, email: string) =>
      insertReturningId(
        "INSERT INTO users (name, email, role, password_hash) VALUES (?, ?, 'guest', ?) RETURNING id",
        [name, email, passwordHash],
      );

    await createUser("Refund Guest A", "refundguesta@example.com");
    await createUser("Refund Guest B", "refundguestb@example.com");
    await createUser("Review Guest A", "reviewguesta@example.com");
    await createUser("Review Guest B", "reviewguestb@example.com");
    const reportUserId = await createUser("Report Guest", "reportguest@example.com");

    const loginToken = async (email: string) => {
      const res = await login({ email, password });
      return ((await res.json()) as { data: { access_token: string } }).data.access_token;
    };

    refundTokenA = await loginToken("refundguesta@example.com");
    refundTokenB = await loginToken("refundguestb@example.com");
    reviewTokenA = await loginToken("reviewguesta@example.com");
    reviewTokenB = await loginToken("reviewguestb@example.com");
    reportToken = await loginToken("reportguest@example.com");

    const refundGuestAId = await insertReturningId(
      "INSERT INTO guests (name, email) VALUES ('Refund Guest A', 'refundguesta@example.com') RETURNING id",
    );
    const reviewGuestAId = await insertReturningId(
      "INSERT INTO guests (name, email) VALUES ('Review Guest A', 'reviewguesta@example.com') RETURNING id",
    );
    const reportGuestId = await insertReturningId(
      "INSERT INTO guests (name, email) VALUES ('Report Guest', 'reportguest@example.com') RETURNING id",
    );

    reviewRoomTypeId = await insertReturningUuid(
      `INSERT INTO room_types (id, name, base_price, capacity, description, amenities, photos, total_rooms)
       VALUES (?, 'Refund Review Type', 500000, 2, 'Fixture type', '[]', '[]', 1) RETURNING id`,
      [newId()],
    );

    const reviewRoomId = await insertReturningUuid(
      "INSERT INTO rooms (id, room_type_id, room_number, status) VALUES (?, ?, 'RV-101', 'available') RETURNING id",
      [newId(), reviewRoomTypeId],
    );

    refundReservationId = await insertReturningId(
      `INSERT INTO reservations (guest_id, room_type_id, check_in, check_out, status, total_price, created_at)
       VALUES (?, ?, '2026-10-01', '2026-10-03', 'cancelled', 1000000, '2026-09-28T09:00:00.000Z') RETURNING id`,
      [refundGuestAId, reviewRoomTypeId],
    );
    refundRejectReservationId = await insertReturningId(
      `INSERT INTO reservations (guest_id, room_type_id, check_in, check_out, status, total_price, created_at)
       VALUES (?, ?, '2026-10-05', '2026-10-07', 'cancelled', 750000, '2026-09-28T09:00:00.000Z') RETURNING id`,
      [refundGuestAId, reviewRoomTypeId],
    );
    nonCancelledReservationId = await insertReturningId(
      `INSERT INTO reservations (guest_id, room_type_id, check_in, check_out, status, total_price, created_at)
       VALUES (?, ?, '2026-10-08', '2026-10-10', 'confirmed', 1000000, '2026-09-28T09:00:00.000Z') RETURNING id`,
      [refundGuestAId, reviewRoomTypeId],
    );
    noPaidReservationId = await insertReturningId(
      `INSERT INTO reservations (guest_id, room_type_id, check_in, check_out, status, total_price, created_at)
       VALUES (?, ?, '2026-10-11', '2026-10-13', 'cancelled', 1000000, '2026-09-28T09:00:00.000Z') RETURNING id`,
      [refundGuestAId, reviewRoomTypeId],
    );

    const createPayment = async (
      reservationId: number,
      amount: number,
      method: "va" | "qris",
      bank: string | null,
      paidAt: string,
    ) => {
      const id = newId();
      await db.execute({
        sql: `INSERT INTO payments (
          id, reservation_id, amount, method, bank, status, provider_ref, expires_at, paid_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, 'paid', ?, ?, ?, ?, ?)`,
        args: [id, String(reservationId), amount, method, bank, id, paidAt, paidAt, paidAt, paidAt],
      });
      return id;
    };

    refundPaymentId = await createPayment(
      refundReservationId,
      1000000,
      "va",
      "bca",
      "2026-10-02T10:00:00.000Z",
    );
    refundRejectPaymentId = await createPayment(
      refundRejectReservationId,
      750000,
      "qris",
      null,
      "2026-10-06T10:00:00.000Z",
    );

    reviewReservationId = await insertReturningId(
      `INSERT INTO reservations (guest_id, room_type_id, room_id, check_in, check_out, status, total_price, created_at)
       VALUES (?, ?, ?, '2026-08-01', '2026-08-03', 'checked_out', 800000, '2026-07-20T09:00:00.000Z') RETURNING id`,
      [reviewGuestAId, reviewRoomTypeId, reviewRoomId],
    );
    notCheckedOutReservationId = await insertReturningId(
      `INSERT INTO reservations (guest_id, room_type_id, check_in, check_out, status, total_price, created_at)
       VALUES (?, ?, '2026-08-10', '2026-08-12', 'confirmed', 800000, '2026-07-20T09:00:00.000Z') RETURNING id`,
      [reviewGuestAId, reviewRoomTypeId],
    );

    reportRoomTypeId = await insertReturningUuid(
      `INSERT INTO room_types (id, name, base_price, capacity, description, amenities, photos, total_rooms)
       VALUES (?, 'Report Type', 650000, 2, 'Report fixture type', '[]', '[]', 2) RETURNING id`,
      [newId()],
    );
    const reportRoom1Id = await insertReturningUuid(
      "INSERT INTO rooms (id, room_type_id, room_number, status) VALUES (?, ?, 'RP-101', 'available') RETURNING id",
      [newId(), reportRoomTypeId],
    );
    const reportRoom2Id = await insertReturningUuid(
      "INSERT INTO rooms (id, room_type_id, room_number, status) VALUES (?, ?, 'RP-102', 'available') RETURNING id",
      [newId(), reportRoomTypeId],
    );

    const reportReservation1Id = await insertReturningId(
      `INSERT INTO reservations (guest_id, room_type_id, room_id, check_in, check_out, status, total_price, created_at)
       VALUES (?, ?, ?, '2026-07-10', '2026-07-12', 'confirmed', 500000, '2026-06-20T09:00:00.000Z') RETURNING id`,
      [reportGuestId, reportRoomTypeId, reportRoom1Id],
    );
    const reportReservation2Id = await insertReturningId(
      `INSERT INTO reservations (guest_id, room_type_id, room_id, check_in, check_out, status, total_price, created_at)
       VALUES (?, ?, ?, '2026-07-11', '2026-07-13', 'checked_out', 300000, '2026-06-20T09:00:00.000Z') RETURNING id`,
      [reportGuestId, reportRoomTypeId, reportRoom2Id],
    );

    await createPayment(
      reportReservation1Id,
      500000,
      "va",
      "bca",
      "2026-07-10T08:00:00.000Z",
    );
    const reportPayment2Id = await createPayment(
      reportReservation2Id,
      300000,
      "qris",
      null,
      "2026-07-11T09:00:00.000Z",
    );
    await createPayment(
      reportReservation1Id,
      200000,
      "va",
      "bni",
      "2026-07-12T10:00:00.000Z",
    );

    await db.execute({
      sql: `INSERT INTO refunds (
        id, reservation_id, payment_id, amount, reason, status, requested_by, reviewed_by,
        reviewed_at, review_note, created_at, updated_at
      ) VALUES (?, ?, ?, 300000, 'Late cancellation', 'approved', ?, ?, ?, 'Approved', ?, ?)`,
      args: [
        newId(),
        reportReservation2Id,
        reportPayment2Id,
        reportUserId,
        adminId,
        "2026-07-11T12:00:00.000Z",
        "2026-07-10T10:00:00.000Z",
        "2026-07-11T12:00:00.000Z",
      ],
    });
  });

  describe("guest refunds", () => {
    test("creates a full refund for a cancelled reservation and rejects a duplicate", async () => {
      const res = await request("/api/refunds", {
        method: "POST",
        token: refundTokenA,
        body: { reservation_id: refundReservationId, reason: "Rencana berubah" },
      });
      expect(res.status).toBe(201);

      const { data } = (await res.json()) as {
        data: {
          id: string;
          reservation_id: number;
          payment_id: string;
          amount: number;
          currency: string;
          reason: string | null;
          status: string;
          reviewed_at: string | null;
          review_note: string | null;
        };
      };
      expect(data).toMatchObject({
        reservation_id: refundReservationId,
        payment_id: refundPaymentId,
        amount: 1000000,
        currency: "IDR",
        reason: "Rencana berubah",
        status: "pending",
        reviewed_at: null,
        review_note: null,
      });
      createdRefundId = data.id;

      const duplicate = await request("/api/refunds", {
        method: "POST",
        token: refundTokenA,
        body: { reservation_id: refundReservationId },
      });
      expect(duplicate.status).toBe(409);
    });

    test("lists and reads only the caller's refunds", async () => {
      const listA = await request("/api/refunds", { token: refundTokenA });
      expect(listA.status).toBe(200);
      const dataA = ((await listA.json()) as { data: { id: string }[] }).data;
      expect(dataA.map((refund) => refund.id)).toContain(createdRefundId);

      const listB = await request("/api/refunds", { token: refundTokenB });
      expect(listB.status).toBe(200);
      const dataB = ((await listB.json()) as { data: { id: string }[] }).data;
      expect(dataB.map((refund) => refund.id)).not.toContain(createdRefundId);

      expect((await request(`/api/refunds/${createdRefundId}`, { token: refundTokenA })).status).toBe(200);
      expect((await request(`/api/refunds/${createdRefundId}`, { token: refundTokenB })).status).toBe(403);
      expect((await request(`/api/refunds/${newId()}`, { token: refundTokenA })).status).toBe(404);
      expect((await request("/api/refunds/not-a-uuid", { token: refundTokenA })).status).toBe(400);

      const foreignCreate = await request("/api/refunds", {
        method: "POST",
        token: refundTokenB,
        body: { reservation_id: refundReservationId },
      });
      expect(foreignCreate.status).toBe(403);
    });

    test("rejects non-cancelled reservations, missing paid payments, and invalid input", async () => {
      const nonCancelled = await request("/api/refunds", {
        method: "POST",
        token: refundTokenA,
        body: { reservation_id: nonCancelledReservationId },
      });
      expect(nonCancelled.status).toBe(409);

      const noPaid = await request("/api/refunds", {
        method: "POST",
        token: refundTokenA,
        body: { reservation_id: noPaidReservationId },
      });
      expect(noPaid.status).toBe(409);

      expect(
        (
          await request("/api/refunds", {
            method: "POST",
            token: refundTokenA,
            body: { reservation_id: 999999999 },
          })
        ).status,
      ).toBe(404);

      expect(
        (
          await request("/api/refunds", {
            method: "POST",
            token: refundTokenA,
            body: { reservation_id: "not-a-number" },
          })
        ).status,
      ).toBe(400);
    });

    test("denies the admin queue to callers without refunds.approve", async () => {
      expect((await request("/api/admin/refunds", { token: refundTokenA })).status).toBe(403);
      expect(
        (
          await request(`/api/admin/refunds/${createdRefundId}/approve`, {
            method: "POST",
            token: refundTokenA,
            body: {},
          })
        ).status,
      ).toBe(403);
    });

    test("lists the admin queue with filters and joined details", async () => {
      const res = await request(
        `/api/admin/refunds?status=pending&reservation_id=${refundReservationId}&page=1&limit=20`,
        { token: adminToken },
      );
      expect(res.status).toBe(200);

      const json = (await res.json()) as {
        data: {
          id: string;
          status: string;
          reservation: { id: number; status: string; room_type: { id: string } | null };
          guest: { email: string | null } | null;
          payment: { id: string; amount: number } | null;
          requested_by: { id: number } | null;
        }[];
        meta: {
          page: number;
          limit: number;
          total: number;
          total_pages: number;
          filters: { status?: string; reservation_id?: number };
        };
      };

      expect(json.data).toHaveLength(1);
      expect(json.data[0]!.id).toBe(createdRefundId);
      expect(json.data[0]!.reservation.id).toBe(refundReservationId);
      expect(json.data[0]!.reservation.status).toBe("cancelled");
      expect(json.data[0]!.guest?.email).toBe("refundguesta@example.com");
      expect(json.data[0]!.payment?.id).toBe(refundPaymentId);
      expect(json.data[0]!.requested_by?.id).toEqual(expect.any(Number));
      expect(json.meta).toMatchObject({
        page: 1,
        limit: 20,
        total: 1,
        total_pages: 1,
        filters: { status: "pending", reservation_id: refundReservationId },
      });
    });

    test("approves once and rejects double review", async () => {
      const res = await request(`/api/admin/refunds/${createdRefundId}/approve`, {
        method: "POST",
        token: adminToken,
        body: { note: "Disetujui" },
      });
      expect(res.status).toBe(200);

      const { data } = (await res.json()) as {
        data: {
          status: string;
          reviewed_at: string | null;
          review_note: string | null;
          reviewed_by: { id: number } | null;
        };
      };
      expect(data.status).toBe("approved");
      expect(data.reviewed_at).toBeString();
      expect(data.review_note).toBe("Disetujui");
      expect(data.reviewed_by?.id).toBe(adminId);

      const again = await request(`/api/admin/refunds/${createdRefundId}/approve`, {
        method: "POST",
        token: adminToken,
        body: {},
      });
      expect(again.status).toBe(409);
    });

    test("rejects with a required reason and rejects a second review", async () => {
      const created = await request("/api/refunds", {
        method: "POST",
        token: refundTokenA,
        body: { reservation_id: refundRejectReservationId, reason: "Butuh dana" },
      });
      expect(created.status).toBe(201);
      rejectedRefundId = ((await created.json()) as { data: { id: string } }).data.id;

      const missingReason = await request(`/api/admin/refunds/${rejectedRefundId}/reject`, {
        method: "POST",
        token: adminToken,
        body: {},
      });
      expect(missingReason.status).toBe(400);

      const res = await request(`/api/admin/refunds/${rejectedRefundId}/reject`, {
        method: "POST",
        token: adminToken,
        body: { reason: "Bukti pembayaran tidak valid" },
      });
      expect(res.status).toBe(200);

      const { data } = (await res.json()) as {
        data: { status: string; review_note: string | null; reviewed_at: string | null };
      };
      expect(data.status).toBe("rejected");
      expect(data.review_note).toBe("Bukti pembayaran tidak valid");
      expect(data.reviewed_at).toBeString();

      const again = await request(`/api/admin/refunds/${rejectedRefundId}/reject`, {
        method: "POST",
        token: adminToken,
        body: { reason: "Coba lagi" },
      });
      expect(again.status).toBe(409);
    });
  });

  describe("reviews", () => {
    test("creates one review after checkout and rejects a duplicate", async () => {
      const res = await request("/api/reviews", {
        method: "POST",
        token: reviewTokenA,
        body: { reservation_id: reviewReservationId, rating: 5, comment: "Kamar bersih" },
      });
      expect(res.status).toBe(201);

      const { data } = (await res.json()) as {
        data: { id: number; reservation_id: number; rating: number; comment: string; hidden: boolean };
      };
      expect(data).toMatchObject({
        reservation_id: reviewReservationId,
        rating: 5,
        comment: "Kamar bersih",
        hidden: false,
      });
      createdReviewId = data.id;

      const duplicate = await request("/api/reviews", {
        method: "POST",
        token: reviewTokenA,
        body: { reservation_id: reviewReservationId, rating: 4 },
      });
      expect(duplicate.status).toBe(409);
    });

    test("denies non-owners, non-checked-out reservations, and invalid ratings", async () => {
      expect(
        (
          await request("/api/reviews", {
            method: "POST",
            token: reviewTokenB,
            body: { reservation_id: reviewReservationId, rating: 5 },
          })
        ).status,
      ).toBe(403);

      expect(
        (
          await request("/api/reviews", {
            method: "POST",
            token: reviewTokenA,
            body: { reservation_id: notCheckedOutReservationId, rating: 4 },
          })
        ).status,
      ).toBe(409);

      expect(
        (
          await request("/api/reviews", {
            method: "POST",
            token: reviewTokenA,
            body: { reservation_id: notCheckedOutReservationId, rating: 6 },
          })
        ).status,
      ).toBe(400);

      expect(
        (
          await request("/api/reviews", {
            method: "POST",
            token: reviewTokenA,
            body: { reservation_id: notCheckedOutReservationId, rating: 4.5 },
          })
        ).status,
      ).toBe(400);
    });

    test("summarizes, hides, and unhides reviews for moderators", async () => {
      const res = await request(
        `/api/admin/reviews?room_type_id=${reviewRoomTypeId}&page=1&limit=20`,
        { token: adminToken },
      );
      expect(res.status).toBe(200);

      const json = (await res.json()) as {
        data: {
          id: number;
          hidden: boolean;
          room_type: { id: string } | null;
          guest: { email: string | null } | null;
        }[];
        meta: {
          total: number;
          summary: {
            count: number;
            average_rating: number;
            distribution: Record<string, number>;
          };
        };
      };

      expect(json.data).toHaveLength(1);
      expect(json.data[0]!.id).toBe(createdReviewId);
      expect(json.data[0]!.room_type?.id).toBe(reviewRoomTypeId);
      expect(json.data[0]!.guest?.email).toBe("reviewguesta@example.com");
      expect(json.meta.total).toBe(1);
      expect(json.meta.summary).toEqual({
        count: 1,
        average_rating: 5,
        distribution: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 1 },
      });

      const hidden = await request(`/api/admin/reviews/${createdReviewId}`, {
        method: "PATCH",
        token: adminToken,
        body: { hidden: true },
      });
      expect(hidden.status).toBe(200);
      expect(((await hidden.json()) as { data: { hidden: boolean } }).data.hidden).toBeTrue();

      const hiddenList = await request(
        `/api/admin/reviews?room_type_id=${reviewRoomTypeId}&hidden=true`,
        { token: adminToken },
      );
      expect(
        ((await hiddenList.json()) as { meta: { total: number } }).meta.total,
      ).toBe(1);

      const unhidden = await request(`/api/admin/reviews/${createdReviewId}`, {
        method: "PATCH",
        token: adminToken,
        body: { hidden: false },
      });
      expect(unhidden.status).toBe(200);
      expect(((await unhidden.json()) as { data: { hidden: boolean } }).data.hidden).toBeFalse();

      const zeroRating = await request(
        `/api/admin/reviews?room_type_id=${reviewRoomTypeId}&rating=4`,
        { token: adminToken },
      );
      const zeroJson = (await zeroRating.json()) as {
        meta: {
          total: number;
          summary: {
            count: number;
            average_rating: number;
            distribution: Record<string, number>;
          };
        };
      };
      expect(zeroJson.meta.total).toBe(0);
      expect(zeroJson.meta.summary).toEqual({
        count: 0,
        average_rating: 0,
        distribution: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 },
      });
    });

    test("rejects malformed moderation bodies and denies non-moderators", async () => {
      expect(
        (
          await request(`/api/admin/reviews/${createdReviewId}`, {
            method: "PATCH",
            token: adminToken,
            body: { hidden: true, extra: 1 },
          })
        ).status,
      ).toBe(400);

      expect(
        (
          await request(`/api/admin/reviews/${createdReviewId}`, {
            method: "PATCH",
            token: adminToken,
            body: {},
          })
        ).status,
      ).toBe(400);

      expect((await request("/api/admin/reviews", { token: reviewTokenA })).status).toBe(403);
      expect(
        (
          await request(`/api/admin/reviews/${createdReviewId}`, {
            method: "PATCH",
            token: reviewTokenA,
            body: { hidden: true },
          })
        ).status,
      ).toBe(403);
    });
  });

  describe("reports", () => {
    test("computes occupancy room-nights and rates across a date range", async () => {
      const res = await request(
        `/api/admin/reports/occupancy?start_date=2026-07-10&end_date=2026-07-12&room_type_id=${reportRoomTypeId}`,
        { token: adminToken },
      );
      expect(res.status).toBe(200);

      const { data } = (await res.json()) as {
        data: {
          range: { start_date: string; end_date: string; days: number };
          summary: {
            total_rooms: number;
            room_nights_available: number;
            room_nights_occupied: number;
            occupancy_rate: number;
          };
          daily: {
            date: string;
            total_rooms: number;
            occupied_rooms: number;
            occupancy_rate: number;
          }[];
          by_room_type: {
            room_type: { id: string; name: string };
            total_rooms: number;
            room_nights_available: number;
            room_nights_occupied: number;
            occupancy_rate: number;
          }[];
        };
      };

      expect(data.range).toEqual({ start_date: "2026-07-10", end_date: "2026-07-12", days: 3 });
      expect(data.summary).toEqual({
        total_rooms: 2,
        room_nights_available: 6,
        room_nights_occupied: 4,
        occupancy_rate: 66.67,
      });
      expect(data.daily).toEqual([
        { date: "2026-07-10", total_rooms: 2, occupied_rooms: 1, occupancy_rate: 50 },
        { date: "2026-07-11", total_rooms: 2, occupied_rooms: 2, occupancy_rate: 100 },
        { date: "2026-07-12", total_rooms: 2, occupied_rooms: 1, occupancy_rate: 50 },
      ]);
      expect(data.by_room_type).toHaveLength(1);
      expect(data.by_room_type[0]).toEqual({
        room_type: { id: reportRoomTypeId, name: "Report Type" },
        total_rooms: 2,
        room_nights_available: 6,
        room_nights_occupied: 4,
        occupancy_rate: 66.67,
      });
    });

    test("computes cash-basis revenue by date, room type, and payment method", async () => {
      const res = await request(
        `/api/admin/reports/revenue?start_date=2026-07-10&end_date=2026-07-12&room_type_id=${reportRoomTypeId}`,
        { token: adminToken },
      );
      expect(res.status).toBe(200);

      const { data } = (await res.json()) as {
        data: {
          range: { days: number };
          currency: string;
          summary: {
            gross_revenue: number;
            refunds_total: number;
            net_revenue: number;
            paid_payment_count: number;
            refund_count: number;
          };
          daily: {
            date: string;
            gross_revenue: number;
            refunds_total: number;
            net_revenue: number;
            paid_payment_count: number;
            refund_count: number;
          }[];
          by_room_type: {
            room_type: { id: string; name: string };
            gross_revenue: number;
            refunds_total: number;
            net_revenue: number;
          }[];
          by_payment_method: { method: string; gross_revenue: number; payment_count: number }[];
        };
      };

      expect(data.range.days).toBe(3);
      expect(data.currency).toBe("IDR");
      expect(data.summary).toEqual({
        gross_revenue: 1000000,
        refunds_total: 300000,
        net_revenue: 700000,
        paid_payment_count: 3,
        refund_count: 1,
      });
      expect(data.daily).toEqual([
        {
          date: "2026-07-10",
          gross_revenue: 500000,
          refunds_total: 0,
          net_revenue: 500000,
          paid_payment_count: 1,
          refund_count: 0,
        },
        {
          date: "2026-07-11",
          gross_revenue: 300000,
          refunds_total: 300000,
          net_revenue: 0,
          paid_payment_count: 1,
          refund_count: 1,
        },
        {
          date: "2026-07-12",
          gross_revenue: 200000,
          refunds_total: 0,
          net_revenue: 200000,
          paid_payment_count: 1,
          refund_count: 0,
        },
      ]);
      expect(data.by_room_type).toEqual([
        {
          room_type: { id: reportRoomTypeId, name: "Report Type" },
          gross_revenue: 1000000,
          refunds_total: 300000,
          net_revenue: 700000,
        },
      ]);
      expect(data.by_payment_method).toEqual([
        { method: "qris", gross_revenue: 300000, payment_count: 1 },
        { method: "va", gross_revenue: 700000, payment_count: 2 },
      ]);
    });

    test("validates the date range and requires report permissions", async () => {
      expect(
        (
          await request(
            "/api/admin/reports/occupancy?start_date=2026-07-12&end_date=2026-07-10",
            { token: adminToken },
          )
        ).status,
      ).toBe(400);

      expect(
        (
          await request("/api/admin/reports/revenue?end_date=2026-07-12", {
            token: adminToken,
          })
        ).status,
      ).toBe(400);

      expect(
        (
          await request(
            "/api/admin/reports/occupancy?start_date=2024-01-01&end_date=2025-06-01",
            { token: adminToken },
          )
        ).status,
      ).toBe(400);

      expect(
        (
          await request(
            "/api/admin/reports/occupancy?start_date=2026-07-10&end_date=2026-07-12",
            { token: reportToken },
          )
        ).status,
      ).toBe(403);

      expect(
        (
          await request(
            "/api/admin/reports/revenue?start_date=2026-07-10&end_date=2026-07-12",
            { token: reportToken },
          )
        ).status,
      ).toBe(403);
    });
  });
});

describe("availability API", () => {
  const availUrl = (qs: string) => `${baseUrl}/api/availability${qs}`;
  const get = (qs: string, token?: string) =>
    fetch(availUrl(qs), {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

  let guestToken: string;
  let roomTypeId: string;
  let room1Id: string;
  let room2Id: string;
  let guestId: number;

  beforeAll(async () => {
    const guest = await login({ email: "guest@example.com", password: "guest-password-123" });
    guestToken = ((await guest.json()) as { data: { access_token: string } }).data.access_token;

    roomTypeId = await insertReturningUuid(
      "INSERT INTO room_types (id, name, base_price, capacity, description, amenities, photos) VALUES (?, 'Avail Suite', 500000, 2, 'Test', '[]', '[]') RETURNING id",
      [newId()],
    );

    room1Id = await insertReturningUuid(
      "INSERT INTO rooms (id, room_type_id, room_number, status) VALUES (?, ?, 'AV-101', 'available') RETURNING id",
      [newId(), roomTypeId],
    );

    room2Id = await insertReturningUuid(
      "INSERT INTO rooms (id, room_type_id, room_number, status) VALUES (?, ?, 'AV-102', 'available') RETURNING id",
      [newId(), roomTypeId],
    );

    await db.execute({
      sql: "INSERT INTO rooms (id, room_type_id, room_number, status) VALUES (?, ?, 'AV-103', 'maintenance')",
      args: [newId(), roomTypeId],
    });

    guestId = await insertReturningId(
      "INSERT INTO guests (name, email, phone) VALUES ('Avail Guest', 'guest@avail.test', '12345') RETURNING id",
    );
  });

  test("validates query parameters", async () => {
    expect((await get("", guestToken)).status).toBe(400);
    expect((await get("?check_in=2026-11-05&check_out=2026-11-01&guests=2", guestToken)).status).toBe(400);
    expect((await get("?check_in=2026-11-01&check_out=2026-11-01&guests=2", guestToken)).status).toBe(400);
    expect((await get("?check_in=2026-11-01&check_out=2026-11-02&guests=0", guestToken)).status).toBe(400);
    expect((await get("?check_in=not-date&check_out=2026-11-02&guests=1", guestToken)).status).toBe(400);
    expect((await get("?check_in=2026-11-01&check_out=2026-12-05&guests=2", guestToken)).status).toBe(400);
  });

  test("calculates operable rooms and pricing breakdown accurately", async () => {
    const res = await get("?check_in=2026-11-10&check_out=2026-11-12&guests=2", guestToken);
    expect(res.status).toBe(200);

    const json = (await res.json()) as {
      data: {
        nights: number;
        guests: number;
        results: {
          room_type: { id: string };
          available_rooms: number;
          price: {
            nightly: { date: string; price: number }[];
            total: number;
            average_nightly: number;
          };
        }[];
      };
    };

    expect(json.data.nights).toBe(2);
    const target = json.data.results.find((r) => r.room_type.id === roomTypeId);
    expect(target).toBeDefined();
    expect(target!.available_rooms).toBe(2);
    expect(target!.price.nightly).toEqual([
      { date: "2026-11-10", price: 500000 },
      { date: "2026-11-11", price: 500000 },
    ]);
    expect(target!.price.total).toBe(1000000);
  });

  test("filters out room types where capacity is less than requested guests", async () => {
    const res = await get("?check_in=2026-11-10&check_out=2026-11-12&guests=3", guestToken);
    expect(res.status).toBe(200);
    const json = (await res.json()) as { data: { results: { room_type: { id: string } }[] } };
    expect(json.data.results.some((r) => r.room_type.id === roomTypeId)).toBeFalse();
  });

  test("applies pricing rules with override and multiplier", async () => {
    await db.execute({
      sql: "INSERT INTO pricing_rules (room_type_id, start_date, end_date, multiplier) VALUES (?, '2026-11-15', '2026-11-15', 1.2)",
      args: [roomTypeId],
    });

    await db.execute({
      sql: "INSERT INTO pricing_rules (room_type_id, start_date, end_date, price_override) VALUES (?, '2026-11-16', '2026-11-16', 750000)",
      args: [roomTypeId],
    });

    const res = await get("?check_in=2026-11-15&check_out=2026-11-17&guests=2", guestToken);
    expect(res.status).toBe(200);

    const json = (await res.json()) as {
      data: {
        results: {
          room_type: { id: string };
          price: {
            nightly: { date: string; price: number }[];
            total: number;
          };
        }[];
      };
    };

    const target = json.data.results.find((r) => r.room_type.id === roomTypeId)!;
    expect(target.price.nightly).toEqual([
      { date: "2026-11-15", price: 600000 },
      { date: "2026-11-16", price: 750000 },
    ]);
    expect(target.price.total).toBe(1350000);
  });

  test("decrements availability with reservations and unblocks on checkout day", async () => {
    await db.execute({
      sql: `INSERT INTO reservations (guest_id, room_type_id, room_id, check_in, check_out, status, total_price)
       VALUES (?, ?, ?, '2026-11-20', '2026-11-22', 'confirmed', 1000000)`,
      args: [guestId, roomTypeId, room1Id],
    });

    const overlapping = await get("?check_in=2026-11-20&check_out=2026-11-22&guests=2", guestToken);
    const overJson = (await overlapping.json()) as {
      data: { results: { room_type: { id: string }; available_rooms: number }[] };
    };
    const overTarget = overJson.data.results.find((r) => r.room_type.id === roomTypeId)!;
    expect(overTarget.available_rooms).toBe(1);

    const coSearch = await get("?check_in=2026-11-22&check_out=2026-11-24&guests=2", guestToken);
    const coJson = (await coSearch.json()) as {
      data: { results: { room_type: { id: string }; available_rooms: number }[] };
    };
    const coTarget = coJson.data.results.find((r) => r.room_type.id === roomTypeId)!;
    expect(coTarget.available_rooms).toBe(2);

    await db.execute({
      sql: `INSERT INTO reservations (guest_id, room_type_id, room_id, check_in, check_out, status, total_price)
       VALUES (?, ?, ?, '2026-11-20', '2026-11-22', 'confirmed', 1000000)`,
      args: [guestId, roomTypeId, room2Id],
    });

    const fullHouse = await get("?check_in=2026-11-20&check_out=2026-11-22&guests=2", guestToken);
    const fullJson = (await fullHouse.json()) as {
      data: { results: { room_type: { id: string } }[] };
    };
    expect(fullJson.data.results.some((r) => r.room_type.id === roomTypeId)).toBeFalse();
  });
});

