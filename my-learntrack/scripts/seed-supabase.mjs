const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const apiBase = SUPABASE_URL.replace(/\/$/, "");

const users = [
  ...Array.from({ length: 5 }, (_, i) => ({
    email: `instructor${i + 1}@demo.local`,
    role: "instructor",
    name: `Instructor ${i + 1}`,
  })),
  ...Array.from({ length: 5 }, (_, i) => ({
    email: `student${i + 1}@demo.local`,
    role: "student",
    name: `Student ${i + 1}`,
  })),
];

const headers = {
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
  "Content-Type": "application/json",
};

const createUser = async (user) => {
  const res = await fetch(`${apiBase}/auth/v1/admin/users`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      email: user.email,
      password: "123456",
      email_confirm: true,
      user_metadata: {
        name: user.name,
        role: user.role,
      },
    }),
  });

  const body = await res.json().catch(() => ({}));

  if (!res.ok) {
    const msg = body?.msg || body?.message || JSON.stringify(body);
    throw new Error(`Create user failed for ${user.email}: ${msg}`);
  }

  return body;
};

const insertProfile = async (userId, user) => {
  const res = await fetch(`${apiBase}/rest/v1/profiles`, {
    method: "POST",
    headers: {
      ...headers,
      Prefer: "return=representation",
    },
    body: JSON.stringify({
      id: userId,
      name: user.name,
      role: user.role,
    }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const msg = body?.message || JSON.stringify(body);
    throw new Error(`Insert profile failed for ${user.email}: ${msg}`);
  }
};

const run = async () => {
  const results = [];

  for (const user of users) {
    try {
      const created = await createUser(user);
      const userId = created?.id;
      if (!userId) {
        throw new Error(`No user id returned for ${user.email}`);
      }
      await insertProfile(userId, user);
      results.push({ email: user.email, status: "created" });
    } catch (error) {
      results.push({
        email: user.email,
        status: "error",
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }

  console.table(results);
};

run();
