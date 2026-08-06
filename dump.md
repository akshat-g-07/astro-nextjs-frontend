# how will you make an api call from client and server component respectively

Updated todo list

Here's the mental model first, then concrete code using exactly what's built:

- **Data needed to render the page** (initial load, SEO) → **Server Component**, call the read module directly.
- **Data triggered by user interaction** (search, submit, button click) → **Client Component**, `useServerAction` + a server action.

## 1. Server Component — call the read function directly

No hook, no `useEffect`, no loading state. You just `await` it during render; the JWT cookie is read server-side inside the function automatically.

```tsx
// app/astrologers/page.tsx  — Server Component (note: NO "use client")
import { getAstrologerForCustomer } from "@/lib/api/astrologers";

export default async function AstrologersPage() {
  const astrologers = await getAstrologerForCustomer({ page: 1, limit: 20 });

  return (
    <ul>
      {astrologers.map((a) => (
        <li key={a.id}>
          {a.name} — ₹{a.price ?? "—"}/min
        </li>
      ))}
    </ul>
  );
}
```

Same pattern for config or the logged-in user (e.g. in a layout/header):

```tsx
import { getPublicSiteConfig } from "@/lib/api/systemflag";
import { getProfile } from "@/lib/api/auth";

export default async function Header() {
  const [config, user] = await Promise.all([getPublicSiteConfig(), getProfile()]);
  return <nav>{config.appName} {user ? `· ${user.name}` : "· Login"}</nav>;
}
```

If the call fails here, it **throws** and the nearest `error.tsx` catches it.

## 2. Client Component — `useServerAction` + a server action

For interactive calls. The hook gives you `data`, `error`, `isPending`, `execute`, etc., and never throws across the boundary.

```tsx
"use client";
import { useServerAction } from "@/hooks/useServerAction";
import { searchAstrologersAction } from "@/lib/actions/astrologers";

export function AstrologerSearch() {
  const { execute, data, isPending, error } = useServerAction(searchAstrologersAction);

  return (
    <div>
      <input
        placeholder="Search astrologers…"
        onChange={(e) => execute({ search: e.target.value })}
      />
      {isPending && <p>Searching…</p>}
      {error && <p className="text-red-600">{error.message}</p>}
      <ul>{data?.map((a) => <li key={a.id}>{a.name}</li>)}</ul>
    </div>
  );
}
```

A form example (OTP), showing callbacks + reading the returned result:

```tsx
"use client";
import { useServerAction } from "@/hooks/useServerAction";
import { sendOtpAction } from "@/lib/actions/auth";

export function LoginForm() {
  const { execute, isPending, error } = useServerAction(sendOtpAction, {
    onSuccess: (res) => console.log("OTP sent:", res.otp),
    onError: (err) => console.error(err.message),
  });

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const contactNo = new FormData(e.currentTarget).get("contactNo") as string;

    const result = await execute({ countryCode: "+91", contactNo });
    if (result.ok) {
      // result.data is typed (SendOtpResponse) → go to OTP screen
    }
    // field-level errors (Laravel validator): error?.fieldErrors?.contactNo
  }

  return (
    <form onSubmit={onSubmit}>
      <input name="contactNo" />
      <button disabled={isPending}>{isPending ? "Sending…" : "Send OTP"}</button>
      {error && <p>{error.message}</p>}
    </form>
  );
}
```

## Consuming the result — three interchangeable ways

1. **Reactive state:** read `data` / `error` / `isPending` from the hook (best for rendering).
2. **Awaited return:** `const r = await execute(...); if (r.ok) r.data` (best for "do X after submit").
3. **Callbacks:** `onSuccess` / `onError` (best for toasts, navigation, side-effects).

The core split: **Server Component → import the read module and `await` it**; **Client Component → `useServerAction(someAction)` and call `execute()`**. Both funnel through the same `apiFetch` (retry, timeout, zod, auth), so behavior is identical either way.

# now if i were to integrate a new api, tell me the steps, and how to consume it in both client and server components?

Updated todo list

Here's the repeatable recipe. I'll use a **blog** endpoint (`getAppBlog`) as a concrete example — swap in any endpoint name.

## The 4-step recipe

### Step 1 — Model the response (`types/blog.ts`)

Start lenient (`z.looseObject`), verify against the real payload, then tighten later.

```ts
import { z } from "zod";
import { nullableString } from "./api";

export const blogSchema = z.looseObject({
  id: z.coerce.number(),
  title: nullableString,
  slug: nullableString,
  description: nullableString,
  image: nullableString,
});
export type Blog = z.infer<typeof blogSchema>;

export const blogListResponseSchema = z.looseObject({
  recordList: z.array(blogSchema).default([]),
  status: z.number().optional(),
});
```

Then add `export * from "./blog";` to types/index.ts.

### Step 2 — Add the read function (`lib/api/blog.ts`)

Server-only. This is the single place the endpoint's URL, auth, schema, and cache policy live.

```ts
import "server-only";
import { blogListResponseSchema, type Blog } from "@/types/blog";
// import { getServerToken } from "@/lib/auth/token"; // only if it needs auth
import { apiFetch } from "./http";

export type BlogListParams = { page?: number; limit?: number; categoryId?: number };

export async function getAppBlog(params: BlogListParams = {}): Promise<Blog[]> {
  const res = await apiFetch("getAppBlog", {
    body: { ...params },
    schema: blogListResponseSchema,
    cache: { revalidate: 300, tags: ["blogs"] }, // cacheable read
  });
  return res.recordList;
}
```

Then add `export * from "./blog";` to lib/api/index.ts.

### Step 3 — Add a server action _(only if a client component triggers it)_ (`lib/actions/blog.ts`)

Skip this entirely if the data is only fetched on page load.

```ts
"use server";
import { getAppBlog, type BlogListParams } from "@/lib/api/blog";
import { runAction } from "@/lib/api/errors";

export async function loadBlogsAction(params: BlogListParams) {
  return runAction(() => getAppBlog(params));
}
```

### Step 4 — Consume it

**Server Component** (page-load / SEO) — call the read fn directly:

```tsx
import { getAppBlog } from "@/lib/api/blog";

export default async function BlogPage() {
  const blogs = await getAppBlog({ page: 1 });
  return <ul>{blogs.map((b) => <li key={b.id}>{b.title}</li>)}</ul>;
}
```

**Client Component** (interaction — load more / filter) — hook + action:

```tsx
"use client";
import { useServerAction } from "@/hooks/useServerAction";
import { loadBlogsAction } from "@/lib/actions/blog";

export function BlogLoadMore() {
  const { execute, data, isPending, error } = useServerAction(loadBlogsAction);
  return (
    <>
      <button onClick={() => execute({ page: 2 })} disabled={isPending}>
        {isPending ? "Loading…" : "Load more"}
      </button>
      {error && <p>{error.message}</p>}
      <ul>{data?.map((b) => <li key={b.id}>{b.title}</li>)}</ul>
    </>
  );
}
```

## Decision cheat-sheet

| Question                                                          | If yes                                                                                 |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| **Needs the logged-in user?**                                     | `const token = await getServerToken();` → pass `token` to `apiFetch`                   |
| **Data is cacheable** (lists, detail, config)?                    | `cache: { revalidate: N, tags: ["blogs"] }`                                            |
| **Personalized / must be fresh** (search, wallet, notifications)? | `cache: { cache: "no-store" }`                                                         |
| **Triggered by a user interaction?**                              | add the Step 3 action + use `useServerAction`                                          |
| **Only rendered on page load?**                                   | skip Step 3 — call the read fn in the Server Component                                 |
| **It's a mutation** (create/update/delete)?                       | make it an action; after success call `revalidateTag("blogs")` to refresh cached reads |

## Two things to remember

1. **All Laravel endpoints are POST** — just pass the endpoint name to `apiFetch`; the method is already handled.
2. **Schema-first, then tighten.** Ship it lenient so a slightly-off payload logs a warning instead of crashing, confirm the real fields against the controller, then lock the types down.

That's the whole loop: **type → read fn → (optional) action → consume**. Steps 1, 2, 4 are always needed; Step 3 only when the client drives the call. Want me to scaffold a real one end-to-end (e.g. blog or notifications) so you have a working template in the repo?

# show me onsuccess and onerror thing too

Updated todo list

`onSuccess` and `onError` are for **side effects** — navigation, toasts, setting inline field errors — while `data`/`error`/`status` stay for rendering. Their signatures:

```ts
onSuccess?: (data: TData) => void;          // gets the typed data (same as result.data)
onError?:   (error: ApiErrorShape) => void; // { message, status, code, fieldErrors? }
```

## Full example — OTP login form

```tsx
"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner"; // any toast lib
import { useServerAction } from "@/hooks/useServerAction";
import { sendOtpAction } from "@/lib/actions/auth";

export function LoginForm() {
  const router = useRouter();
  const [contactNo, setContactNo] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const { execute, isPending } = useServerAction(sendOtpAction, {
    onSuccess: (res) => {
      // res is typed as SendOtpResponse
      setFieldErrors({});
      toast.success("OTP sent!");
      router.push(`/verify?contact=${encodeURIComponent(contactNo)}`);
    },
    onError: (err) => {
      // err: ApiErrorShape
      if (err.fieldErrors) {
        setFieldErrors(err.fieldErrors);          // inline Laravel validation errors
      } else if (err.code === "too_many_requests") {
        toast.error("Too many attempts — try again shortly.");
      } else if (err.code === "network") {
        toast.error("You appear to be offline.");
      } else {
        toast.error(err.message);                 // generic fallback
      }
    },
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        execute({ countryCode: "+91", contactNo });
      }}
    >
      <input value={contactNo} onChange={(e) => setContactNo(e.target.value)} />
      {fieldErrors.contactNo?.map((m) => (
        <p key={m} className="text-red-600 text-sm">{m}</p>
      ))}
      <button disabled={isPending}>{isPending ? "Sending…" : "Send OTP"}</button>
    </form>
  );
}
```

## What each is good for

| Callback          | Fires when                             | Typical use                                                             |
| ----------------- | -------------------------------------- | ----------------------------------------------------------------------- |
| `onSuccess(data)` | action returned `{ ok: true }`         | navigate, success toast, close modal, `router.refresh()`                |
| `onError(error)`  | `{ ok: false }` **or** network failure | error toast, set `fieldErrors`, branch on `error.code` / `error.status` |

## Key nuances

- **Both are optional and additive.** Even without them, `data` / `error` / `status` still update. Callbacks are purely for _side effects_ you don't want in your JSX.
- **`onError` catches both failure types** — Laravel API errors (normalized by `runAction`) _and_ the client-side `NETWORK_ERROR` — so one handler covers everything.
- **Only the latest call fires them.** The hook's `callId` guard means a stale/out-of-order response won't trigger a toast — important for rapid actions like search-as-you-type.
- **No stale-closure gotcha.** The hook stores the latest options in an effect-updated ref, so inline closures (like the `contactNo` capture above) read fresh values each call.
- **Callbacks vs. awaited result** are interchangeable — you can instead do `const r = await execute(...); if (r.ok) {...}`. Use callbacks for "fire-and-handle" side effects, the awaited result for sequential flows.

Want me to wire this real `LoginForm` into the repo as the start of Day 4 (OTP auth)?
