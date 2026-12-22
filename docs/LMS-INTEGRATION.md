# Add WhatsApp to AcademyPilot with Engazo

For the developer working in the AcademyPilot repo (`lernhaus-client`). You need no Engazo code: the LMS talks to Engazo's API from its server.

When you are done, a school owner can, without leaving the LMS:

1. **Connect** their WhatsApp number
2. **Switch on automatic messages** next to the automatic emails, plus reminders for live classes
3. **Send a campaign** to leads or to the buyers of a course
4. **Read and answer replies**

The school never sees Engazo's plans or prices. Schools use Engazo free, or pay the owner of Engazo directly. WhatsApp's own message fees are paid by each school to Meta, with a payment method the school adds at Meta.

## Which key you need

Everything in this guide is live.

| Part | Key |
|---|---|
| Templates, messages, campaigns, contacts, webhooks | A normal test key is enough to build and test it |
| One key for all schools, `/workspaces`, `/connect-links`, the hosted connect page, one webhook for all schools | Needs a **partner key**. Marked with 🔒 below. Ask the owner for one |

Start with steps 2 to 5 on a test key. The code below works with both kinds of key, so nothing has to be rewritten when you get the partner key.

**Get a test key now:** sign up at [app.engazo.in](https://app.engazo.in), open **Developers**, switch to **Test**, choose **Create key**. A test key has a simulated number: nothing reaches a phone and nothing costs money.

**API docs:** [engazo.in/docs](https://engazo.in/docs). For partner keys, read [Send for your customers](https://engazo.in/docs/partners)

## How the pieces fit

| In the LMS | In Engazo |
|---|---|
| One deployment (AcademyPilot, or one white-label customer) | One **partner**, with its own key |
| One school (`Creator`) | One **workspace**. Its `external_id` is the `Creator.id` |
| The school's WhatsApp number | A **number** in that workspace |
| Student, buyer or lead | A **contact**, found by phone number |

```text
School owner clicks "Connect WhatsApp"
  LMS server  -> POST /v1/workspaces       (first time only)
  LMS server  -> POST /v1/connect-links    -> a link, valid for 1 hour
  Browser     -> opens the link in a popup, signs in with Facebook, picks a number
  Engazo      -> number.connected webhook  -> LMS

A student buys a course
  LMS server  -> POST /v1/messages         -> "queued"
  Engazo      -> message.delivered webhook -> LMS
```

**Each white-label customer needs their own partner key.** Never copy one deployment's key to another: a key reaches every school of its partner.

## Settings

| Variable | Value |
|---|---|
| `ENGAZO_API_KEY` | `ek_test_...` from the Developers page now; `ep_test_...` or `ep_live_...` 🔒 from the owner later. Secret, server only |
| `ENGAZO_WEBHOOK_SECRET` | `whsec_...`, from step 5 |
| `ENGAZO_API_URL` | Leave out. Only for a local Engazo |

Put the feature behind a switch, as the white-label design asks (section 13): add `"whatsapp"` to `features` in `customers/<id>/brand.js` and check `hasFeature("whatsapp")`. Hide it as well when `ENGAZO_API_KEY` is not set. Add the variables to `docs/white-label/environment.md`.

## The client

Save this as `src/lib/engazo.js`. The rest of this guide uses it.

```js file=engazo.js
const API = process.env.ENGAZO_API_URL || "https://api.engazo.in";

export class EngazoError extends Error {
  constructor(status, error) {
    super(error?.message || `Engazo answered ${status}`);
    this.status = status; // 0 = no answer
    this.code = error?.code ?? null; // never changes, use it in code
    this.field = error?.field ?? null;
    this.skipped = error?.skipped ?? null; // on no_recipients: who was left out and why
  }
}

// A partner key acts for many schools, so each call names one. A normal workspace key has only its own.
const isPartnerKey = () => (process.env.ENGAZO_API_KEY ?? "").startsWith("ep_");

// school: the Creator.id. Leave it out for calls about the partner itself (/workspaces, the shared webhook).
// key: the Idempotency-Key. Sending the same request with the same key again never does the work twice.
export async function engazo(method, path, { school, body, key } = {}) {
  let res;
  try {
    res = await fetch(`${API}/v1${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${process.env.ENGAZO_API_KEY}`,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(school && isPartnerKey() ? { "Engazo-Workspace": `ext:${school}` } : {}),
        ...(key ? { "Idempotency-Key": key } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch (cause) {
    throw new EngazoError(0, { code: "no_answer", message: `Engazo did not answer (${cause.name})` });
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new EngazoError(res.status, data?.error);
  return data;
}

// Worth trying again later with the same key. Everything else fails the same way every time.
export const canRetry = (e) => e instanceof EngazoError && (e.status === 0 || e.status === 429 || e.status >= 500);
```

One key may make 20 requests a second, in bursts of up to 40. All schools of a deployment share it. For many people at once, use one campaign (step 4), not a loop of messages.

## Step 1. Connect a number 🔒

Do this in **Settings > WhatsApp**, built like **Settings > Zoom** (`settings/zoom/page.js` and `components/settings/zoom-connect.js`).

**Until you have the partner key:** skip this step. A test key already has a connected number.

### On the server

```js file=whatsapp-connect.js
import { engazo, EngazoError } from "./engazo.js";

// The school's workspace, made the first time it is needed.
async function ensureWorkspace(creator) {
  try {
    return await engazo("GET", `/workspaces/ext:${creator.id}`);
  } catch (e) {
    if (!(e instanceof EngazoError) || e.status !== 404) throw e;
  }
  try {
    return await engazo("POST", "/workspaces", { body: { name: creator.displayName, external_id: creator.id } });
  } catch (e) {
    // Two clicks at once: the other one made it.
    if (e.code === "external_id_in_use") return engazo("GET", `/workspaces/ext:${creator.id}`);
    throw e;
  }
}

// The address to open when the owner clicks "Connect WhatsApp". Works once, for 1 hour, so make it on the click.
export async function connectUrl(creator, returnUrl) {
  await ensureWorkspace(creator);
  const { url } = await engazo("POST", "/connect-links", { school: creator.id, body: { return_url: returnUrl } });
  return url;
}

// What the settings page shows. null = not connected yet.
export async function connectedNumber(creatorId) {
  try {
    const { data } = await engazo("GET", "/numbers", { school: creatorId });
    return data[0] ?? null;
  } catch (e) {
    if (e.status === 404) return null; // no workspace yet
    throw e;
  }
}
```

`return_url` must start with `https`.

### In the browser

Open the window inside the click, before asking the server. Otherwise the browser blocks it.

```js
function connect() {
  const popup = window.open("", "engazo", "width=560,height=760");
  startTransition(async () => {
    const res = await getConnectUrl(); // your server action, returns { url } or { error }
    if (!res?.url) {
      popup?.close();
      return toast.error(res?.error ?? "Could not start. Please try again.");
    }
    if (popup) popup.location.href = res.url;
    else window.location.href = res.url; // popup blocked: they come back through return_url
  });
}

useEffect(() => {
  const onMessage = (e) => {
    if (e.origin !== "https://app.engazo.in" || e.data?.type !== "engazo.connect") return;
    toast.success("WhatsApp connected");
    router.refresh();
  };
  window.addEventListener("message", onMessage);
  return () => window.removeEventListener("message", onMessage);
}, [router]);
```

Use the message only to refresh the page. Read the real state from the server with `connectedNumber()`.

### What to show

| `status` of the number | Show |
|---|---|
| No number | **Connect WhatsApp** |
| `connected` | The number and its `verified_name` |
| `needs_payment_method` | "Meta needs a payment method before you can send", with a link to the number's `payment_url` |
| `disconnected` | **Connect again** |

Tell the owner before they start: have a phone number ready that can receive a code. The window they sign in to is called Engazo.

## Step 2. Create the templates

WhatsApp allows a business to write first only with a **template**, a message it approved. Templates belong to one school's number, so create them for each school, right after it connects.

```js file=whatsapp-templates.js
import { engazo } from "./engazo.js";

// {{1}} and {{2}} are filled in for each person. A template may not begin or end with a blank.
export const templates = (siteUrl) => [
  {
    name: "lms_purchase_confirmed",
    category: "UTILITY",
    body: { text: "Hi {{1}}, you have joined {{2}}. You can start learning now.", examples: ["Asha", "Photography Basics"] },
    buttons: [{ type: "URL", text: "Start learning", url: `${siteUrl}/learn` }],
  },
  {
    name: "lms_class_reminder",
    category: "UTILITY",
    body: { text: "Hi {{1}}, your live class {{2}} starts at {{3}}. See you there!", examples: ["Asha", "Portrait lighting", "6:00 pm"] },
    buttons: [{ type: "URL", text: "Join the class", url: `${siteUrl}/learn` }],
  },
  {
    name: "lms_purchase_dropoff",
    category: "MARKETING",
    body: { text: "Hi {{1}}, your place in {{2}} is still open. You can finish joining any time.", examples: ["Asha", "Photography Basics"] },
    // The button's own blank is the end of the link: "<school slug>/<offer slug>"
    buttons: [{ type: "URL", text: "Complete purchase", url: `${siteUrl}/c/{{1}}`, example: `${siteUrl}/c/my-school/photography` }],
  },
];

// Safe to run again: a template that exists is left as it is.
export async function createTemplates(creatorId, numberId, siteUrl) {
  for (const template of templates(siteUrl)) {
    try {
      await engazo("POST", "/templates", { school: creatorId, body: { number_id: numberId, ...template } });
    } catch (e) {
      if (e.code !== "conflict") throw e;
    }
  }
}
```

- Each template starts as `PENDING`. Listen for `template.approved` and `template.rejected`, or read `GET /templates`. Show the state next to the switch, and let the owner switch a message on only when it is `APPROVED`.
- On a test key, a template is approved after about 4 seconds. One with `reject` in its name is rejected.
- Meta decides the category. "Not started yet" and "Come back" reminders often count as `MARKETING`. Create them as `MARKETING` to be safe.
- To change the wording, create a template with a new name, such as `lms_class_reminder_v2`.

## Step 3. Automatic messages

```js file=whatsapp-send.js
import { engazo } from "./engazo.js";

// This person can't get this message. Trying again won't help.
const PERSON = ["opted_out", "not_opted_in", "undeliverable", "marketing_cooldown"];

// Returns { status: "SENT" | "SKIPPED", id?, reason? }. Throws when nothing is wrong with the person: see "When it throws".
export async function sendWhatsApp({ creatorId, to, template, values, button, consent, key }) {
  try {
    const message = await engazo("POST", "/messages", {
      school: creatorId,
      key,
      body: {
        to,
        template: { name: template, body_values: values, ...(button ? { button_values: [{ index: 0, value: button }] } : {}) },
        ...(consent ? { consent } : {}),
      },
    });
    return { status: "SENT", id: message.id }; // accepted. Delivered or failed comes by webhook
  } catch (e) {
    if (PERSON.includes(e.code)) return { status: "SKIPPED", reason: e.code };
    if (e.code === "invalid_request" && e.field === "to") return { status: "SKIPPED", reason: "invalid_phone" };
    throw e;
  }
}
```

```js
await sendWhatsApp({
  creatorId: creator.id,
  to: order.buyerPhone,
  template: "lms_purchase_confirmed",
  values: [firstName, offerTitle],
  key: `PURCHASE_CONFIRMATION:${order.id}`,
});
```

### When it throws

| | Examples | What to do |
|---|---|---|
| `canRetry(e)` is true | No answer, `429`, `5xx` | Try again later with **the same key**. The message may already be on its way, and the same key prevents a second one |
| `canRetry(e)` is false | `template_not_approved`, `needs_payment_method`, `number_disconnected`, a wrong API key | Nothing was sent. Something must be fixed first. After that, use **a new key**, for example with `:2` at the end: Engazo repeats the stored error for the old key for 24 hours |

Check first and you will rarely see the second row: send only when the school's number is `connected` and the template is `APPROVED`.

### Where to hook in

| Message | Where the email is sent today | Phone | `key` |
|---|---|---|---|
| Purchase confirmation | `sendAccessEmail()` in `src/lib/purchase-email.js` | `order.buyerPhone` | `PURCHASE_CONFIRMATION:<order.id>` |
| Drop-off, not started, come back, completed | `runAutomations()` in `src/lib/automations.js` | `due.vars.phone` | `<kind>:<due.key>` |
| Live class reminder | New. In the same 15-minute cron, for each `WorkshopOccurrence` that starts soon | The attendee's phone | `WORKSHOP_REMINDER:<occurrence.id>:<user.id>` |

Things to get right:

- **Keep WhatsApp and email apart.** A failed WhatsApp message must not stop the email, or the purchase. `sendAccessEmail()` never throws; keep it so.
- **Record what you sent**, as `EmailSend` does: a table with a unique key of kind and `dedupeKey`, and the message `id` from Engazo. The `Idempotency-Key` protects you for only 24 hours; your own table protects you for good.
- **`User.phone` can be empty.** Skip those students. Order and lead phones are already in a form Engazo accepts.
- **Skip the demo school** (`isDemo`), as `runAutomations()` does.
- **New tables** need `ENABLE ROW LEVEL SECURITY` in their migration. A test checks it.

### Ask for permission at checkout

WhatsApp requires people to agree before you send them marketing, and the LMS does not record this today. Add a checkbox to the checkout and the lead forms, **not ticked in advance**, for example: "Send me course updates and offers on WhatsApp". Save when they agreed.

| You send | Needs their agreement |
|---|---|
| `UTILITY` template to one person | No |
| `MARKETING` template to one person | Yes |
| Any campaign | Yes, even with a `UTILITY` template |

When they agreed, send it along the first time:

```json
{ "consent": { "source": "lms_checkout", "at": "2026-12-21T10:00:00+05:30" } }
```

Send `consent` only for people who really agreed. Too many blocks and reports lower the school's sending limit.

When someone replies STOP, Engazo opts them out, refuses further messages with `opted_out`, and sends `contact.opted_out`. Nothing the LMS sends can undo it. The person can, by sending START.

## Step 4. Campaigns

One request, up to 10,000 people:

```js file=whatsapp-campaign.js
import { engazo } from "./engazo.js";

// people: [{ phone, name, values, agreedAt }]. Only people who agreed can get a campaign.
export async function sendCampaign({ creatorId, id, name, template, people, scheduledAt }) {
  return engazo("POST", "/campaigns", {
    school: creatorId,
    key: `campaign:${id}`, // the id of your own campaign row, saved before this call
    body: {
      name,
      template: { name: template },
      recipients: people.map((p) => ({
        to: p.phone,
        name: p.name,
        body_values: p.values,
        ...(p.agreedAt ? { consent: { source: "lms_checkout", at: p.agreedAt } } : {}),
      })),
      ...(scheduledAt ? { scheduled_at: scheduledAt } : {}),
    },
  });
}

export const campaignResults = (creatorId, campaignId) => engazo("GET", `/campaigns/${campaignId}`, { school: creatorId });
```

- The answer has `skipped`: who was left out and why (`not_opted_in`, `opted_out`, `invalid_phone`, `duplicate` and others). Show it to the owner.
- If nobody is left you get `422 no_recipients`, with the same list in `error.skipped`.
- A new number may start only a limited number of conversations a day. Engazo sends the rest by itself as room frees up. `limit` in the answer says how many go now.
- Results: `totals` has sent, delivered, read and failed. `campaign.completed` tells you when it is done.
- `POST /campaigns/<id>/pause` and `/resume` stop and continue it.
- `POST /campaigns/test` takes the same body plus `to: ["+91..."]` and sends a test. Offer it before the real send.

## Step 5. Receive events

One endpoint gets the events of every school. Save this as `src/app/api/webhooks/engazo/route.js`.

```js file=route.js
import { createHmac, timingSafeEqual } from "node:crypto";
import { handleEngazoEvent } from "@/lib/engazo-events";

function isFromEngazo(raw, header, secret) {
  const [, t, v1] = /^t=(\d+),v1=([0-9a-f]{64})/.exec(header ?? "") ?? [];
  if (!secret || !t || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${raw}`).digest("hex");
  return timingSafeEqual(Buffer.from(v1), Buffer.from(expected));
}

export async function POST(request) {
  const raw = await request.text(); // the exact text: the signature is made from it
  if (!isFromEngazo(raw, request.headers.get("engazo-signature"), process.env.ENGAZO_WEBHOOK_SECRET)) {
    return Response.json({ error: "bad signature" }, { status: 400 });
  }
  await handleEngazoEvent(JSON.parse(raw)); // a quick database write. An error here makes Engazo try again
  return Response.json({ ok: true });
}
```

An event looks like this. `external_id` is the `Creator.id` when you use a partner key, and `null` with a normal test key.

```json
{
  "id": "9f3c1a52-7e0b-4d86-a1c4-5b8e2d7f0a93",
  "type": "message.received",
  "created_at": "2026-12-21T09:30:14.208Z",
  "workspace_id": "3a7d5e1c-9b24-4f60-8c18-e2f4a6b0d951",
  "external_id": "cmj1x0abc0001",
  "data": {
    "message": { "id": "...", "type": "text", "content": { "text": "When does the class start?" } },
    "contact": { "id": "...", "phone": "+919800000001", "name": "Asha" }
  }
}
```

| Event | What to do in the LMS |
|---|---|
| `number.connected` | Create the templates (step 2) |
| `number.payment_issue`, `number.disconnected` | Show it in Settings |
| `template.approved`, `template.rejected` | Update the switch. `rejected_reason` says why |
| `message.delivered`, `message.read`, `message.failed` | Update your sent row, found by `message.id` |
| `message.received` | Save it for the inbox (step 6) |
| `contact.opted_out` | Mark the person, so the LMS stops offering to message them |
| `campaign.completed`, `campaign.paused` | Refresh the results |

Rules:

- **The same event can come twice.** Save each event's `id` with a unique key and ignore repeats.
- **The order is not guaranteed.** Never move a message back from `read` to `delivered`.
- **Answer within 10 seconds.** Failed deliveries are tried again for about 24 hours.
- **Ignore events you don't know.** New ones can be added.

Register the address once per deployment, from your machine. The secret is shown only this once:

```bash
curl https://api.engazo.in/v1/webhook-endpoints \
  -H "Authorization: Bearer $ENGAZO_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{ "url": "https://YOUR-LMS/api/webhooks/engazo", "events": ["*"] }'
```

With a partner key 🔒 and no `Engazo-Workspace` header, it covers all schools. To receive events on your own computer, use a tunnel with a public `https` address.

## Step 6. Replies

There is no API that lists conversations, so the LMS keeps them: save each `message.received`, and each message you send.

To answer, send a text:

```js
await engazo("POST", "/messages", { school: creatorId, key: `reply:${replyId}`, body: { to: phone, text } });
```

This works for **24 hours after the person's last message**. Later you get `422 window_closed`, and only a template can restart the conversation. Show the time left in the chat.

## Errors you will meet

| Code | Meaning | What to do |
|---|---|---|
| `workspace_required` 🔒 | A partner key without a school | Pass `school` |
| `not_found` (404) | The school has no workspace, or the id is wrong | Show **Connect WhatsApp** |
| `key_mode_mismatch` | A test key on a live school, or the other way round | Use the right key |
| `number_required` | No number connected, or several | Connect one, or send `number_id` |
| `template_not_approved` | Still in review, or rejected | Wait for `template.approved` |
| `not_opted_in` | Marketing without agreement | Don't send |
| `opted_out` | They sent STOP | Don't send |
| `undeliverable`, `marketing_cooldown` | WhatsApp can't or won't deliver now | Skip this person |
| `needs_payment_method` | The school has no payment method at Meta | Link to `payment_url` |
| `ip_not_allowed` | The live key was used from a server that is not on Engazo's list for this LMS | Tell the owner of Engazo the server's IP address |
| `workspace_limit` | This LMS already has as many schools as was agreed | Ask the owner of Engazo to raise the limit |
| `account_suspended` | Engazo paused this LMS or this school | Stop sending and ask the owner of Engazo |
| `rate_limited` | Too many requests | Try again after `Retry-After` seconds |

The full list is in the [API docs](https://engazo.in/docs).

## Not possible yet

Ask the owner before you design around these:

- Signing a school owner in to the Engazo dashboard from the LMS
- Disconnecting a number through the API
- Listing past conversations through the API

## Test it before you ship

Use a test key. Send to any number to see it delivered, and to a number ending in `000` to see it fail.

- [ ] The connect window opens, finishes, and the settings page updates by itself 🔒
- [ ] Closing the window halfway leaves the page usable 🔒
- [ ] A purchase sends one message, also when the payment webhook arrives twice
- [ ] The purchase and the email still work when `ENGAZO_API_KEY` is wrong
- [ ] A student without a phone number is skipped
- [ ] Someone who did not tick the box gets no marketing and is not in a campaign
- [ ] A webhook with a wrong signature gets `400`, and the same event twice is handled once
- [ ] One school can't see another school's number, replies or campaigns
- [ ] With the feature switched off, nothing about WhatsApp shows

## Suggested order

1. The client, the webhook route and the templates
2. Purchase confirmation, then the other four automatic messages
3. The checkbox at checkout and on lead forms
4. Live class reminders
5. The connect page, when you have the partner key
6. Campaigns
7. Replies

Live keys come last. Try everything with a test key first.
